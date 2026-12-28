"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Activity, AlertTriangle, Clock, Columns3, Hourglass, Info, LineChart, TrendingDown, TrendingUp, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ChoiceSelect } from "@/components/ui/choice-select";
import { InfoBubble } from "@/components/Shared/InfoBubble/InfoBubble";
import { compareToPrevious, type Comparison, type DrillScope, type KnownTicket } from "@/lib/metrics/observabilityDashboard";
import { requestJson } from "@/lib/metrics/observabilityRequests";
import type { BoardMetricsSummary, DurationSummary, ListStageEntry } from "@/lib/metrics/storyPoints";
import { inferListStage, LIST_STAGES, type ListStage } from "@/lib/statusTheme";
import { cn } from "@/lib/utils";
import { DrilldownDialog, type DrillCache, type Drilldown } from "./DrilldownDialog";
import { BurndownChart, VelocityChart } from "./ObservabilityCharts";
import { ComparisonBadge, Empty, LoadFailure, PANEL, PanelTitle, SELECT, useObservabilityFormat } from "./ObservabilityParts";
import { loadErrorOf, type LoadError } from "./useObservabilityData";

function KpiCard({
  title,
  info,
  icon,
  comparison,
  onOpen,
  children,
  testId,
}: {
  title: string;
  info: string;
  icon: ReactNode;
  comparison?: Comparison | null;
  onOpen?: () => void;
  children: ReactNode;
  testId: string;
}) {
  const { t } = useObservabilityFormat();
  return (
    <div className={cn(PANEL, "flex flex-col gap-2", onOpen && "transition-colors hover:border-primary/40")} data-testid={testId}>
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="flex items-center gap-1">
          {title}
          <InfoBubble text={info} label={t("aboutMetric", { metric: title })} align="start" />
        </span>
        {icon}
      </div>
      {onOpen ? (
        <button
          type="button"
          onClick={onOpen}
          className="flex flex-1 cursor-pointer flex-col items-start gap-1 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {children}
          <span className="sr-only">{t("viewTicketsFor", { metric: title })}</span>
        </button>
      ) : (
        <div className="flex flex-1 flex-col gap-1">{children}</div>
      )}
      {comparison !== undefined && <ComparisonBadge comparison={comparison} />}
    </div>
  );
}

function DurationValue({ summary }: { summary: DurationSummary }) {
  const f = useObservabilityFormat();
  const { t } = f;
  return (
    <>
      <span className="flex flex-wrap items-baseline gap-x-2">
        <span className="text-2xl font-bold tabular-nums">{f.duration(summary.medianMs)}</span>
        <span className="text-xs text-muted-foreground">{t("medianLabel")}</span>
      </span>
      <span className="text-xs text-muted-foreground tabular-nums">
        {t("kpiP85", { value: f.duration(summary.p85Ms) })} · {t("kpiAverage", { value: f.duration(summary.averageMs) })}
      </span>
      <span className="text-xs text-muted-foreground">{t("sampleSize", { count: summary.sampleSize })}</span>
    </>
  );
}

function StageEditor({ stages, onChanged }: { stages: ListStageEntry[]; onChanged: (listId: string, stage: ListStage | null) => void }) {
  const { t } = useObservabilityFormat();
  const [saving, setSaving] = useState<string | null>(null);
  const [failure, setFailure] = useState<{ error: LoadError; listId: string; stage: ListStage | null } | null>(null);

  const save = async (listId: string, stage: ListStage | null) => {
    setSaving(listId);
    setFailure(null);
    try {
      await requestJson(`/api/lists/${listId}/stage`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage }),
      });
      onChanged(listId, stage);
    } catch (error) {
      setFailure({ error: loadErrorOf(error), listId, stage });
    } finally {
      setSaving(null);
    }
  };

  return (
    <section className={PANEL} data-testid="list-stages">
      <PanelTitle icon={<Columns3 size={16} className="text-primary" aria-hidden />} title={t("stagesTitle")} info={t("infoStages")} />
      {failure && (
        <div className="mb-3">
          <LoadFailure error={failure.error} message={t("stageSaveError")} onRetry={() => void save(failure.listId, failure.stage)} />
        </div>
      )}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {stages.map((list) => (
          <div key={list.listId} className="flex items-center justify-between gap-2 rounded-lg border border-border/40 bg-background/40 px-3 py-2 text-xs">
            <span className="truncate font-medium">{list.listTitle}</span>
            <ChoiceSelect
              aria-label={t("stageFor", { column: list.listTitle })}
              value={list.stage ?? "auto"}
              disabled={saving !== null}
              onChange={(e) => void save(list.listId, e.target.value === "auto" ? null : (e.target.value as ListStage))}
              className={cn(SELECT, "shrink-0")}
            >
              <option value="auto">{t("stageAuto", { stage: t(`stage_${inferListStage(list.listTitle)}`) })}</option>
              {LIST_STAGES.map((stage) => (
                <option key={stage} value={stage}>{t(`stage_${stage}`)}</option>
              ))}
            </ChoiceSelect>
          </div>
        ))}
      </div>
    </section>
  );
}

export function DeliverySection({
  boardId,
  metrics,
  scope,
  tickets,
  canManage,
  onOpenTicket,
  onStageChanged,
}: {
  boardId: string;
  metrics: BoardMetricsSummary;
  scope: DrillScope;
  tickets: ReadonlyMap<string, KnownTicket>;
  canManage: boolean;
  onOpenTicket: (taskId: string) => void;
  onStageChanged: (listId: string, stage: ListStage | null) => void;
}) {
  const f = useObservabilityFormat();
  const { t } = f;
  const [drilldown, setDrilldown] = useState<Drilldown | null>(null);
  const cache = useRef<DrillCache | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    cache.current = { signal: controller.signal, loads: new Map() };
    return () => controller.abort();
  }, [metrics]);
  const { totals, previousPeriod: previous, cycleAndLeadTime: flow, velocity } = metrics;

  const users = useMemo(
    () => [...metrics.achievedByUser].sort((a, b) => b.achievedPoints - a.achievedPoints || b.completedTasks - a.completedTasks),
    [metrics.achievedByUser],
  );
  const maxUser = Math.max(1, ...users.map((u) => u.achievedPoints));
  const maxDwell = Math.max(1, ...flow.dwellByList.map((d) => d.medianDwellMs));
  const bottleneck = flow.dwellByList.find((d) => d.listId === flow.bottleneckListId) ?? null;
  const wip = flow.workInProgress.lists.filter((l) => l.taskCount > 0);
  const userName = (u: (typeof users)[number]) => (u.userId ? u.userName || u.userEmail || u.userId : t("unassignedUser"));

  const openPeriod = (periodKey: string) => {
    const bucket = velocity.buckets.find((b) => b.periodKey === periodKey);
    if (!bucket) return;
    const period = velocity.interval === "month" ? f.month(bucket.periodStart) : f.day(bucket.periodStart);
    setDrilldown({ kind: "completed", title: t("drillPeriod", { period }), period: { start: bucket.periodStart, end: bucket.periodEnd } });
  };
  const openDwell = (listId: string, listTitle: string) => setDrilldown({ kind: "dwell", listId, title: t("drillDwell", { column: listTitle }) });

  return (
    <div className="flex flex-col gap-4" data-testid="delivery-section">
      {metrics.coverage.mayBeIncomplete && (
        <p className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs text-muted-foreground">
          <Info size={14} className="mt-px shrink-0 text-amber-500" aria-hidden />
          {metrics.coverage.legacyThrough ? t("coverageIncompleteUntil", { date: f.day(metrics.coverage.legacyThrough) }) : t("coverageIncomplete")}
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          testId="kpi-points"
          title={t("kpiAchievedPoints")}
          info={t("infoAchievedPoints")}
          icon={<TrendingUp size={15} className="text-emerald-500" aria-hidden />}
          comparison={compareToPrevious(totals.achievedPoints, previous?.totals.achievedPoints, true)}
          onOpen={() => setDrilldown({ kind: "completed", title: t("drillCompleted") })}
        >
          <span className="flex items-baseline gap-2">
            <span className="text-2xl font-bold tabular-nums">{f.number(totals.achievedPoints)}</span>
            <span className="text-xs text-muted-foreground">/ {f.number(totals.plannedPoints)} {t("ptsUnit")}</span>
          </span>
          <span className="text-xs text-muted-foreground">{t("kpiCompletionRate", { rate: totals.completionRate })}</span>
          <span className="text-xs text-muted-foreground">{t("kpiCompletedTasks", { done: totals.completedTasks, total: totals.totalTasks })}</span>
        </KpiCard>

        <KpiCard
          testId="kpi-lead"
          title={t("kpiLeadTime")}
          info={t("infoLeadTime")}
          icon={<Clock size={15} className="text-blue-500" aria-hidden />}
          comparison={compareToPrevious(flow.leadTime.medianMs, previous?.leadTime.medianMs, false)}
          onOpen={() => setDrilldown({ kind: "completed", measure: "lead", title: t("kpiLeadTime") })}
        >
          <DurationValue summary={flow.leadTime} />
        </KpiCard>

        <KpiCard
          testId="kpi-cycle"
          title={t("kpiCycleTime")}
          info={t("infoCycleTime")}
          icon={<Activity size={15} className="text-purple-500" aria-hidden />}
          comparison={compareToPrevious(flow.cycleTime.medianMs, previous?.cycleTime.medianMs, false)}
          onOpen={() => setDrilldown({ kind: "completed", measure: "cycle", title: t("kpiCycleTime") })}
        >
          <DurationValue summary={flow.cycleTime} />
        </KpiCard>

        <KpiCard
          testId="kpi-bottleneck"
          title={t("kpiBottleneck")}
          info={t("infoBottleneck", { count: flow.bottleneckMinSampleSize })}
          icon={<AlertTriangle size={15} className="text-amber-500" aria-hidden />}
          onOpen={bottleneck ? () => openDwell(bottleneck.listId, bottleneck.listTitle) : undefined}
        >
          <span className="max-w-full truncate text-lg font-semibold">{flow.bottleneckListTitle || t("noBottleneck")}</span>
          {bottleneck ? (
            <>
              <span className="text-xs text-muted-foreground tabular-nums">{t("kpiMedian", { value: f.duration(bottleneck.medianDwellMs) })}</span>
              <span className="text-xs text-muted-foreground">{t("sampleSize", { count: bottleneck.transitionCount })}</span>
            </>
          ) : (
            <span className="text-xs text-muted-foreground">{t("bottleneckNeeds", { count: flow.bottleneckMinSampleSize })}</span>
          )}
        </KpiCard>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className={PANEL}>
          <PanelTitle icon={<TrendingUp size={16} className="text-primary" aria-hidden />} title={t("velocityTrendTitle")} info={t("infoVelocity")} />
          <VelocityChart velocity={velocity} onSelect={(b) => openPeriod(b.periodKey)} />
        </section>
        <section className={PANEL}>
          <PanelTitle icon={<TrendingDown size={16} className="text-emerald-500" aria-hidden />} title={t("burndownTitle")} info={t("infoBurndown")} />
          <BurndownChart burndown={metrics.burndown} onSelect={openPeriod} />
        </section>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className={PANEL}>
          <PanelTitle icon={<Users size={16} className="text-primary" aria-hidden />} title={t("achievedByUserTitle")} info={t("infoByUser")} />
          {users.length === 0 ? (
            <Empty>{t("emptyVelocity")}</Empty>
          ) : (
            <ol className="flex flex-col gap-1">
              {users.map((entry, i) => {
                const name = userName(entry);
                return (
                  <li key={entry.userId ?? "__unassigned__"}>
                    <button
                      type="button"
                      data-testid="user-contribution"
                      onClick={() => setDrilldown({ kind: "completed", userId: entry.userId, title: t("drillUser", { user: name }) })}
                      className="flex w-full cursor-pointer flex-col gap-1.5 rounded-lg px-2 py-2 text-left text-xs outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span className="flex w-full items-center justify-between gap-2">
                        <span className="truncate font-medium">
                          <span className="mr-2 text-muted-foreground tabular-nums">{i + 1}</span>
                          {name}
                        </span>
                        <span className="shrink-0 tabular-nums">
                          <span className="font-semibold">{f.number(entry.achievedPoints)} {t("ptsUnit")}</span>
                          <span className="text-muted-foreground"> · {t("ticketCount", { count: entry.completedTasks })}</span>
                        </span>
                      </span>
                      <span className="h-2 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
                        <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.max(2, (entry.achievedPoints / maxUser) * 100)}%` }} />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        <section className={PANEL}>
          <PanelTitle icon={<LineChart size={16} className="text-blue-500" aria-hidden />} title={t("dwellTimeTitle")} info={t("infoDwell")} />
          {flow.dwellByList.length === 0 ? (
            <Empty>{t("emptyDwell")}</Empty>
          ) : (
            <ul className="flex flex-col gap-1">
              {flow.dwellByList.map((stat) => (
                <li key={stat.listId}>
                  <button
                    type="button"
                    data-testid="dwell-row"
                    onClick={() => openDwell(stat.listId, stat.listTitle)}
                    className="flex w-full cursor-pointer flex-col gap-1.5 rounded-lg px-2 py-2 text-left text-xs outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="flex w-full flex-wrap items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span className="truncate font-medium">{stat.listTitle}</span>
                        <Badge variant={stat.isBottleneck ? "destructive" : "outline"}>{stat.isBottleneck ? t("bottleneckBadge") : t(`stage_${stat.stage}`)}</Badge>
                      </span>
                      <span className="tabular-nums">
                        <span className="font-semibold">{f.duration(stat.medianDwellMs)}</span>
                        <span className="text-muted-foreground"> · {t("kpiP85", { value: f.duration(stat.p85DwellMs) })} · {t("sampleSize", { count: stat.transitionCount })}</span>
                      </span>
                    </span>
                    <span className="h-2 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
                      <span
                        className={cn("block h-full rounded-full", stat.isBottleneck ? "bg-amber-500" : "bg-blue-500")}
                        style={{ width: `${Math.max(2, (stat.medianDwellMs / maxDwell) * 100)}%` }}
                      />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className={PANEL}>
        <PanelTitle
          icon={<Hourglass size={16} className="text-amber-500" aria-hidden />}
          title={t("wipTitle")}
          info={t("infoWip")}
          aside={<span className="text-xs text-muted-foreground">{t("wipAsOf", { time: f.stamp(flow.workInProgress.asOf) })}</span>}
        />
        {wip.length === 0 ? (
          <Empty>{t("emptyWip")}</Empty>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {wip.map((list) => (
              <button
                key={list.listId}
                type="button"
                data-testid="wip-column"
                onClick={() =>
                  setDrilldown({
                    kind: "static",
                    title: t("drillWip", { column: list.listTitle }),
                    tickets: [...list.tasks]
                      .sort((a, b) => b.ageMs - a.ageMs)
                      .map((task) => ({
                        taskId: task.taskId,
                        title: task.taskTitle,
                        ticketKey: tickets.get(task.taskId)?.ticketKey ?? null,
                        at: task.enteredAt,
                        durationMs: task.ageMs,
                      })),
                  })
                }
                className="flex cursor-pointer flex-col gap-1 rounded-lg border border-border/40 bg-background/40 p-3 text-left text-xs outline-none hover:border-primary/40 focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="flex w-full items-center justify-between gap-2">
                  <span className="truncate font-medium">{list.listTitle}</span>
                  <Badge variant="outline">{t(`stage_${list.stage}`)}</Badge>
                </span>
                <span className="text-base font-semibold tabular-nums">{t("ticketCount", { count: list.taskCount })}</span>
                <span className="text-muted-foreground tabular-nums">
                  {t("kpiMedian", { value: f.duration(list.medianAgeMs) })} · {t("wipOldest", { value: f.duration(list.maxAgeMs) })}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      {canManage && metrics.listStages.length > 0 && <StageEditor stages={metrics.listStages} onChanged={onStageChanged} />}

      <DrilldownDialog
        boardId={boardId}
        drilldown={drilldown}
        scope={scope}
        cache={cache}
        onClose={() => setDrilldown(null)}
        onOpenTicket={(id) => {
          setDrilldown(null);
          onOpenTicket(id);
        }}
      />
    </div>
  );
}
