"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { useTranslations } from "next-intl";

export type HelpGuideSummary = { slug: string; title: string; summary: string; steps: number; text: string };

/** The guides as cards, filtered as the person types over their titles, summaries and every step. */
export function HelpSearch({ guides }: { guides: HelpGuideSummary[] }) {
  const t = useTranslations("help");
  const [query, setQuery] = useState("");
  const shown = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return words.length === 0 ? guides : guides.filter((guide) => words.every((word) => guide.text.includes(word)));
  }, [guides, query]);

  return (
    <div className="flex flex-col gap-6">
      <label className="relative block">
        <span className="sr-only">{t("searchLabel")}</span>
        <Search size={16} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("search")}
          className="h-11 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
        />
      </label>
      <p role="status" aria-live="polite" className="sr-only">
        {shown.length === 0 ? t("noResults") : ""}
      </p>
      {shown.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">{t("noResults")}</p>
      ) : (
        <ul role="list" className="grid gap-3 sm:grid-cols-2">
          {shown.map((guide) => (
            <li key={guide.slug}>
              <Link
                href={`/help/${guide.slug}`}
                className="flex h-full flex-col gap-1.5 rounded-xl border bg-card p-4 transition-colors hover:border-brand/50 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <span className="text-base font-semibold">{guide.title}</span>
                <span className="text-sm text-muted-foreground">{guide.summary}</span>
                <span className="mt-auto pt-2 text-xs text-muted-foreground">{t("stepsCount", { count: guide.steps })}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
