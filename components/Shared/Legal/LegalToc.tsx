"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

type Entry = { id: string; title: string };

/** The sections of the page, read from its own headings (`h2` inside `[data-legal-body]`), with the one in view marked. */
export function LegalToc() {
  const t = useTranslations("landing");
  const [entries, setEntries] = useState<Entry[]>([]);
  const [active, setActive] = useState("");

  useEffect(() => {
    const headings = Array.from(document.querySelectorAll<HTMLElement>("[data-legal-body] h2"));
    headings.forEach((heading, index) => {
      if (!heading.id) heading.id = `section-${index + 1}`;
    });
    // The headings are read from the page after it is drawn, so the list is set a frame later.
    const frame = requestAnimationFrame(() => setEntries(headings.map((heading) => ({ id: heading.id, title: heading.textContent ?? "" }))));

    const observer = new IntersectionObserver(
      (items) => {
        const visible = items.filter((item) => item.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-96px 0px -65% 0px" },
    );
    headings.forEach((heading) => observer.observe(heading));
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  if (entries.length === 0) return null;

  return (
    <nav aria-label={t("legalToc")} className="text-sm">
      <p className="mb-3 text-xs font-medium uppercase tracking-widest text-muted-foreground">{t("legalToc")}</p>
      <ol className="flex flex-col gap-0.5 border-l border-foreground/10">
        {entries.map((entry) => (
          <li key={entry.id}>
            <a
              href={`#${entry.id}`}
              className={cn(
                "-ml-px block border-l py-1.5 pl-4 leading-snug transition-colors",
                active === entry.id
                  ? "border-violet-500 font-medium text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {entry.title}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
