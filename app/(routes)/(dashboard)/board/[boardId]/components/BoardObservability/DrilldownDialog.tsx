"use client";

import { useEffect, useState, type RefObject } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  completedTickets,
  dwellTickets,
  type DrillScope,
  type DrillTicket,
} from "@/lib/metrics/observabilityDashboard";
import { readDrillHistory } from "@/lib/metrics/observabilityRequests";
import type { StateTransitionHistoryEntry } from "@/lib/metrics/storyPoints";
import { Empty, LoadFailure, TableSkeleton, TicketLink, useObservabilityFormat } from "./ObservabilityParts";
import { loadErrorOf, type LoadError } from "./useObservabilityData";

export type Drilldown =
  | { kind: "completed"; title: string; userId?: string | null; period?: { start: string; end: string }; measure?: "lead" | "cycle" }
  | { kind: "dwell"; title: string; listId: string }
  | { kind: "static"; title: string; tickets: DrillTicket[] };

export type DrillCache = {
  signal: AbortSignal;
  loads: Map<string, Promise<{ rows: StateTransitionHistoryEntry[]; truncated: boolean }>>;
};

type Result = { key: string; tickets: DrillTicket[]; truncated: boolean; error: LoadError | null };

export function DrilldownDialog({
  boardId,
  drilldown,
  scope,
  cache,
  onClose,
  onOpenTicket,
}: {
  boardId: string;
  drilldown: Drilldown | null;
  scope: DrillScope;
  cache: RefObject<DrillCache | null>;
  onClose: () => void;
  onOpenTicket: (taskId: string) => void;
}) {
  const f = useObservabilityFormat();
  const { t } = f;
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const key = drilldown && drilldown.kind !== "static" ? `${attempt}:${JSON.stringify(drilldown)}` : null;

  useEffect(() => {
    if (!drilldown || drilldown.kind === "static" || key === null) return;
    let cancelled = false;
    const filters: Record<string, string | undefined> =
      drilldown.kind === "dwell"
        ? { startDate: scope.window.startDate, endDate: scope.window.endDate, listId: drilldown.listId, kind: "moved" }
        : { endDate: scope.window.endDate };
    const store = cache.current;
    if (!store) return;
    const cacheKey = JSON.stringify(filters);
    let load = store.loads.get(cacheKey);
    if (!load) {
      load = readDrillHistory(boardId, filters, store.signal);
      store.loads.set(cacheKey, load);
      load.catch(() => store.loads.delete(cacheKey));
    }
    load
      .then(({ rows, truncated }) => {
        if (cancelled) return;
        const tickets =
          drilldown.kind === "dwell"
            ? dwellTickets(rows, drilldown.listId, scope)
            : completedTickets(rows, drilldown.userId === undefined ? scope : { ...scope, userId: drilldown.userId }, {
                measure: drilldown.measure,
                period: drilldown.period,
              });
        setResult({ key, tickets, truncated, error: null });
      })
      .catch((error: unknown) => {
        if (!cancelled) setResult({ key, tickets: [], truncated: false, error: loadErrorOf(error) });
      });
    return () => {
      cancelled = true;
    };
  }, [boardId, cache, drilldown, key, scope]);

  const current = drilldown?.kind === "static" ? { tickets: drilldown.tickets, truncated: false, error: null } : result?.key === key ? result : null;

  return (
    <Dialog open={drilldown !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="gap-4 sm:max-w-lg" data-testid="observability-drilldown">
        <DialogHeader>
          <DialogTitle className="pr-8">{drilldown?.title}</DialogTitle>
          <DialogDescription>{current && !current.error ? t("drilldownCount", { count: current.tickets.length }) : t("loading")}</DialogDescription>
        </DialogHeader>
        {!current ? (
          <TableSkeleton />
        ) : current.error ? (
          <LoadFailure error={current.error} onRetry={() => setAttempt((n) => n + 1)} />
        ) : current.tickets.length === 0 ? (
          <Empty>{t("drilldownEmpty")}</Empty>
        ) : (
          <ul className="max-h-[60vh] divide-y divide-border/50 overflow-y-auto">
            {current.tickets.map((ticket, i) => (
              <li key={`${ticket.taskId}-${ticket.at}-${i}`} className="flex items-start justify-between gap-3 py-2 text-xs">
                <div className="min-w-0">
                  <TicketLink taskId={ticket.taskId} ticketKey={ticket.ticketKey} title={ticket.title} onOpen={onOpenTicket} />
                  <p className="mt-0.5 text-muted-foreground">{f.stamp(ticket.at)} UTC</p>
                </div>
                <div className="shrink-0 text-right tabular-nums">
                  {ticket.durationMs != null && <p className="font-medium">{f.duration(ticket.durationMs)}</p>}
                  {ticket.points != null && <p className="text-muted-foreground">{f.number(ticket.points)} {t("ptsUnit")}</p>}
                </div>
              </li>
            ))}
          </ul>
        )}
        {current?.truncated && <p className="text-xs text-muted-foreground">{t("drilldownTruncated")}</p>}
      </DialogContent>
    </Dialog>
  );
}
