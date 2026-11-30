import { NextResponse } from "next/server";
import { clientKey, createAttemptLimiter, isSameOrigin, NO_STORE_HEADERS, readLimitedText } from "@/lib/http";
import type { MembershipApiResponse } from "@/lib/membership/api-types";
import { getRegistrationConfig } from "@/lib/membership/config";
import { registerMembership } from "@/lib/membership/register";
import { MAX_BODY_BYTES } from "@/lib/membership/schema";

export const dynamic = "force-dynamic";
// Worst case: Turnstile 5 s + Outline checks 8 s + create 10 s + re-check 8 s + notifications 8 s ≈ 40 s.
export const maxDuration = 60;

// Best-effort, per instance only (see docs/membership.md). Turnstile and a Vercel WAF rule are the real limits.
const limiter = createAttemptLimiter(10, 10 * 60 * 1000);

const json = (body: MembershipApiResponse, status: number) => NextResponse.json(body, { status, headers: NO_STORE_HEADERS });

export const POST = async (request: Request) => {
  if (!isSameOrigin(request)) return json({ ok: false, error: { code: "bad_request" } }, 403);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return json({ ok: false, error: { code: "bad_request" } }, 415);

  const config = getRegistrationConfig();
  if (config.mode === "disabled") return json({ ok: false, error: { code: "disabled" } }, 503);

  const key = clientKey(request);
  if (limiter.isBlocked(key)) return json({ ok: false, error: { code: "rate_limited" } }, 429);
  limiter.record(key);

  const raw = await readLimitedText(request, MAX_BODY_BYTES);
  if (raw === undefined) return json({ ok: false, error: { code: "payload_too_large" } }, 413);
  let input: unknown;
  try {
    input = JSON.parse(raw);
  } catch {
    return json({ ok: false, error: { code: "bad_request" } }, 400);
  }

  const result = await registerMembership(input, {
    config,
    remoteIp: key === "unknown" ? undefined : key,
  });
  return json(result.body, result.status);
};
