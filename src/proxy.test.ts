import { readFileSync } from "node:fs";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createPreviewToken, getPreviewConfig, PREVIEW_COOKIE } from "@/lib/preview/session";
import { POST as membershipPost } from "@/app/api/membership/route";
import { config as proxyConfig, proxy } from "./proxy";

const PREVIEW_ENV = { MEMBERSHIP_PREVIEW_ENABLED: "true", MEMBERSHIP_PREVIEW_PASSWORD: "correct-horse-battery", MEMBERSHIP_PREVIEW_SESSION_SECRET: "s".repeat(48) };

const request = (path: string, init: { cookie?: string; method?: string; body?: string; headers?: Record<string, string> } = {}) =>
  new NextRequest(`http://localhost:3000${path}`, {
    method: init.method ?? "GET",
    body: init.body,
    headers: { ...(init.cookie ? { cookie: `${PREVIEW_COOKIE}=${init.cookie}` } : {}), ...init.headers },
  });

const validCookie = () => createPreviewToken(getPreviewConfig()!);

beforeEach(() => {
  for (const [key, value] of Object.entries(PREVIEW_ENV)) vi.stubEnv(key, value);
});
afterEach(() => vi.unstubAllEnvs());

describe("preview proxy", () => {
  it("answers 404 with private, noindex headers for unauthorised page, subpage and RSC requests", async () => {
    for (const path of ["/membership", "/membership/osobni-udaje", "/membership?_rsc=1"]) {
      const response = await proxy(request(path, { headers: { RSC: "1" } }));
      expect(response.status).toBe(404);
      expect(response.headers.get("cache-control")).toContain("no-store");
      expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow, noarchive");
    }
  });

  it("answers 401 for the API without a session and rejects forged cookies", async () => {
    expect((await proxy(request("/api/membership", { method: "POST" }))).status).toBe(401);
    expect((await proxy(request("/membership", { cookie: "v1.9999999999.deadbeef" }))).status).toBe(404);
  });

  it("lets authorised requests through with private, noindex headers", async () => {
    const response = await proxy(request("/membership", { cookie: await validCookie() }));
    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(response.headers.get("x-robots-tag")).toContain("noindex");
  });

  it("hides everything, including the login page, when preview is not configured", async () => {
    const cookie = await validCookie();
    vi.stubEnv("MEMBERSHIP_PREVIEW_SESSION_SECRET", "");
    expect((await proxy(request("/membership", { cookie }))).status).toBe(404);
    expect((await proxy(request("/preview"))).status).toBe(404);
  });

  it("leaves public pages untouched", async () => {
    for (const path of ["/", "/hackerspace", "/hackerspace?_rsc=1"]) {
      for (const enabled of ["true", "false"]) {
        vi.stubEnv("MEMBERSHIP_PREVIEW_ENABLED", enabled);
        const response = await proxy(request(path));
        expect(response.headers.get("x-middleware-next")).toBe("1");
        expect(response.headers.get("x-robots-tag")).toBeNull();
      }
    }
  });

  it("matches every protected route", () => {
    expect(proxyConfig.matcher).toEqual(expect.arrayContaining(["/membership", "/membership/:path*", "/api/membership"]));
  });
});

describe("membership API route", () => {
  const post = async (body: string, cookie?: string, headers: Record<string, string> = {}) =>
    membershipPost(new Request("http://localhost:3000/api/membership", { method: "POST", body, headers: { "content-type": "application/json", origin: "http://localhost:3000", ...(cookie ? { cookie: `${PREVIEW_COOKIE}=${cookie}` } : {}), ...headers } }));

  it("rejects requests without a preview session even when called directly", async () => {
    expect((await post("{}")).status).toBe(401);
  });

  it("reports disabled registrations", async () => {
    vi.stubEnv("MEMBERSHIP_REGISTRATION_ENABLED", "");
    const response = await post("{}", await validCookie());
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ ok: false, error: { code: "disabled" } });
    expect(response.headers.get("cache-control")).toContain("no-store");
  });

  it("rejects oversized bodies and cross-site requests", async () => {
    vi.stubEnv("MEMBERSHIP_REGISTRATION_ENABLED", "true");
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("MEMBERSHIP_MOCK_INTEGRATIONS", "true");
    const cookie = await validCookie();
    expect((await post("x".repeat(70 * 1024), cookie)).status).toBe(413);
    expect((await post("{}", cookie, { origin: "https://evil.example" })).status).toBe(403);
  });
});

describe("public surface", () => {
  it("does not link unpublished membership from public navigation, footer or homepage", () => {
    for (const file of ["src/components/shared/site-header.tsx", "src/components/shared/social-links.tsx", "src/components/home/home-page.tsx", "src/components/home/events-section.tsx", "src/app/page.tsx"]) {
      const source = readFileSync(file, "utf8");
      expect(source).not.toMatch(/membership/i);
    }
  });

  it("has no sitemap or robots route that could list them", () => {
    expect(() => readFileSync("src/app/sitemap.ts")).toThrow();
    expect(() => readFileSync("public/sitemap.xml")).toThrow();
  });
});
