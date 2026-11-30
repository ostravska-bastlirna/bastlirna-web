import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { PollResults } from "@/components/hackerspace/poll-results";
import { Roadmap } from "@/components/hackerspace/roadmap";
import { StatusCard } from "@/components/hackerspace/status-card";
import { SiteHeader } from "@/components/shared/site-header";
import { TerminalRule } from "@/components/shared/terminal-rule";
import { Button } from "@/components/ui/button";
import { CURRENT_PHASE, FACILITIES, ROADMAP_PHASES } from "@/data/hackerspace";
import { getDiscordInviteUrl } from "@/lib/links";
import { getContactEmail } from "@/lib/membership/config";
import { hasPreviewAccess } from "@/lib/preview/guard";

export const dynamic = "force-dynamic";

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getTranslations("hackerspace");
  return { title: t("pageTitle"), description: t("metaDescription"), alternates: { canonical: "/hackerspace" } };
};

const SectionHeading = ({ id, title, text }: { id: string; title: string; text: string }) => (
  <>
    <TerminalRule />
    <h2 id={id} className="mt-8 text-4xl leading-[1.1] tracking-[-.06em] sm:text-5xl">{title}</h2>
    <p className="mt-6 max-w-[60ch] text-sm leading-7 text-muted sm:text-base">{text}</p>
  </>
);

export default async function HackerspacePage() {
  const showMembership = await hasPreviewAccess();
  const t = await getTranslations("hackerspace");
  const contactEmail = getContactEmail();
  const inviteUrl = getDiscordInviteUrl();
  const partnerHref = contactEmail ? `mailto:${contactEmail}?subject=${encodeURIComponent(t("partnerSubject"))}` : inviteUrl;

  return (
    <main className="bg-background text-foreground">
      <SiteHeader />

      <section className="border-b border-primary/30 px-5 py-14 sm:px-8 lg:px-12 lg:py-24">
        <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-[1.1fr_.9fr] lg:gap-16">
          <div>
            <p className="inline-block bg-surface px-2 py-1 text-xs text-foreground sm:text-sm"><span aria-hidden="true">&gt; </span>{t("prompt")}</p>
            <h1 className="mt-8 text-[clamp(2.4rem,4.6vw,4.2rem)] leading-[1.05] tracking-[-.06em]">{t("title")}</h1>
            <p className="mt-6 max-w-[46ch] text-base leading-7 text-muted sm:text-lg sm:leading-8">{t("intro")}</p>
            {showMembership && <div className="mt-8 flex flex-wrap gap-4">
              <Button asChild><Link href="/membership">{t("ctaPrimary")} <span aria-hidden="true">↗</span></Link></Button>
            </div>}
          </div>
          <StatusCard phases={ROADMAP_PHASES} current={CURRENT_PHASE} />
        </div>
      </section>

      <section aria-labelledby="anketa" className="border-b border-primary/30 px-5 py-20 sm:px-8 lg:px-12 lg:py-28">
        <div className="mx-auto max-w-7xl">
          <SectionHeading id="anketa" title={t("pollTitle")} text={t("pollText")} />
          <div className="mt-12"><PollResults /></div>
        </div>
      </section>

      <section aria-labelledby="zazemi" className="border-b border-primary/30 px-5 py-20 sm:px-8 lg:px-12 lg:py-28">
        <div className="mx-auto max-w-7xl">
          <SectionHeading id="zazemi" title={t("facilitiesTitle")} text={t("facilitiesText")} />
          <ul className="mt-12 grid gap-px border border-primary/30 bg-primary/30 sm:grid-cols-2 lg:grid-cols-4">
            {FACILITIES.map((key) => (
              <li key={key} className="bg-background p-5 sm:p-6">
                <p className="inline-block border border-amber/60 px-2 py-0.5 text-xs text-amber">{t("planned")}</p>
                <h3 className="mt-5 text-lg leading-tight">{t(`facilities.${key}.title`)}</h3>
                <p className="mt-3 text-sm leading-6 text-muted">{t(`facilities.${key}.text`)}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="roadmapa" className="border-b border-primary/30 px-5 py-20 sm:px-8 lg:px-12 lg:py-28">
        <div className="mx-auto max-w-7xl">
          <SectionHeading id="roadmapa" title={t("roadmapTitle")} text={t("roadmapText")} />
          <div className="mt-12"><Roadmap phases={ROADMAP_PHASES} current={CURRENT_PHASE} /></div>
        </div>
      </section>

      <section aria-labelledby="zapojit" className="bg-surface px-5 py-20 sm:px-8 lg:px-12 lg:py-24">
        <div className="mx-auto max-w-7xl">
          <h2 id="zapojit" className="text-3xl leading-tight tracking-[-.05em] sm:text-4xl">{t("ctaTitle")}</h2>
          <p className="mt-5 max-w-[55ch] text-sm leading-7 text-muted">{t("ctaText")}</p>
          <div className="mt-10 flex flex-wrap items-start gap-5">
            {showMembership && <Button asChild><Link href="/membership">{t("ctaPrimary")} <span aria-hidden="true">→</span></Link></Button>}
            {partnerHref && (
              <div className="flex flex-col items-start gap-2">
                <Button asChild variant="outline"><a href={partnerHref} {...(contactEmail ? {} : { target: "_blank", rel: "noopener noreferrer" })}>{t("ctaSecondary")}{!contactEmail && <span aria-hidden="true"> ↗</span>}</a></Button>
                <p className="text-xs text-muted">{contactEmail ? t("ctaSecondaryHint") : t("ctaSecondaryDiscord")}</p>
              </div>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
