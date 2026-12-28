"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { drilldownFilters, queryString, type Drilldown, type DrillScope } from "@/lib/metrics/observabilityDashboard";
import type { MetricsDrilldownPage } from "@/lib/metrics/storyPoints";
import { Empty, LoadFailure, TableSkeleton, TicketLink, useObservabilityFormat } from "./ObservabilityParts";
import { useHistory } from "./useObservabilityData";

// A dwell drill-down can list one ticket more than once, so each row gets its own key.
const rowsOf = (page: MetricsDrilldownPage) =>
  (page.tickets ?? []).map((ticket, i) => ({ ...ticket, id: `${page.nextCursor ?? "end"}:${i}` }));

function DrilldownContent({ base, title, onOpenTicket }: { base: string; title: string; onOpenTicket: (taskId: string) => void }) {
  const f = useObservabilityFormat();
  const { t } = f;
  const page = useHistory(base, rowsOf);

  return (
    <>
      <DialogHeader>
        <DialogTitle className="pr-8">{title}</DialogTitle>
        <DialogDescription>
          {page.loading ? t("loading") : page.error ? t("loadError") : t("drilldownCount", { count: page.total ?? page.rows.length })}
        </DialogDescription>
      </DialogHeader>
      {page.loading ? (
        <TableSkeleton />
      ) : page.error ? (
        <LoadFailure error={page.error} onRetry={page.retry} filtered />
      ) : page.rows.length === 0 ? (
        <Empty>{t("drilldownEmpty")}</Empty>
      ) : (
        <div className="max-h-[60vh] overflow-y-auto">
          <ul className="divide-y divide-border/50">
            {page.rows.map((ticket) => (
              <li key={ticket.id} className="flex items-start justify-between gap-3 py-2 text-xs">
                <div className="min-w-0">
                  {ticket.title === null ? (
                    <p className="font-medium text-muted-foreground">
                      {ticket.ticketKey && <span className="mr-1.5 font-mono">{ticket.ticketKey}</span>}
                      {t("deletedTicket")}
                    </p>
                  ) : (
                    <TicketLink taskId={ticket.taskId} ticketKey={ticket.ticketKey} title={ticket.title} onOpen={onOpenTicket} />
                  )}
                  <p className="mt-0.5 text-muted-foreground">{f.stamp(ticket.at)} UTC</p>
                </div>
                <div className="shrink-0 text-right tabular-nums">
                  {ticket.durationMs != null && <p className="font-medium">{f.duration(ticket.durationMs)}</p>}
                  {ticket.points != null && <p className="text-muted-foreground">{f.number(ticket.points)} {t("ptsUnit")}</p>}
                </div>
              </li>
            ))}
          </ul>
          {page.hasMore && (
            <div className="flex flex-col items-center gap-2 pt-2 text-xs text-muted-foreground">
              <span>{t("showingCount", { shown: page.rows.length, total: String(page.total ?? page.rows.length) })}</span>
              {typeof page.more === "object" ? (
                <LoadFailure error={page.more} onRetry={page.loadMore} filtered />
              ) : (
                <Button variant="outline" size="sm" className="text-xs" disabled={page.more === "loading"} onClick={page.loadMore} data-testid="drilldown-load-more">
                  {page.more === "loading" ? t("loadingMore") : t("loadMore")}
                </Button>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}

export function DrilldownDialog({
  boardId,
  drilldown,
  scope,
  onClose,
  onOpenTicket,
}: {
  boardId: string;
  drilldown: Drilldown | null;
  scope: DrillScope;
  onClose: () => void;
  onOpenTicket: (taskId: string) => void;
}) {
  const base = drilldown ? `/api/boards/${boardId}/metrics/tickets?${queryString(drilldownFilters(drilldown, scope))}` : null;
  return (
    <Dialog open={drilldown !== null} onOpenChange={(open) => !open && onClose()}>
      {drilldown && base && (
        <DialogContent className="gap-4 sm:max-w-lg" data-testid="observability-drilldown">
          <DrilldownContent key={base} base={base} title={drilldown.title} onOpenTicket={onOpenTicket} />
        </DialogContent>
      )}
    </Dialog>
  );
}
