import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { registerMembership } from "@/lib/membership/register";
import { validInput } from "@/lib/membership/test-fixtures";
import { POST } from "./route";

// External services are tested through registerMembership separately; these tests exercise the HTTP boundary.
vi.mock("@/lib/membership/register", () => ({ registerMembership: vi.fn() }));

const post = (body: string, headers: Record<string, string> = {}) => POST(new Request("http://localhost:3000/api/membership", {
  method: "POST", body, headers: { "content-type": "application/json", origin: "http://localhost:3000", ...headers },
}));

beforeEach(() => {
  vi.stubEnv("OUTLINE_URL", "https://outline.example");
  vi.stubEnv("OUTLINE_API_KEY", "test-key");
  vi.stubEnv("OUTLINE_MEMBERSHIP_COLLECTION_ID", "11111111-1111-4111-8111-111111111111");
  vi.stubEnv("OUTLINE_MEMBERSHIP_PARENT_DOCUMENT_ID", "22222222-2222-4222-8222-222222222222");
  vi.stubEnv("TURNSTILE_SECRET_KEY", "test-secret");
  vi.mocked(registerMembership).mockReset();
  vi.mocked(registerMembership).mockResolvedValue({ status: 200, body: { ok: true, membershipId: "MEM-1234567890" } });
});
afterEach(() => vi.unstubAllEnvs());

describe("public membership API", () => {
  it("accepts a registration without a session cookie or enable flags", async () => {
    const response = await post(JSON.stringify(validInput()));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ok: true, membershipId: expect.stringMatching(/^MEM-/) });
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("fails closed when Outline is not configured", async () => {
    vi.stubEnv("OUTLINE_API_KEY", "");
    const response = await post("{}");
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ ok: false, error: { code: "disabled" } });
  });

  it("rejects cross-site requests without relying on session cookies", async () => {
    expect((await post("{}", { origin: "https://evil.example" })).status).toBe(403);
  });

  it("rejects oversized bodies", async () => {
    expect((await post("x".repeat(70 * 1024))).status).toBe(413);
  });

  it("requires JSON content type", async () => {
    expect((await post("{}", { "content-type": "text/plain" })).status).toBe(415);
  });
});
