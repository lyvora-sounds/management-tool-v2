"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { CheckCircle2, Circle, AlertCircle } from "lucide-react";
import { formatDueDate } from "@/lib/i18nFormat";
import { UpcomingTasksProps } from "./UpcomingTasks.types";
import { PANEL, SectionLabel } from "../SectionLabel";
import { PriorityBadge } from "@/components/Shared/PriorityBadge/PriorityBadge";

export function UpcomingTasks({ tasks }: UpcomingTasksProps) {
  const t = useTranslations();
  const locale = useLocale();

  return (
    <section className={PANEL}>
      <SectionLabel aside={t("dashboard.next7Days")}>{t("dashboard.upcomingTasks")}</SectionLabel>

      {tasks.length === 0 ? (
        <p className="py-6 text-sm text-muted-foreground">{t("dashboard.noUpcoming")}</p>
      ) : (
        <ul role="list" className="flex flex-col divide-y">
          {tasks.map((task) => {
            if (!task.dueDate) return null;
            const due = formatDueDate(task.dueDate, t, locale);
            return (
              <li key={task.id}>
                <Link
                  href={`/board/${task.list.board.id}?taskId=${task.id}`}
                  className="group -mx-2 grid grid-cols-[5.5rem_1fr_auto] items-center gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <span className={`flex items-center gap-2 text-xs tabular-nums ${due.isOverdue ? "font-medium text-destructive" : "text-muted-foreground"}`}>
                    {task.completed ? (
                      <CheckCircle2 size={14} className="shrink-0 text-brand" />
                    ) : due.isOverdue ? (
                      <AlertCircle size={14} className="shrink-0" />
                    ) : (
                      <Circle size={14} className="shrink-0" />
                    )}
                    <span className="truncate">{due.label}</span>
                  </span>

                  <span className="min-w-0">
                    <span className={`block truncate text-sm font-medium ${task.completed ? "text-muted-foreground line-through" : ""}`}>{task.title}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {task.list.board.title} · {task.list.title}
                    </span>
                  </span>

                  {task.priority ? (
                    <PriorityBadge priority={task.priority} label={t(`priority.${task.priority}` as "priority.urgent")} showLabel={false} />
                  ) : (
                    <span />
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
