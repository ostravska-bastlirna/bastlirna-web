import type { MembershipApiResponse, MembershipErrorCode } from "./api-types";
import type { RegistrationConfig } from "./config";
import { buildMembershipDocument, documentTitle } from "./document";
import { sendNotifications as defaultSendNotifications, type NotificationContext } from "./notifications";
import { createOutlineClient, OutlineError, type OutlineClient } from "./outline";
import { membershipIdFor, membershipSchema } from "./schema";
import { verifyTurnstile as defaultVerifyTurnstile } from "./turnstile";

export type LogFields = Record<string, string | number | boolean | undefined>;
/** Structured log line. Callers must only pass IDs, codes and statuses, never form content. */
export type Logger = (event: string, fields?: LogFields) => void;

export const defaultLogger: Logger = (event, fields = {}) => console.info(JSON.stringify({ scope: "membership", event, ...fields }));

export type RegisterDeps = {
  config: RegistrationConfig;
  remoteIp?: string;
  outline?: OutlineClient;
  verifyTurnstile?: typeof defaultVerifyTurnstile;
  sendNotifications?: (context: NotificationContext) => Promise<{ name: string; ok: boolean; status?: number; skipped?: boolean }[]>;
  now?: () => Date;
  log?: Logger;
};

export type RegisterResult = { status: number; body: MembershipApiResponse };

const fail = (status: number, code: MembershipErrorCode, fields?: Record<string, string>): RegisterResult => ({ status, body: { ok: false, error: fields ? { code, fields } : { code } } });

const isAmbiguous = (error: unknown) => error instanceof OutlineError && (error.kind === "timeout" || error.kind === "network" || (error.kind === "http" && (error.status ?? 0) >= 500));

/**
 * The registration flow. Outline is the first and only persistent write; notifications follow only after the
 * document is confirmed. See docs/membership.md for the idempotency limits of this design.
 */
export const registerMembership = async (input: unknown, deps: RegisterDeps): Promise<RegisterResult> => {
  const { config, log = defaultLogger, now = () => new Date() } = deps;
  if (config.mode === "disabled") return fail(503, "disabled");

  const parsed = membershipSchema.safeParse(input);
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const path = issue.path.join(".");
      // Internal fields are not shown to the user as field errors.
      if (path && !fields[path] && path !== "submissionId" && path !== "turnstileToken" && path !== "website") fields[path] = issue.message;
    }
    if (parsed.error.issues.some((issue) => issue.path[0] === "submissionId")) return fail(400, "bad_request");
    return fail(422, "validation", fields);
  }
  const data = parsed.data;
  const { submissionId } = data;
  if (data.website) {
    log("honeypot_rejected", { submissionId });
    return fail(400, "bad_request");
  }

  if (config.mode === "live") {
    const verify = deps.verifyTurnstile ?? defaultVerifyTurnstile;
    if (!(await verify({ secret: config.turnstileSecret, token: data.turnstileToken, remoteIp: deps.remoteIp, idempotencyKey: submissionId }))) {
      log("turnstile_failed", { submissionId });
      return fail(403, "verification");
    }
  }

  const membershipId = await membershipIdFor(submissionId);
  const outline = deps.outline ?? (config.mode === "live" ? createOutlineClient(config.outline) : undefined);
  if (!outline) return fail(503, "unavailable");

  let document: { url: string } | undefined;
  let alreadyExisted = false;
  try {
    const [target, existing, duplicates] = await Promise.all([outline.verifyTarget(), outline.findRegistration(submissionId, membershipId), outline.findByEmail(data.email)]);
    if (!target.ok) {
      log("outline_target_rejected", { submissionId, reason: target.reason });
      return fail(503, "unavailable");
    }
    if (existing) {
      document = existing;
      alreadyExisted = true;
    } else {
      const createdAt = now();
      const text = buildMembershipDocument(data, { membershipId, submissionId, createdAt, possibleDuplicateOf: duplicates.filter((id) => id !== membershipId) });
      try {
        document = await outline.createRegistration({ submissionId, title: documentTitle(membershipId, data.name), text });
      } catch (error) {
        // The create may or may not have happened. Look before reporting anything, and never create again here.
        const kind = error instanceof OutlineError ? error.message : "unknown";
        log("outline_create_uncertain", { submissionId, membershipId, kind, ambiguous: isAmbiguous(error) });
        const found = await outline.findRegistration(submissionId, membershipId).catch(() => undefined);
        if (!found) return fail(503, "unavailable");
        document = found;
        alreadyExisted = !isAmbiguous(error);
      }
    }
  } catch (error) {
    log("outline_unavailable", { submissionId, kind: error instanceof OutlineError ? error.message : "unknown" });
    return fail(503, "unavailable");
  }

  log(alreadyExisted ? "registration_already_stored" : "registration_stored", { submissionId, membershipId });

  // A repeated request for an already stored registration does not notify again (Discord has no idempotency).
  if (!alreadyExisted) {
    const documentUrl = outline.documentUrl(document);
    const context: NotificationContext = { membershipId, documentUrl, createdAt: now(), data, contactEmail: config.mode === "live" ? config.contactEmail : undefined };
    const send = deps.sendNotifications ?? (config.mode === "live" ? (ctx: NotificationContext) => defaultSendNotifications(ctx, { resend: config.resend, discordWebhookUrl: config.discordWebhookUrl }) : async () => []);
    const results: { name: string; ok: boolean; status?: number; skipped?: boolean }[] = await send(context).catch(() => [{ name: "notifications", ok: false }]);
    for (const result of results) log(result.ok ? "notification_done" : "notification_failed", { submissionId, membershipId, notification: result.name, status: result.status, skipped: result.skipped });
  }

  return { status: 200, body: { ok: true, membershipId } };
};
