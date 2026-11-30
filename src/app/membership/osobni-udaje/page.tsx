import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { SiteHeader } from "@/components/shared/site-header";
import { TerminalRule } from "@/components/shared/terminal-rule";
import { PRIVACY_NOTICE_VERSION } from "@/lib/membership/schema";

export const dynamic = "force-dynamic";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations("privacy"))("pageTitle") });

// Sections whose content is a legal decision the Core Team has not made yet. Shown as open, never invented.
const OPEN_SECTIONS = new Set(["controller", "legalBasis", "retention"]);
const SECTIONS = ["controller", "data", "purpose", "legalBasis", "access", "processors", "turnstile", "retention", "rights", "analytics"] as const;

export default async function PrivacyPage() {
  const t = await getTranslations("privacy");

  return (
    <main className="bg-background text-foreground">
      <SiteHeader />
      <article className="mx-auto max-w-3xl px-5 py-16 sm:px-8 lg:py-24">
        <TerminalRule />
        <h1 className="mt-8 text-4xl leading-[1.1] tracking-[-.06em] sm:text-5xl">{t("title")}</h1>
        <p className="mt-6 border-l-2 border-amber pl-4 text-sm leading-7 text-amber">{t("draft", { version: PRIVACY_NOTICE_VERSION })}</p>
        <div className="mt-12 grid gap-10">
          {SECTIONS.map((key) => (
            <section key={key} aria-labelledby={`oou-${key}`}>
              <h2 id={`oou-${key}`} className="text-xl leading-tight">{t(`sections.${key}.title`)}</h2>
              <p className="mt-3 text-sm leading-7 text-muted">
                {t(`sections.${key}.text`)}
                {OPEN_SECTIONS.has(key) && <span className="ml-2 text-amber">[{t("todo")}]</span>}
              </p>
              {key === "turnstile" && (
                <a href="https://www.cloudflare.com/en-gb/turnstile-privacy-policy/" target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-sm leading-7 text-primary underline underline-offset-4 hover:text-primary-strong focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
                  {t("sections.turnstile.link")} <span className="text-muted">({t("sections.turnstile.newTab")})</span>
                </a>
              )}
            </section>
          ))}
        </div>
        <Link href="/membership#registrace" className="mt-12 inline-flex min-h-12 items-center border-b border-primary/60 text-sm text-primary hover:text-primary-strong focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"><span aria-hidden="true" className="mr-2">←</span>{t("back")}</Link>
      </article>
    </main>
  );
}
