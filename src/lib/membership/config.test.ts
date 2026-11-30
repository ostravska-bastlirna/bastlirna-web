import { describe, expect, it } from "vitest";
import { getRegistrationConfig } from "./config";

const live = {
  MEMBERSHIP_REGISTRATION_ENABLED: "true",
  OUTLINE_URL: "https://outline.example/",
  OUTLINE_API_KEY: "key",
  OUTLINE_MEMBERSHIP_COLLECTION_ID: "11111111-1111-4111-8111-111111111111",
  OUTLINE_MEMBERSHIP_PARENT_DOCUMENT_ID: "22222222-2222-4222-8222-222222222222",
  TURNSTILE_SECRET_KEY: "secret",
};

const env = (values: Record<string, string>) => values as unknown as NodeJS.ProcessEnv;

describe("registration config", () => {
  it("is disabled by default", () => {
    expect(getRegistrationConfig(env({}))).toEqual({ mode: "disabled" });
    expect(getRegistrationConfig(env({ ...live, MEMBERSHIP_REGISTRATION_ENABLED: "" }))).toEqual({ mode: "disabled" });
  });

  it("stays disabled when Outline or Turnstile is incomplete", () => {
    expect(getRegistrationConfig(env({ ...live, TURNSTILE_SECRET_KEY: "" })).mode).toBe("disabled");
    expect(getRegistrationConfig(env({ ...live, OUTLINE_URL: "http://outline.example" })).mode).toBe("disabled");
    expect(getRegistrationConfig(env({ ...live, OUTLINE_MEMBERSHIP_COLLECTION_ID: "not-a-uuid" })).mode).toBe("disabled");
  });

  it("is live with Outline and Turnstile; Resend and Discord are optional", () => {
    const config = getRegistrationConfig(env(live));
    expect(config.mode).toBe("live");
    if (config.mode === "live") {
      expect(config.outline.url).toBe("https://outline.example");
      expect(config.resend).toBeUndefined();
      expect(config.discordWebhookUrl).toBeUndefined();
    }
  });

  it("ignores a webhook URL that is not a Discord webhook", () => {
    const config = getRegistrationConfig(env({ ...live, DISCORD_MEMBERSHIP_WEBHOOK_URL: "https://evil.example/api/webhooks/1/x" }));
    expect(config.mode === "live" && config.discordWebhookUrl).toBeUndefined();
  });

  it("never uses mock integrations outside next dev", () => {
    expect(getRegistrationConfig(env({ ...live, NODE_ENV: "production", MEMBERSHIP_MOCK_INTEGRATIONS: "true" })).mode).toBe("live");
    expect(getRegistrationConfig(env({ MEMBERSHIP_REGISTRATION_ENABLED: "true", NODE_ENV: "production", MEMBERSHIP_MOCK_INTEGRATIONS: "true" })).mode).toBe("disabled");
    expect(getRegistrationConfig(env({ MEMBERSHIP_REGISTRATION_ENABLED: "true", NODE_ENV: "development", MEMBERSHIP_MOCK_INTEGRATIONS: "true" })).mode).toBe("mock");
  });
});
