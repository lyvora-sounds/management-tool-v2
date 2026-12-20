"use client";

import { useEffect, useMemo, useState } from "react";
import { Clock } from "lucide-react";
import { useTranslations } from "next-intl";
import { apiFetch } from "@/lib/apiClient";
import { formatTimeInState } from "@/lib/ticketActivityStream";

type Move = { transitionedAt: string; toListTitle?: string | null };

/** How long the ticket has been in its current list, next to the status; nothing for a ticket that never moved. */
export function TaskStateAge({ taskId, listId }: { taskId: string; listId: string }) {
  const t = useTranslations("task");
  const [since, setSince] = useState<{ key: string; ms: number | null } | null>(null);
  const key = `${taskId}:${listId}`;

  useEffect(() => {
    let cancelled = false;
    apiFetch(`/api/tasks/${taskId}/state-history?limit=100`)
      .then(async (response) => (response.ok ? ((await response.json()) as { transitions?: Move[] }) : null))
      .then((body) => {
        if (cancelled) return;
        const times = (body?.transitions ?? []).map((move) => Date.parse(move.transitionedAt)).filter(Number.isFinite);
        setSince({ key, ms: times.length ? Date.now() - Math.max(...times) : null });
      })
      .catch(() => {
        if (!cancelled) setSince({ key, ms: null });
      });
    return () => {
      cancelled = true;
    };
  }, [taskId, listId, key]);

  const labels = useMemo(
    () => ({ day: t("durationDay"), hour: t("durationHour"), minute: t("durationMinute"), underMinute: t("durationUnderMinute") }),
    [t],
  );
  // An answer for another list (the ticket just moved) is stale: show nothing until the new one arrives.
  if (!since || since.key !== key || since.ms == null) return null;
  const duration = formatTimeInState(since.ms, labels);
  return (
    <span
      className="inline-flex items-center gap-1 text-xs text-muted-foreground"
      title={t("stateAgeTitle")}
      data-testid="task-state-age"
    >
      <Clock size={12} aria-hidden />
      {duration}
    </span>
  );
}
