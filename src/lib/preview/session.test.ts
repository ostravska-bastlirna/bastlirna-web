import { describe, expect, it } from "vitest";
import { createPreviewToken, getPreviewConfig, isProtectedPath, safePreviewTarget, verifyPreviewPassword, verifyPreviewToken } from "./session";

const env = (overrides: Record<string, string | undefined> = {}) =>
  ({ MEMBERSHIP_PREVIEW_ENABLED: "true", MEMBERSHIP_PREVIEW_PASSWORD: "correct-horse-battery", MEMBERSHIP_PREVIEW_SESSION_SECRET: "s".repeat(48), ...overrides }) as unknown as NodeJS.ProcessEnv;

describe("preview configuration", () => {
  it("is disabled unless explicitly enabled", () => {
    expect(getPreviewConfig(env({ MEMBERSHIP_PREVIEW_ENABLED: undefined }))).toBeUndefined();
    expect(getPreviewConfig(env({ MEMBERSHIP_PREVIEW_ENABLED: "1" }))).toBeUndefined();
  });

  it("fails closed with a missing or weak password or secret", () => {
    expect(getPreviewConfig(env({ MEMBERSHIP_PREVIEW_PASSWORD: undefined }))).toBeUndefined();
    expect(getPreviewConfig(env({ MEMBERSHIP_PREVIEW_PASSWORD: "short" }))).toBeUndefined();
    expect(getPreviewConfig(env({ MEMBERSHIP_PREVIEW_SESSION_SECRET: "too-short" }))).toBeUndefined();
  });

  it("returns the config when complete", () => {
    expect(getPreviewConfig(env())).toBeDefined();
  });
});

describe("preview session token", () => {
  const config = getPreviewConfig(env())!;

  it("accepts a fresh token", async () => {
    expect(await verifyPreviewToken(config, await createPreviewToken(config))).toBe(true);
  });

  it("rejects missing, malformed and tampered tokens", async () => {
    const token = await createPreviewToken(config);
    expect(await verifyPreviewToken(config, undefined)).toBe(false);
    expect(await verifyPreviewToken(config, "garbage")).toBe(false);
    expect(await verifyPreviewToken(config, token.replace(/.$/, (c) => (c === "0" ? "1" : "0")))).toBe(false);
    const [, expiry, sig] = token.split(".");
    expect(await verifyPreviewToken(config, `v1.${Number(expiry) + 1000}.${sig}`)).toBe(false);
  });

  it("rejects expired tokens", async () => {
    const token = await createPreviewToken(config, Date.now() - 8 * 24 * 3600 * 1000);
    expect(await verifyPreviewToken(config, token)).toBe(false);
  });

  it("invalidates sessions when the password or secret changes", async () => {
    const token = await createPreviewToken(config);
    expect(await verifyPreviewToken(getPreviewConfig(env({ MEMBERSHIP_PREVIEW_PASSWORD: "another-long-password" })), token)).toBe(false);
    expect(await verifyPreviewToken(getPreviewConfig(env({ MEMBERSHIP_PREVIEW_SESSION_SECRET: "x".repeat(48) })), token)).toBe(false);
  });

  it("rejects any token when preview is not configured", async () => {
    expect(await verifyPreviewToken(undefined, await createPreviewToken(config))).toBe(false);
  });

  it("checks the password", async () => {
    expect(await verifyPreviewPassword(config, "correct-horse-battery")).toBe(true);
    expect(await verifyPreviewPassword(config, "correct-horse-batter")).toBe(false);
    expect(await verifyPreviewPassword(config, "")).toBe(false);
  });
});

describe("protected paths and redirect targets", () => {
  it("protects membership, subpages and the API while leaving hackerspace public", () => {
    for (const path of ["/membership", "/membership/osobni-udaje", "/api/membership"]) expect(isProtectedPath(path)).toBe(true);
    for (const path of ["/", "/hackerspace", "/hackerspace/details", "/qrcode", "/membershipx", "/api/other"]) expect(isProtectedPath(path)).toBe(false);
  });

  it("only redirects to internal preview pages", () => {
    expect(safePreviewTarget("/membership")).toBe("/membership");
    expect(safePreviewTarget("https://evil.example")).toBe("/hackerspace");
    expect(safePreviewTarget("//evil.example")).toBe("/hackerspace");
    expect(safePreviewTarget(undefined)).toBe("/hackerspace");
  });
});
