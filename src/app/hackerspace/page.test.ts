import { isValidElement, type ReactNode } from "react";
import { createTranslator } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import messages from "@/messages/cs.json";
import { createPreviewToken, getPreviewConfig, PREVIEW_COOKIE } from "@/lib/preview/session";
import { SiteHeader } from "@/components/shared/site-header";
import HackerspacePage, { generateMetadata } from "./page";

const session = vi.hoisted(() => ({ token: undefined as string | undefined }));
// Next's request context is provided by the framework; token verification stays real.
vi.mock("next/headers", () => ({ cookies: async () => ({ get: (name: string) => name === PREVIEW_COOKIE && session.token ? { value: session.token } : undefined }) }));
vi.mock("next-intl/server", () => ({ getTranslations: async (namespace: keyof typeof messages) => createTranslator({ locale: "cs", messages, namespace }) }));

const links = (node: ReactNode): string[] => {
  if (Array.isArray(node)) return node.flatMap(links);
  if (!isValidElement<{ href?: string; children?: ReactNode }>(node)) return [];
  return [...(node.props.href ? [node.props.href] : []), ...links(node.props.children)];
};

beforeEach(() => {
  vi.stubEnv("MEMBERSHIP_PREVIEW_ENABLED", "true");
  vi.stubEnv("MEMBERSHIP_PREVIEW_PASSWORD", "correct-horse-battery");
  vi.stubEnv("MEMBERSHIP_PREVIEW_SESSION_SECRET", "s".repeat(48));
  session.token = undefined;
});
afterEach(() => vi.unstubAllEnvs());

describe("public hackerspace", () => {
  it.each(["true", "false"])("renders without membership links for public visitors (preview enabled: %s)", async (enabled) => {
    vi.stubEnv("MEMBERSHIP_PREVIEW_ENABLED", enabled);
    expect(links(await HackerspacePage()).filter((href) => href.startsWith("/membership"))).toEqual([]);
  });

  it("keeps both membership calls to action for an authenticated preview session", async () => {
    session.token = await createPreviewToken(getPreviewConfig()!);
    expect(links(await HackerspacePage()).filter((href) => href === "/membership")).toHaveLength(2);
  });

  it("does not expose membership to a forged preview session", async () => {
    session.token = "v1.9999999999.deadbeef";
    expect(links(await HackerspacePage()).filter((href) => href.startsWith("/membership"))).toEqual([]);
  });

  it("allows indexing and retains its canonical URL", async () => {
    const metadata = await generateMetadata();
    expect(metadata.robots).toBeUndefined();
    expect(metadata.alternates?.canonical).toBe("/hackerspace");
  });

  it("links hackerspace from the shared main menu", async () => {
    expect(links(await SiteHeader())).toContain("/hackerspace");
  });
});
