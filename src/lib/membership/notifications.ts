import messages from "@/messages/cs.json";
import type { ResendConfig } from "./config";
import { renderMembershipEmail, templateVariables, type MembershipEmailName } from "./email-templates";
import type { MembershipRegistration } from "./schema";

// Secondary notifications. They run only after the Outline document is confirmed, never block the registration
// and never carry financial amounts, equipment lists or other details beyond what the recipient needs.

const RESEND_URL = "https://api.resend.com/emails";
const RESEND_TIMEOUT_MS = 8000;
const DISCORD_TIMEOUT_MS = 5000;

export type NotificationContext = {
  membershipId: string;
  documentUrl: string;
  createdAt: Date;
  data: MembershipRegistration;
  contactEmail?: string;
};

type NotificationResult = { name: string; ok: boolean; status?: number; skipped?: boolean };

const areaLabels = (data: MembershipRegistration) => data.areas.map((area) => messages.membershipForm.options.areas[area]);

const formatDate = (date: Date) => new Intl.DateTimeFormat("cs-CZ", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Prague" }).format(date);

/** Variables of emails/resend/membership-confirmation.html. No amounts, equipment or other details. */
export const confirmationVariables = ({ membershipId, data, contactEmail }: NotificationContext) => ({
  NAME: data.name,
  MEMBERSHIP_ID: membershipId,
  CONTACT_NOTE: contactEmail ? `napiš na ${contactEmail} nebo komukoliv z Core Teamu na Discordu.` : "napiš komukoliv z Core Teamu na Discordu.",
});

/** Variables of emails/resend/membership-core-team.html. No e-mail address, amounts or equipment. */
export const coreTeamVariables = ({ membershipId, documentUrl, createdAt, data }: NotificationContext) => ({
  MEMBERSHIP_ID: membershipId,
  NAME: data.name,
  DISCORD_USERNAME: data.discordUsername,
  AREAS: areaLabels(data).join(", "),
  REGISTERED_AT: formatDate(createdAt),
  OUTLINE_URL: documentUrl,
});

export const confirmationEmail = (context: NotificationContext) => renderMembershipEmail("confirmation", confirmationVariables(context));
export const coreTeamEmail = (context: NotificationContext) => renderMembershipEmail("coreTeam", coreTeamVariables(context));

// Discord markdown and mention syntax in user values is neutralised; allowed_mentions blocks pings regardless.
const discordText = (value: string) => value.replace(/[\\*_~`|>#\-[\]()<@:]/g, (char) => `\\${char}`).replace(/\s+/g, " ").slice(0, 200);

export const discordPayload = ({ membershipId, documentUrl, data }: NotificationContext) => ({
  username: "Bastlírna registrace",
  allowed_mentions: { parse: [] as string[] },
  embeds: [
    {
      title: "Nová registrace člena",
      color: 0x2fd6ff,
      fields: [
        { name: "Membership ID", value: discordText(membershipId), inline: true },
        { name: "Discord username", value: discordText(data.discordUsername), inline: true },
        { name: "Stav", value: "Čeká na kontaktování", inline: true },
        { name: "Oblasti zapojení", value: discordText(areaLabels(data).join(", ")) || "—" },
        { name: "Dokument", value: `[Otevřít v Outline](${documentUrl})` },
      ],
    },
  ],
});

type EmailRequest = { name: MembershipEmailName; to: string; variables: Record<string, string>; templateId?: string; idempotencyKey: string };

// With a published Resend template only its ID and escaped variables are sent (Resend rejects html/text next to a
// template); otherwise the same template is rendered inline. The subject is always sent and overrides the template's.
const sendEmail = async (resend: ResendConfig, { name, to, variables, templateId, idempotencyKey }: EmailRequest, fetchImpl: typeof fetch) => {
  const rendered = renderMembershipEmail(name, variables);
  const content = templateId ? { template: { id: templateId, variables: templateVariables(variables) } } : { html: rendered.html, text: rendered.text };
  const response = await fetchImpl(RESEND_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${resend.apiKey}`, "Content-Type": "application/json", "Idempotency-Key": idempotencyKey },
    body: JSON.stringify({ from: resend.from, to: [to], subject: rendered.subject, ...content }),
    cache: "no-store",
    signal: AbortSignal.timeout(RESEND_TIMEOUT_MS),
  });
  return response.status;
};

type SendOptions = { resend?: ResendConfig; discordWebhookUrl?: string; fetchImpl?: typeof fetch };

/** Runs all notifications in parallel; each has its own timeout and failures are only reported, never thrown. */
export const sendNotifications = async (context: NotificationContext, { resend, discordWebhookUrl, fetchImpl = fetch }: SendOptions): Promise<NotificationResult[]> => {
  const tasks: { name: string; run?: () => Promise<number> }[] = [
    {
      name: "confirmation_email",
      run: resend
        ? () => sendEmail(resend, { name: "confirmation", to: context.data.email, variables: confirmationVariables(context), templateId: resend.templateIds.confirmation, idempotencyKey: `membership-confirmation/${context.membershipId}` }, fetchImpl)
        : undefined,
    },
    {
      name: "core_team_email",
      run: resend?.notificationEmail
        ? () => sendEmail(resend, { name: "coreTeam", to: resend.notificationEmail!, variables: coreTeamVariables(context), templateId: resend.templateIds.coreTeam, idempotencyKey: `membership-core-team/${context.membershipId}` }, fetchImpl)
        : undefined,
    },
    {
      name: "discord_webhook",
      run: discordWebhookUrl
        ? async () => (await fetchImpl(`${discordWebhookUrl}?wait=true`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(discordPayload(context)), cache: "no-store", signal: AbortSignal.timeout(DISCORD_TIMEOUT_MS) })).status
        : undefined,
    },
  ];

  const settled = await Promise.allSettled(tasks.map((task) => (task.run ? task.run() : Promise.resolve(-1))));
  return settled.map((result, i) => {
    const name = tasks[i].name;
    if (!tasks[i].run) return { name, ok: true, skipped: true };
    if (result.status === "rejected") return { name, ok: false };
    return { name, ok: result.value >= 200 && result.value < 300, status: result.value };
  });
};
