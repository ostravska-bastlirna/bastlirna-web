import { afterEach, describe, expect, it, vi } from "vitest";
import { getDiscordInviteUrl } from "./links";

describe("getDiscordInviteUrl", () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each([
    "https://discord.gg/abc123",
    "https://discord.com/invite/abc123",
    "https://discord.ostravska-bastlirna.cz",
    "https://discord.ostravska-bastlirna.cz/",
  ])("accepts %s", (url) => {
    vi.stubEnv("DISCORD_INVITE_URL", url);
    expect(getDiscordInviteUrl()).toBe(url);
  });

  it.each(["", "https://example.com/", "http://discord.ostravska-bastlirna.cz/", "https://discord.ostravska-bastlirna.cz.evil.com/"])(
    "rejects %s",
    (url) => {
      vi.stubEnv("DISCORD_INVITE_URL", url);
      expect(getDiscordInviteUrl()).toBeUndefined();
    },
  );
});
