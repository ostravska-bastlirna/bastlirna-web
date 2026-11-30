import { describe, expect, it, vi } from "vitest";
import { confirmationEmail, coreTeamEmail, discordPayload, sendNotifications, type NotificationContext } from "./notifications";
import { membershipSchema } from "./schema";
import { validInput } from "./test-fixtures";

const context = (overrides = {}): NotificationContext => ({
  membershipId: "MEM-ABCDEF0123",
  documentUrl: "https://outline.example/doc/x",
  createdAt: new Date("2026-11-29T18:30:00Z"),
  data: membershipSchema.parse(validInput({ discordUsername: "everyone", name: "@everyone <b>", ...overrides })),
});

const resend = { apiKey: "re_test", from: "Bastlírna <registrace@example.com>", notificationEmail: "core@example.com", templateIds: {} };
const WEBHOOK = "https://discord.com/api/webhooks/1/abc";

const recorder = (status: (url: string) => number | Error) =>
  vi.fn(async (url: string | URL | Request) => {
    const result = status(String(url));
    if (result instanceof Error) throw result;
    return new Response("{}", { status: result });
  }) as unknown as typeof fetch & ReturnType<typeof vi.fn>;

describe("notification content", () => {
  it("keeps financial amounts and equipment out of e-mails and Discord", () => {
    const ctx = context();
    const texts = [confirmationEmail(ctx).text, confirmationEmail(ctx).html, coreTeamEmail(ctx).text, coreTeamEmail(ctx).html, JSON.stringify(discordPayload(ctx))];
    for (const text of texts) {
      expect(text).not.toMatch(/250–500|1500|1 500|Bambu/);
    }
  });

  it("keeps the e-mail address out of Discord and the core team e-mail", () => {
    expect(JSON.stringify(discordPayload(context()))).not.toContain("test@example.com");
    expect(coreTeamEmail(context()).text).not.toContain("test@example.com");
  });

  it("disables all Discord mentions and escapes user values", () => {
    const payload = discordPayload(context());
    expect(payload.allowed_mentions).toEqual({ parse: [] });
    expect(JSON.stringify(payload)).not.toContain("<@");
  });

  it("escapes HTML in e-mails", () => {
    expect(confirmationEmail(context()).html).toContain("&lt;b&gt;");
  });

  it("uses the required subjects and includes the Outline link only for the core team", () => {
    expect(confirmationEmail(context()).subject).toBe("Registrace do Ostravské Bastlírny");
    expect(coreTeamEmail(context()).subject).toBe("Nová registrace aktivního člena");
    expect(confirmationEmail(context()).text).not.toContain("outline.example");
    expect(coreTeamEmail(context()).text).toContain("https://outline.example/doc/x");
  });
});

describe("sending notifications", () => {
  it("sends both e-mails with stable per-type idempotency keys and the webhook", async () => {
    const fetchImpl = recorder(() => 200);
    const results = await sendNotifications(context(), { resend, discordWebhookUrl: WEBHOOK, fetchImpl });
    expect(results.every((r) => r.ok && !r.skipped)).toBe(true);
    const calls = fetchImpl.mock.calls as [string, RequestInit][];
    const keys = calls.filter(([url]) => url.includes("resend")).map(([, init]) => (init.headers as Record<string, string>)["Idempotency-Key"]);
    expect(keys.sort()).toEqual(["membership-confirmation/MEM-ABCDEF0123", "membership-core-team/MEM-ABCDEF0123"]);
    expect(calls.some(([url]) => url === `${WEBHOOK}?wait=true`)).toBe(true);
  });

  it("isolates failures: one failing channel does not stop the others", async () => {
    let resendCalls = 0;
    const fetchImpl = recorder((url) => (url.includes("resend") ? (resendCalls++ === 0 ? new Error("down") : 200) : 500));
    const results = await sendNotifications(context(), { resend, discordWebhookUrl: WEBHOOK, fetchImpl });
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it("sends only the template ID and escaped variables when a Resend template is configured", async () => {
    const fetchImpl = recorder(() => 200);
    await sendNotifications(context(), { resend: { ...resend, templateIds: { confirmation: "tpl-confirmation" } }, fetchImpl });
    const [confirmation, coreTeam] = (fetchImpl.mock.calls as [string, RequestInit][]).filter(([url]) => url.includes("resend")).map(([, init]) => JSON.parse(String(init.body)));
    const withTemplate = [confirmation, coreTeam].find((body) => body.template);
    expect(withTemplate).toMatchObject({ subject: "Registrace do Ostravské Bastlírny", template: { id: "tpl-confirmation", variables: { NAME: "@everyone &lt;b&gt;", MEMBERSHIP_ID: "MEM-ABCDEF0123" } } });
    expect(withTemplate).not.toHaveProperty("html");
    expect(withTemplate).not.toHaveProperty("text");
    const inline = [confirmation, coreTeam].find((body) => !body.template);
    expect(inline.html).toContain("Nová registrace aktivního člena");
  });

  it("skips Discord and the core team e-mail when not configured", async () => {
    const fetchImpl = recorder(() => 200);
    const results = await sendNotifications(context(), { resend: { ...resend, notificationEmail: undefined }, fetchImpl });
    expect(results.find((r) => r.name === "discord_webhook")).toMatchObject({ skipped: true, ok: true });
    expect(results.find((r) => r.name === "core_team_email")).toMatchObject({ skipped: true });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});
