import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import type { RoadmapPhase } from "@/data/hackerspace";

type RoadmapProps = {
  phases: readonly RoadmapPhase[];
  current: RoadmapPhase;
};

const pad = (value: number) => String(value).padStart(2, "0");

export const Roadmap = async ({ phases, current }: RoadmapProps) => {
  const t = await getTranslations("hackerspace");
  const currentIndex = Math.max(0, phases.indexOf(current));
  const total = phases.length;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <p className="text-sm text-amber sm:text-base">{t("roadmapProgress", { current: pad(currentIndex + 1), total: pad(total) })}</p>
        <div className="flex gap-1.5" role="img" aria-label={t("roadmapLabel", { current: currentIndex + 1, total })}>
          {phases.map((phase, i) => <span key={phase} className={cn("h-3 w-8 sm:w-12", i < currentIndex ? "bg-primary" : i === currentIndex ? "bg-amber" : "border border-primary/40")} />)}
        </div>
      </div>
      <ol className="mt-10 grid gap-px border border-primary/30 bg-primary/30 lg:grid-cols-5">
        {phases.map((phase, i) => {
          const isCurrent = i === currentIndex;
          const items = t(`phases.${phase}.items`).split("|");
          return (
            <li key={phase} aria-current={isCurrent ? "step" : undefined} className={cn("flex flex-col bg-background p-5 sm:p-6", isCurrent && "bg-surface outline-2 -outline-offset-2 outline-amber")}>
              <p className={cn("text-xs", isCurrent ? "text-amber" : "text-primary")}>
                <span aria-hidden="true">[{pad(i + 1)}]</span>
                <span className="sr-only">{t("roadmapProgress", { current: i + 1, total })}</span>
                <span className="ml-2">{isCurrent ? t("roadmapCurrent") : i < currentIndex ? t("roadmapDone") : t("roadmapNext")}</span>
              </p>
              <h3 className={cn("mt-4 text-lg leading-tight", !isCurrent && i > currentIndex && "text-foreground/80")}>{t(`phases.${phase}.title`)}</h3>
              <ul className="mt-4 grid gap-2 text-sm leading-6 text-muted">
                {items.map((item) => <li key={item} className="flex gap-2"><span aria-hidden="true" className={isCurrent ? "text-amber" : "text-primary/70"}>-</span>{item}</li>)}
              </ul>
            </li>
          );
        })}
      </ol>
    </div>
  );
};
