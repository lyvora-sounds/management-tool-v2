"use client";

import { useTranslations } from "next-intl";
import { PriorityBadge } from "@/components/Shared/PriorityBadge/PriorityBadge";
import { FlipCard } from "../FlipCard";
import { PANEL, SectionLabel } from "../SectionLabel";

interface PriorityCounts {
  urgent: number;
  high: number;
  medium: number;
  low: number;
  none: number;
}

const PRIORITY_ITEMS = [
  { key: "urgent", color: "#ef4444" },
  { key: "high", color: "#f97316" },
  { key: "medium", color: "#eab308" },
  { key: "low", color: "#22c55e" },
  { key: "none", color: "#94a3b8" },
] as const;

const R = 38;
const C = 2 * Math.PI * R;

/** The priorities: a stacked bar with the list on one face, a donut with its legend on the other. */
export function PriorityBreakdownChart({ counts }: { counts: PriorityCounts }) {
  const t = useTranslations("dashboard");
  const tPriority = useTranslations("priority");
  const tCommon = useTranslations("common");
  const total = counts.urgent + counts.high + counts.medium + counts.low + counts.none;
  const items = PRIORITY_ITEMS.map((item) => ({ ...item, label: tPriority(item.key), count: counts[item.key] }));

  const visible = items.filter((item) => item.count > 0);
  const segments = visible.map((item, index) => {
    const before = visible.slice(0, index).reduce((sum, other) => sum + other.count, 0);
    return { ...item, len: (item.count / total) * C, offset: -(before / total) * C };
  });

  const header = (flip: React.ReactNode) => (
    <SectionLabel
      aside={
        <span className="flex items-center gap-2">
          {t("taskCount", { count: total })}
          {flip}
        </span>
      }
    >
      {t("priorityBreakdown")}
    </SectionLabel>
  );

  return (
    <FlipCard
      front={(flip) => (
        <section className={PANEL}>
          {header(flip)}
          <div className="flex h-2 w-full gap-px overflow-hidden rounded-full bg-muted" role="img" aria-label={t("priorityBreakdown")}>
            {segments.map((item) => (
              <span key={item.key} className="h-full" style={{ width: `${(item.count / total) * 100}%`, backgroundColor: item.color }} />
            ))}
          </div>
          <ul className="flex flex-col gap-1.5 text-sm">
            {items.map((item) => {
              const pct = total === 0 ? 0 : Math.round((item.count / total) * 100);
              return (
                <li key={item.key} className="flex items-center justify-between gap-2">
                  <PriorityBadge priority={item.key} label={item.label} className="min-w-0 text-muted-foreground" />
                  <span className="tabular-nums">
                    <span className="font-medium">{item.count}</span>
                    <span className="ml-1.5 text-xs text-muted-foreground/70">{pct}%</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      back={(flip) => (
        <section className={PANEL}>
          {header(flip)}
          <div className="flex flex-1 items-center justify-around gap-4 py-1">
            <div className="relative flex size-36 shrink-0 items-center justify-center">
              <svg viewBox="0 0 100 100" className="size-full -rotate-90" role="img" aria-label={t("priorityBreakdown")}>
                <circle cx="50" cy="50" r={R} fill="none" stroke="currentColor" className="text-muted" strokeWidth="12" />
                {segments.map((seg) => (
                  <circle key={seg.key} cx="50" cy="50" r={R} fill="none" stroke={seg.color} strokeWidth="12" strokeDasharray={`${seg.len} ${C - seg.len}`} strokeDashoffset={seg.offset} />
                ))}
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-bold tabular-nums tracking-tight">{total}</span>
                <span className="text-xs text-muted-foreground">{tCommon("total")}</span>
              </div>
            </div>
            <ul className="flex flex-col gap-2 text-xs">
              {items.map((item) => (
                <li key={item.key} className="flex items-center gap-2">
                  <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: item.color }} aria-hidden />
                  <span className="text-muted-foreground">{item.label}</span>
                  <span className="ml-auto pl-2 font-medium tabular-nums">{item.count}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    />
  );
}
