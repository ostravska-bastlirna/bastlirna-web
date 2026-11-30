import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { SiteHeader } from "@/components/shared/site-header";
import { TerminalRule } from "@/components/shared/terminal-rule";
import { Button } from "@/components/ui/button";
import { previewRobots } from "@/lib/preview/guard";
import { getPreviewConfig, safePreviewTarget } from "@/lib/preview/session";
import { fieldClass, labelClass } from "@/components/membership/field-styles";

export const dynamic = "force-dynamic";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations("preview"))("pageTitle"), robots: previewRobots });

type PreviewPageProps = {
  searchParams: Promise<{ stav?: string; next?: string }>;
};

export default async function PreviewPage({ searchParams }: PreviewPageProps) {
  if (!getPreviewConfig()) notFound();
  const { stav, next } = await searchParams;
  const t = await getTranslations("preview");
  const message = stav === "chyba" ? t("wrong") : stav === "limit" ? t("limit") : undefined;

  return (
    <main className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <section className="mx-auto max-w-xl px-5 py-16 sm:px-8 lg:py-24">
        <TerminalRule />
        <h1 className="mt-8 text-4xl leading-[1.1] tracking-[-.06em]">{t("title")}</h1>
        <p className="mt-6 text-sm leading-7 text-muted">{t("description")}</p>
        <form method="post" action="/api/preview/login" className="mt-10 grid gap-3">
          <input type="hidden" name="next" value={safePreviewTarget(next)} />
          <label htmlFor="preview-password" className={labelClass}>{t("password")}</label>
          <input id="preview-password" name="password" type="password" required autoComplete="current-password" className={fieldClass} aria-describedby={message ? "preview-error" : undefined} />
          {message && <p id="preview-error" role="alert" className="text-sm text-amber">{message}</p>}
          <Button type="submit" className="mt-4 justify-self-start">{t("submit")}</Button>
        </form>
      </section>
    </main>
  );
}
