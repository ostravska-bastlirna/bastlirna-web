"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";

export const SuccessBanner = () => {
  const t = useTranslations("membershipForm.success");
  const heading = useRef<HTMLHeadingElement>(null);
  const steps = t("steps").split("|");

  // Move focus to the banner so keyboard and screen reader users hear the result.
  useEffect(() => heading.current?.focus(), []);

  return (
    <div role="status" className="border-2 border-primary bg-surface p-6 sm:p-10">
      <p className="text-xs text-primary" aria-hidden="true">{t("status")}</p>
      <h2 ref={heading} tabIndex={-1} className="mt-6 text-3xl leading-tight tracking-[-.05em] focus:outline-none sm:text-4xl">{t("title")}</h2>
      <p className="mt-5 text-base leading-7 text-foreground">{t("text")}</p>
      <h3 className="mt-10 text-lg text-amber">{t("nextTitle")}</h3>
      <ol className="mt-5 grid gap-3">
        {steps.map((step, i) => (
          <li key={step} className="grid grid-cols-[auto_1fr] gap-4 text-sm leading-6 text-muted sm:text-base">
            <span className="text-primary" aria-hidden="true">[{String(i + 1).padStart(2, "0")}]</span>
            <span>{step}</span>
          </li>
        ))}
      </ol>
    </div>
  );
};
