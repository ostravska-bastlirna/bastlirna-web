import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import type { RoadmapPhase } from "@/data/hackerspace";
import styles from "./status-card.module.css";

type StatusCardProps = {
  phases: readonly RoadmapPhase[];
  current: RoadmapPhase;
};

const pad = (value: number) => String(value).padStart(2, "0");

// Hero summary of the roadmap. Derived from the same data, so moving CURRENT_PHASE updates it too.
export const StatusCard = async ({ phases, current }: StatusCardProps) => {
  const t = await getTranslations("hackerspace");
  const currentIndex = Math.max(0, phases.indexOf(current));
  const total = phases.length;
  const rows = [
    { label: t("status.location"), value: t("status.locationValue"), className: "text-foreground" },
    { label: t("status.space"), value: t("status.spaceValue"), className: "text-amber" },
    { label: t("status.community"), value: t("status.communityValue"), className: "text-primary" },
  ];

  return (
    <section aria-label={t("status.label")} className="w-full border border-primary/40 bg-surface p-6 sm:p-7">
      <p className="flex items-center justify-end gap-2 text-sm text-primary">
        <span aria-hidden="true" className={cn("size-2.5 bg-primary", styles.led)} />
        {t("status.active")}
      </p>
      <p className="mt-4 text-base text-foreground">{t("status.currentPhase")}</p>
      <p className="mt-4 text-4xl leading-none tracking-[-.04em] text-primary">
        <span aria-hidden="true">{pad(currentIndex + 1)} / {pad(total)}</span>
        <span className="sr-only">{t("roadmapLabel", { current: currentIndex + 1, total })}</span>
      </p>
      <p className="mt-6 text-xl leading-tight text-foreground sm:text-2xl">{t(`phases.${current}.title`)}</p>
      <div className="mt-6 grid gap-2" style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }} aria-hidden="true">
        {phases.map((phase, i) => <span key={phase} className={cn("h-2", i <= currentIndex ? "bg-primary" : "bg-primary/15")} />)}
      </div>
      <dl className="mt-8 grid gap-4 border-t border-primary/25 pt-6 text-sm sm:text-base">
        {rows.map((row) => (
          <div key={row.label} className="flex items-baseline justify-between gap-4">
            <dt className="text-muted">{row.label}</dt>
            <dd className={row.className}>{row.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
};
