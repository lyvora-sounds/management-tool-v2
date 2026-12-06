"use client";

import { useEffect, useState } from "react";
import { format } from "date-fns";
import { es, enUS } from "date-fns/locale";
import { useLocale, useTranslations } from "next-intl";
import { CalendarClock, GitBranch } from "lucide-react";
import { apiFetch } from "@/lib/apiClient";
import type { StateTransitionHistoryEntry } from "@/lib/metrics/storyPoints";
import { isEoqDeadline } from "@/lib/calendar/eoq";
import type { BoardQuarterRange } from "@/lib/boardQuarters";
import { cn } from "@/lib/utils";

export type TaskTimelineProps = {
  taskId: string;
  createdAt: Date;
  startDate: Date | null;
  dueDate: Date | null;
  quarter: string | null;
  deadlineKind: "date" | "eoq";
  quarterCalendar: BoardQuarterRange[];
};

type TimelineRow =
  | { kind: "created"; at: Date }
  | { kind: "planned"; at: Date; label: string }
  | { kind: "transition"; at: Date; entry: StateTransitionHistoryEntry };

export function TaskTimeline({
  taskId,
  createdAt,
  startDate,
  dueDate,
  quarter,
  deadlineKind,
  quarterCalendar,
}: TaskTimelineProps) {
  const t = useTranslations("task");
  const locale = useLocale();
  const dateFnsLocale = locale === "es" ? es : enUS;
  const [transitions, setTransitions] = useState<StateTransitionHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    apiFetch(`/api/tasks/${taskId}/state-history?limit=100`)
      .then(async (res) => {
        if (!res.ok) {
          // Fallback to board-scoped history if task route is not deployed yet.
          return null;
        }
        return (await res.json()) as { transitions?: StateTransitionHistoryEntry[] };
      })
      .then((data) => {
        if (cancelled) return;
        setTransitions(Array.isArray(data?.transitions) ? data.transitions : []);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [taskId]);

  const eoq = deadlineKind === "eoq" || isEoqDeadline(dueDate, quarter, quarterCalendar);

  const rows: TimelineRow[] = [
    { kind: "created", at: createdAt },
  ];

  if (startDate || dueDate || (eoq && quarter)) {
    const plannedAt = dueDate ?? startDate ?? createdAt;
    let label = t("timelinePlannedWindow");
    if (eoq && quarter) {
      label = t("timelineEoq", { quarter });
    } else if (startDate && dueDate) {
      label = t("timelineStartDue", {
        start: format(startDate, "d MMM yyyy", { locale: dateFnsLocale }),
        due: format(dueDate, "d MMM yyyy HH:mm", { locale: dateFnsLocale }),
      });
    } else if (dueDate) {
      label = t("timelineDue", {
        due: format(dueDate, "d MMM yyyy HH:mm", { locale: dateFnsLocale }),
      });
    } else if (startDate) {
      label = t("timelineStart", {
        start: format(startDate, "d MMM yyyy", { locale: dateFnsLocale }),
      });
    }
    rows.push({ kind: "planned", at: plannedAt, label });
  }

  for (const entry of transitions) {
    rows.push({ kind: "transition", at: new Date(entry.transitionedAt), entry });
  }

  rows.sort((a, b) => a.at.getTime() - b.at.getTime());

  return (
    <section
      aria-labelledby="task-timeline-heading"
      className="flex flex-col gap-2 rounded-xl border bg-background p-3.5"
      data-testid="task-timeline"
    >
      <div className="flex items-center gap-1.5 text-sm font-medium text-foreground">
        <CalendarClock size={15} className="text-muted-foreground" />
        <h3 id="task-timeline-heading">{t("timelineTitle")}</h3>
      </div>

      <ol className="relative flex flex-col gap-3 border-l border-border pl-4">
        {rows.map((row, index) => (
          <li key={`${row.kind}-${index}`} className="relative">
            <span
              className={cn(
                "absolute -left-[1.3rem] top-1.5 h-2.5 w-2.5 rounded-full border bg-background",
                row.kind === "created" && "border-primary bg-primary/20",
                row.kind === "planned" && "border-amber-500 bg-amber-500/20",
                row.kind === "transition" && "border-muted-foreground",
              )}
            />
            <div className="flex flex-col gap-0.5">
              <span className="text-xs text-muted-foreground">
                {format(row.at, "d MMM yyyy HH:mm", { locale: dateFnsLocale })}
              </span>
              {row.kind === "created" && (
                <span className="text-sm">{t("timelineCreated")}</span>
              )}
              {row.kind === "planned" && (
                <span className="text-sm">{row.label}</span>
              )}
              {row.kind === "transition" && (
                <span className="text-sm flex items-start gap-1.5">
                  <GitBranch size={14} className="shrink-0 mt-0.5 text-muted-foreground" />
                  <span>
                    {t("timelineMoved", {
                      from: row.entry.fromListTitle ?? t("timelineNoList"),
                      to: row.entry.toListTitle,
                      who: row.entry.movedByName ?? t("timelineUnknownActor"),
                    })}
                  </span>
                </span>
              )}
            </div>
          </li>
        ))}
        {!loading && transitions.length === 0 && (
          <li className="text-xs text-muted-foreground">{t("timelineNoMoves")}</li>
        )}
        {loading && (
          <li className="text-xs text-muted-foreground">{t("timelineLoading")}</li>
        )}
      </ol>
    </section>
  );
}
