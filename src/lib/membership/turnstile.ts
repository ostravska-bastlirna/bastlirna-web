// Server-side Cloudflare Turnstile verification (https://developers.cloudflare.com/turnstile/get-started/server-side-validation/).

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

type VerifyOptions = { secret: string; token: string; remoteIp?: string; idempotencyKey: string; fetchImpl?: typeof fetch };

export const verifyTurnstile = async ({ secret, token, remoteIp, idempotencyKey, fetchImpl = fetch }: VerifyOptions) => {
  if (!token) return false;
  const body = new URLSearchParams({ secret, response: token, idempotency_key: idempotencyKey });
  if (remoteIp) body.set("remoteip", remoteIp);
  try {
    const response = await fetchImpl(VERIFY_URL, { method: "POST", body, cache: "no-store", signal: AbortSignal.timeout(5000) });
    if (!response.ok) return false;
    const result = (await response.json()) as { success?: boolean; action?: string };
    return result.success === true && (result.action === undefined || result.action === "membership");
  } catch {
    return false;
  }
};
