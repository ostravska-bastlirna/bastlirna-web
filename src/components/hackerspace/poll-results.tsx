import { getTranslations } from "next-intl/server";
import { POLL_RESULTS, POLL_SOURCE_URL } from "@/data/hackerspace";

// Each vote is one square, filled for "yes": the real counts stay visible instead of being turned into percentages.
export const PollResults = async () => {
  const t = await getTranslations("hackerspace");
  return (
    <div>
      <ul className="grid gap-px border border-primary/30 bg-primary/30 md:grid-cols-2">
        {POLL_RESULTS.map(({ key, yes, total }) => (
          <li key={key} className="bg-background p-5 sm:p-6">
            <p className="text-2xl leading-none text-primary sm:text-3xl">{yes}<span className="text-muted"> / {total}</span></p>
            <div className="mt-4 flex flex-wrap gap-1" aria-hidden="true">
              {Array.from({ length: total }, (_, i) => <span key={i} className={i < yes ? "size-3.5 bg-primary" : "size-3.5 border border-primary/40"} />)}
            </div>
            <p className="mt-4 text-sm leading-6 text-foreground"><span className="sr-only">{t("pollVotes", { yes, total })} </span>{t(`pollItems.${key}`)}</p>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs text-muted"><a href={POLL_SOURCE_URL} target="_blank" rel="noopener noreferrer" className="border-b border-primary/60 text-primary hover:text-primary-strong focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">{t("pollSource")} <span aria-hidden="true">↗</span></a></p>
    </div>
  );
};
