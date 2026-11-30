import { isValidElement, type ReactNode } from "react";
import { createTranslator } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import messages from "@/messages/cs.json";
import { SiteHeader } from "@/components/shared/site-header";
import HackerspacePage, { generateMetadata } from "./page";

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("next-intl/server", () => ({ getTranslations: async (namespace: keyof typeof messages) => createTranslator({ locale: "cs", messages, namespace }) }));

const links = (node: ReactNode): string[] => {
  if (Array.isArray(node)) return node.flatMap(links);
  if (!isValidElement<{ href?: string; children?: ReactNode }>(node)) return [];
  return [...(node.props.href ? [node.props.href] : []), ...links(node.props.children)];
};

describe("public hackerspace", () => {
  it("shows both membership calls to action without a session", async () => {
    expect(links(await HackerspacePage()).filter((href) => href === "/membership")).toHaveLength(2);
  });

  it("allows indexing and retains its canonical URL", async () => {
    const metadata = await generateMetadata();
    expect(metadata.robots).toBeUndefined();
    expect(metadata.alternates?.canonical).toBe("/hackerspace");
  });

  it("links hackerspace from the shared main menu", async () => {
    expect(links(await SiteHeader())).toEqual(expect.arrayContaining(["/hackerspace", "/membership"]));
  });
});
