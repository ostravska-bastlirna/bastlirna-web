// Server-only preview access for the unpublished /membership pages.
// Uses Web Crypto so the same code runs in proxy.ts, Route Handlers and Server Components.

export const PREVIEW_COOKIE = "__Host-bastlirna_preview";
export const PREVIEW_SESSION_SECONDS = 60 * 60 * 24 * 7;
export const PROTECTED_PAGES = ["/membership"] as const;

const MIN_PASSWORD_LENGTH = 12;
const MIN_SECRET_LENGTH = 32;

export type PreviewConfig = { password: string; secret: string };

/**
 * Returns the preview configuration only when it is complete and strong enough.
 * Anything else means "preview disabled": the protected pages answer 404 instead of opening up.
 */
export const getPreviewConfig = (env: NodeJS.ProcessEnv = process.env): PreviewConfig | undefined => {
  if (env.MEMBERSHIP_PREVIEW_ENABLED !== "true") return undefined;
  const password = env.MEMBERSHIP_PREVIEW_PASSWORD ?? "";
  const secret = env.MEMBERSHIP_PREVIEW_SESSION_SECRET ?? "";
  if (password.length < MIN_PASSWORD_LENGTH || secret.length < MIN_SECRET_LENGTH) return undefined;
  return { password, secret };
};

const encoder = new TextEncoder();

const toHex = (buffer: ArrayBuffer) => Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, "0")).join("");

const sha256 = async (value: string) => toHex(await crypto.subtle.digest("SHA-256", encoder.encode(value)));

const hmac = async (secret: string, value: string) => {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return toHex(await crypto.subtle.sign("HMAC", key, encoder.encode(value)));
};

/** Constant-time comparison of two strings of possibly different length. */
export const safeEqual = (a: string, b: string) => {
  const left = encoder.encode(a);
  const right = encoder.encode(b);
  let diff = left.length ^ right.length;
  for (let i = 0; i < Math.max(left.length, right.length); i++) diff |= (left[i] ?? 0) ^ (right[i] ?? 0);
  return diff === 0;
};

/** Compares hashes so timing does not depend on the password length or content. */
export const verifyPreviewPassword = async (config: PreviewConfig, candidate: string) =>
  safeEqual(await sha256(candidate), await sha256(config.password));

// The signature covers a hash of the password, so changing the password logs everybody out.
const signedPayload = async (config: PreviewConfig, expiresAt: number) => `v1.${expiresAt}.${await sha256(config.password)}`;

export const createPreviewToken = async (config: PreviewConfig, now = Date.now()) => {
  const expiresAt = Math.floor(now / 1000) + PREVIEW_SESSION_SECONDS;
  return `v1.${expiresAt}.${await hmac(config.secret, await signedPayload(config, expiresAt))}`;
};

export const verifyPreviewToken = async (config: PreviewConfig | undefined, token: string | undefined, now = Date.now()) => {
  if (!config || !token) return false;
  const match = /^v1\.(\d{1,12})\.([0-9a-f]{64})$/.exec(token);
  if (!match) return false;
  const expiresAt = Number(match[1]);
  if (expiresAt * 1000 <= now) return false;
  return safeEqual(match[2], await hmac(config.secret, await signedPayload(config, expiresAt)));
};

export const isProtectedPath = (pathname: string) =>
  PROTECTED_PAGES.some((page) => pathname === page || pathname.startsWith(`${page}/`)) || pathname === "/api/membership";

/** Only allowlisted internal pages are allowed as a post-login destination. */
export const safePreviewTarget = (value: unknown) => {
  if (typeof value !== "string") return "/hackerspace";
  return PROTECTED_PAGES.find((page) => value === page) ?? (value === "/membership/osobni-udaje" ? value : "/hackerspace");
};
