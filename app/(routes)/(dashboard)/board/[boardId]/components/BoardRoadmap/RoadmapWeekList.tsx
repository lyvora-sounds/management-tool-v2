"use client";

import { useLocale, useTranslations } from "next-intl";
import { Lock, TriangleAlert } from "lucide-react";
import { dateLocale } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { dayToDate, type Conflict, type RoadmapEdge, type RoadmapTask, type Schedule } from "@/lib/roadmap";

/** Monday of the week a day falls in, as a day number. */
function weekStart(day: number): number {
  const weekday = dayToDate(day).getDay();
  return day - ((weekday + 6) % 7);
}

type Props = {
  tasks: readonly RoadmapTask[];
  schedules: ReadonlyMap<string, Schedule>;
  edges: readonly RoadmapEdge[];
  conflicts: readonly Conflict[];
  criticalIds: ReadonlySet<string>;
  onOpen: (taskId: string) => void;
};

/**
 * The roadmap on a phone: the tickets by week, each one with its dependencies written out, because a canvas of bars and
 * lines does not fit a narrow screen. The same list is what a screen reader gets for the lines of the timeline.
 */
export function RoadmapWeekList({ tasks, schedules, edges, conflicts, criticalIds, onOpen }: Props) {
  const t = useTranslations("roadmap");
  const locale = useLocale();
  const fmt = (day: number, options: Intl.DateTimeFormatOptions) =>
    dayToDate(day).toLocaleDateString(dateLocale(locale), options);

  const byId = new Map(tasks.map((task) => [task.id, task]));
  const conflicted = new Set(conflicts.map((c) => `${c.blockerId}>${c.blockedId}`));
  const scheduled = tasks
    .filter((task) => schedules.has(task.id))
    .sort((a, b) => schedules.get(a.id)!.start - schedules.get(b.id)!.start || a.key.localeCompare(b.key));

  const weeks: { start: number; tasks: RoadmapTask[] }[] = [];
  for (const task of scheduled) {
    const start = weekStart(schedules.get(task.id)!.start);
    const last = weeks[weeks.length - 1];
    if (last && last.start === start) last.tasks.push(task);
    else weeks.push({ start, tasks: [task] });
  }

  const names = (ids: string[]) => ids.map((id) => byId.get(id)?.key).filter(Boolean).join(", ");

  return (
    <div className="flex flex-col gap-4">
      {weeks.map((week) => (
        <section key={week.start} aria-label={t("weekOf", { date: fmt(week.start, { day: "numeric", month: "short" }) })} className="flex flex-col gap-1.5">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {t("weekOf", { date: fmt(week.start, { day: "numeric", month: "short" }) })}
          </h3>
          <ul role="list" className="flex flex-col gap-1.5">
            {week.tasks.map((task) => {
              const schedule = schedules.get(task.id)!;
              const blockers = edges.filter((e) => e.to === task.id).map((e) => e.from);
              const blocked = edges.filter((e) => e.from === task.id).map((e) => e.to);
              const inConflict = blockers.some((from) => conflicted.has(`${from}>${task.id}`));
              return (
                <li key={task.id}>
                  <button
                    type="button"
                    onClick={() => onOpen(task.id)}
                    className={cn(
                      "flex min-h-11 w-full cursor-pointer flex-col gap-1 rounded-lg border bg-card px-3 py-2 text-left transition-colors hover:bg-muted",
                      inConflict && "border-red-500/60",
                      criticalIds.has(task.id) && !inConflict && "border-amber-500/60",
                    )}
                  >
                    <span className="flex items-center gap-2 text-sm">
                      <span className="shrink-0 font-mono text-xs text-muted-foreground">{task.key}</span>
                      <span className={cn("min-w-0 flex-1 truncate", task.completed && "text-muted-foreground line-through")}>{task.title}</span>
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {schedule.source === "quarter"
                        ? t("plannedFor", { quarter: task.quarter ?? "" })
                        : t("range", {
                            start: fmt(schedule.start, { day: "numeric", month: "short" }),
                            end: fmt(schedule.end, { day: "numeric", month: "short" }),
                          })}
                    </span>
                    {blockers.length > 0 && (
                      <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Lock size={11} aria-hidden />
                        {t("blockedByLine", { tickets: names(blockers) })}
                      </span>
                    )}
                    {blocked.length > 0 && <span className="text-xs text-muted-foreground">{t("blocksLine", { tickets: names(blocked) })}</span>}
                    {inConflict && (
                      <span className="flex items-center gap-1 text-xs font-medium text-red-600 dark:text-red-400">
                        <TriangleAlert size={11} aria-hidden />
                        {t("conflictMark")}
                      </span>
                    )}
                    {criticalIds.has(task.id) && <span className="text-xs font-medium text-amber-700 dark:text-amber-300">{t("criticalMark")}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
