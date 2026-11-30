import type { Metadata } from "next";
import Link from "next/link";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { MembershipForm, type RegistrationStatus } from "@/components/membership/membership-form";
import { PreviewBar } from "@/components/shared/preview-bar";
import { SiteHeader } from "@/components/shared/site-header";
import { TerminalRule } from "@/components/shared/terminal-rule";
import { getRegistrationConfig, getTurnstileSiteKey } from "@/lib/membership/config";
import { previewRobots, requirePreviewAccess } from "@/lib/preview/guard";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getTranslations("membership");
  return { title: t("pageTitle"), description: t("metaDescription"), robots: previewRobots, alternates: { canonical: "/membership" } };
};

// "available" marks what the community already does today; everything else is planned and not guaranteed.
const VALUES = [
  { key: "community", available: true },
  { key: "hackerspace", available: false },
  { key: "equipment", available: false },
  { key: "infrastructure", available: false },
  { key: "projects", available: true },
  { key: "direction", available: true },
] as const;

export default async function MembershipPage() {
  await requirePreviewAccess();
  const t = await getTranslations("membership");
  const messages = await getMessages();
  const config = getRegistrationConfig();
  const status: RegistrationStatus = config.mode;
  const ways = t("ways").split("|");

  return (
    <main className="bg-background text-foreground">
      <PreviewBar />
      <SiteHeader />

      <section className="border-b border-primary/30 px-5 py-14 sm:px-8 lg:px-12 lg:py-24">
        <div className="mx-auto max-w-7xl">
          <p className="text-xs text-primary sm:text-sm"><span aria-hidden="true">&gt; </span>{t("prompt")}</p>
          <h1 className="mt-8 max-w-[14ch] text-[clamp(2.6rem,6vw,5.4rem)] leading-[1.02] tracking-[-.07em]">{t("title")}</h1>
          <p className="mt-8 max-w-[44ch] text-base leading-7 text-white sm:text-xl sm:leading-8">{t("intro")}</p>
          <Link href="/hackerspace" className="mt-8 inline-flex min-h-12 items-center border-b border-primary/60 text-sm text-primary hover:text-primary-strong focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">{t("hackerspaceLink")} <span aria-hidden="true" className="ml-2">→</span></Link>
        </div>
      </section>

      <section aria-labelledby="hodnota" className="border-b border-primary/30 px-5 py-20 sm:px-8 lg:px-12 lg:py-28">
        <div className="mx-auto max-w-7xl">
          <TerminalRule />
          <h2 id="hodnota" className="mt-8 text-4xl leading-[1.1] tracking-[-.06em] sm:text-5xl">{t("valueTitle")}</h2>
          <p className="mt-6 max-w-[60ch] text-sm leading-7 text-muted sm:text-base">{t("valueText")}</p>
          <ul className="mt-12 grid gap-px border border-primary/30 bg-primary/30 sm:grid-cols-2 lg:grid-cols-3">
            {VALUES.map(({ key, available }) => (
              <li key={key} className="bg-background p-5 sm:p-6">
                <p className={cn("inline-block border px-2 py-0.5 text-xs", available ? "border-primary/60 text-primary" : "border-amber/60 text-amber")}>{available ? t("available") : t("planned")}</p>
                <h3 className="mt-5 text-lg leading-tight">{t(`values.${key}.title`)}</h3>
                <p className="mt-3 text-sm leading-6 text-muted">{t(`values.${key}.text`)}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="zpusoby" className="border-b border-primary/30 px-5 py-20 sm:px-8 lg:px-12 lg:py-28">
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[.9fr_1.1fr] lg:gap-20">
          <div>
            <TerminalRule />
            <h2 id="zpusoby" className="mt-8 text-4xl leading-[1.1] tracking-[-.06em] sm:text-5xl">{t("waysTitle")}</h2>
            <p className="mt-6 max-w-[48ch] text-sm leading-7 text-muted sm:text-base">{t("waysText")}</p>
          </div>
          <ul className="grid content-start gap-px border border-primary/30 bg-primary/30 sm:grid-cols-2">
            {ways.map((way) => <li key={way} className="flex gap-3 bg-background p-5 text-sm leading-6"><span aria-hidden="true" className="text-primary">+</span>{way}</li>)}
          </ul>
        </div>
      </section>

      <section aria-labelledby="registrace" className="px-5 py-20 sm:px-8 lg:px-12 lg:py-28">
        <div className="mx-auto max-w-6xl">
          <NextIntlClientProvider messages={{ membershipForm: messages.membershipForm }}>
            <MembershipForm status={status} turnstileSiteKey={getTurnstileSiteKey()} privacyHref="/membership/osobni-udaje" />
          </NextIntlClientProvider>
        </div>
      </section>
    </main>
  );
}
