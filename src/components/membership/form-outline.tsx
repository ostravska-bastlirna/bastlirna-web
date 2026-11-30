"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export type OutlineSection = { id: string; title: string };

type FormOutlineProps = {
  label: string;
  title: string;
  sections: OutlineSection[];
};

/** Document-style outline of the form sections. Plain anchor links, so it works without JS and with a keyboard. */
export const FormOutline = ({ label, title, sections }: FormOutlineProps) => {
  const [active, setActive] = useState<string | undefined>(sections[0]?.id);

  useEffect(() => {
    // Current section = the last one whose top has passed 30 % of the viewport; at the very bottom, the last one.
    let frame = 0;
    const update = () => {
      frame = 0;
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      let current = sections[0]?.id;
      for (const section of sections) {
        const element = document.getElementById(section.id);
        if (element && element.getBoundingClientRect().top <= window.innerHeight * 0.3) current = section.id;
      }
      setActive(atBottom ? sections.at(-1)?.id : current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [sections]);

  return (
    <nav aria-label={label} className="sticky top-8">
      <p className="text-xs text-muted" aria-hidden="true">{title}</p>
      <ol className="mt-4 grid border-l border-primary/30">
        {sections.map((section, i) => {
          const isActive = section.id === active;
          return (
            <li key={section.id}>
              <a
                href={`#${section.id}`}
                aria-current={isActive ? "location" : undefined}
                className={cn(
                  "-ml-px flex gap-3 border-l-2 py-2 pl-4 text-sm leading-5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                  isActive ? "border-primary text-foreground" : "border-transparent text-muted hover:text-primary",
                )}
              >
                <span aria-hidden="true" className={isActive ? "text-primary" : "text-primary/60"}>[{String(i + 1).padStart(2, "0")}]</span>
                <span>{section.title}</span>
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
};
