"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { BarChart3, Download, FileJson, FileSpreadsheet, RefreshCw, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ChoiceSelect } from "@/components/ui/choice-select";
import { DateField } from "@/components/ui/date-field";
import { InfoBubble } from "@/components/Shared/InfoBubble/InfoBubble";
import { boardTaskHref } from "@/lib/boardTaskUrl";
import type { AppTranslator } from "@/lib/i18nFormat";
import {
  downloadFile,
  exportBody,
  manifestFilename,
  manifestFilters,
  requestObservabilityExport,
  type ObservabilityExport,
} from "@/lib/metrics/exportObservability";
import {
  ALLOCATIONS,
  auditFilters,
  customDaysFor,
  DATE_PRESETS,
  dateWindowOf,
  INTERVALS,
  metricsFilters,
  queryString,
  readObservabilityFilters,
  transitionFilters,
  writeObservabilityFilters,
  type DrillScope,
  type KnownTicket,
  type ObservabilityFilters,
  type ObservabilitySection,
} from "@/lib/metrics/observabilityDashboard";
import type { AllocationPolicy, BoardMetricsSummary, GroupByInterval, TransitionHistoryPage } from "@/lib/metrics/storyPoints";
import type { AuditHistoryPage } from "@/lib/securityAudit";
import type { ListStage } from "@/lib/statusTheme";
import { formatTicketKey } from "@/lib/ticketLinks";
import { cn } from "@/lib/utils";
import { useBoardStore } from "../../store/useBoardStore";
import type { ListWithTasks } from "../TaskCard/TaskCard.types";
import { AuditSection } from "./AuditSection";
import { DeliverySection } from "./DeliverySection";
import { DeliverySkeleton, LoadFailure, PANEL, Segmented, SELECT, useObservabilityFormat } from "./ObservabilityParts";
import { loadErrorOf, useHistory, useResource, type LoadError } from "./useObservabilityData";

export interface BoardObservabilityProps {
  boardId: string;
  boardUsers: { id: string; name: string | null; email: string }[];
  canManage?: boolean;
  boardKey?: string | null;
  lists?: ListWithTasks[];
  epics?: { id: string; title: string }[];
  /** Rendered on its own page, where opening a ticket goes to the board. */
  standalone?: boolean;
}

const transitionsOf = (page: TransitionHistoryPage) => page.transitions;
const auditLogsOf = (page: AuditHistoryPage) => page.auditLogs;
const NO_LISTS: ListWithTasks[] = [];

function historyBase(path: string, filters: Record<string, string | boolean | undefined>) {
  return `${path}?${queryString(filters)}`;
}

export function BoardObservability({
  boardId,
  boardUsers,
  canManage = false,
  boardKey,
  lists = NO_LISTS,
  epics: givenEpics,
  standalone = false,
}: BoardObservabilityProps) {
  const f = useObservabilityFormat();
  const { t } = f;
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [filters, setFilters] = useState<ObservabilityFilters>(() =>
    readObservabilityFilters(new URLSearchParams(searchParams.toString()), canManage),
  );
  const [clock, setClock] = useState(() => ({ now: new Date(), revision: 0 }));
  const [exporting, setExporting] = useState<"csv" | "bundle" | null>(null);
  const [exported, setExported] = useState<ObservabilityExport | null>(null);
  const [exportError, setExportError] = useState<{ kind: "csv" | "bundle"; error: LoadError } | null>(null);

  const update = useCallback((patch: Partial<ObservabilityFilters>) => setFilters((prev) => ({ ...prev, ...patch })), []);

  useEffect(() => {
    const current = new URLSearchParams(window.location.search);
    const next = writeObservabilityFilters(current, filters).toString();
    if (next !== current.toString()) window.history.replaceState(null, "", `${window.location.pathname}?${next}${window.location.hash}`);
  }, [filters]);

  const loadedEpics = useResource<{ epics?: { id: string; title: string }[] }>(givenEpics ? null : `/api/boards/${boardId}/epics`);
  const epics = givenEpics ?? loadedEpics.data?.epics ?? [];

  const { range, from, to } = filters;
  const dateWindow = useMemo(() => dateWindowOf({ range, from, to }, clock.now), [range, from, to, clock.now]);
  const section = filters.section;
  const tab = canManage ? filters.tab : "transitions";

  const metricsPath = `/api/boards/${boardId}/metrics?${queryString(metricsFilters(filters, dateWindow))}`;
  const [metricsSeen, setMetricsSeen] = useState(section === "delivery");
  if (section === "delivery" && !metricsSeen) setMetricsSeen(true);
  const metrics = useResource<BoardMetricsSummary>(metricsSeen ? metricsPath : null, clock.revision);

  const transitions = useHistory(
    section === "audit" && tab === "transitions" ? historyBase(`/api/boards/${boardId}/state-history`, transitionFilters(filters, dateWindow)) : null,
    transitionsOf,
    clock.revision,
  );
  const audit = useHistory(
    canManage && section === "audit" && tab === "security" ? historyBase(`/api/boards/${boardId}/audit-logs`, auditFilters(filters, dateWindow)) : null,
    auditLogsOf,
    clock.revision,
  );

  const tickets = useMemo(() => {
    const map = new Map<string, KnownTicket>();
    for (const list of lists) {
      for (const task of list.tasks) {
        map.set(task.id, {
          id: task.id,
          title: task.title,
          ticketKey: boardKey && task.number ? formatTicketKey(boardKey, task.number) : null,
        });
      }
    }
    return map;
  }, [lists, boardKey]);

  const columns = useMemo(
    () => (lists.length > 0 ? lists.map((l) => ({ id: l.id, title: l.title })) : (metrics.data?.listStages ?? []).map((l) => ({ id: l.listId, title: l.listTitle }))),
    [lists, metrics.data],
  );

  const summary = metrics.data;
  const shownPath = metrics.dataPath;
  const scope = useMemo<DrillScope>(() => {
    const shown = new URLSearchParams(shownPath?.split("?")[1] ?? "");
    return {
      window: {
        startDate: summary?.dateRange.startDate ?? undefined,
        endDate: summary?.dateRange.endDate ?? undefined,
      },
      allocation: shown.get("allocationPolicy") === "split" ? "split" : "primary",
      userId: shown.get("userId") || undefined,
      epicId: summary?.epicId ?? undefined,
    };
  }, [summary, shownPath]);

  const openTicket = useCallback(
    (taskId: string) => {
      if (standalone) {
        router.push(boardTaskHref(`/board/${boardId}`, new URLSearchParams(), taskId));
        return;
      }
      if (!tickets.has(taskId)) {
        toast.info(t("ticketUnavailable"));
        return;
      }
      router.replace(boardTaskHref(pathname, new URLSearchParams(window.location.search), taskId), { scroll: false });
    },
    [boardId, pathname, router, standalone, t, tickets],
  );

  const refresh = () => setClock((prev) => ({ now: new Date(), revision: prev.revision + 1 }));
  const onStageChanged = (listId: string, stage: ListStage | null) => {
    useBoardStore.getState().setListStage(listId, stage);
    metrics.retry();
  };

  const runExport = async (kind: "csv" | "bundle") => {
    setExporting(kind);
    setExportError(null);
    try {
      const result = await requestObservabilityExport(boardId, exportBody(kind, filters, dateWindow, canManage));
      downloadFile(result.filename, result.content, result.contentType);
      setExported(result);
      if (canManage) audit.retry();
    } catch (error) {
      setExportError({ kind, error: loadErrorOf(error) });
    } finally {
      setExporting(null);
    }
  };

  const manifestFilter = (key: string, value: string | boolean): string => {
    const text = String(value);
    const user = () => {
      const found = boardUsers.find((u) => u.id === text);
      return found ? found.name || found.email : text;
    };
    const named = (label: string, shown: string) => `${label}: ${shown}`;
    const dynamic = t as unknown as AppTranslator & { has: (key: string) => boolean };
    const lookup = (name: string) => (dynamic.has(name) ? dynamic(name) : text);
    switch (key) {
      case "startDate": return named(t("rangeFrom"), `${f.stamp(text)} UTC`);
      case "endDate": return named(t("rangeTo"), `${f.stamp(text)} UTC`);
      case "userId": return named(t("userFilterLabel"), user());
      case "unassigned": return named(t("userFilterLabel"), t("unassignedUser"));
      case "actorId": return named(t("colActor"), user());
      case "epicId": return named(t("epicFilterLabel"), epics.find((e) => e.id === text)?.title ?? text);
      case "listId": return named(t("filterColumn"), columns.find((c) => c.id === text)?.title ?? text);
      case "taskId": return named(t("colTicket"), tickets.get(text)?.title ?? text);
      case "search": return named(t("searchLabel"), text);
      case "source": return named(t("colSource"), lookup(`source_${text}`));
      case "kind": return named(t("filterKind"), lookup(`kind_${text}`));
      case "action": return named(t("colAction"), lookup(`actions.${text}`));
      case "entityType": return named(t("colEntity"), lookup(`entities.${text}`));
      case "category": return named(t("filterCategory"), lookup(`category_${text}`));
      case "severity": return named(t("colSeverity"), lookup(`severity_${text}`));
      case "includeRoutine": return value === true ? t("manifestRoutineIncluded") : t("manifestRoutineExcluded");
      case "groupBy": return named(t("groupByLabel"), lookup(`interval_${text}`));
      case "allocationPolicy": return named(t("allocationLabel"), lookup(`allocation_${text}`));
      default: return named(key, text);
    }
  };

  const active = section === "delivery" ? metrics : tab === "security" ? audit : transitions;
  const sections: { value: ObservabilitySection; label: string; testId: string }[] = [
    { value: "delivery", label: t("sectionDelivery"), testId: "section-delivery" },
    { value: "audit", label: t("sectionAudit"), testId: "section-audit" },
  ];

  const setCustomDay = (key: "from" | "to", value: string) => {
    if (!value) return;
    const next = { from: filters.from, to: filters.to, [key]: value };
    if (next.from > next.to) next[key === "from" ? "to" : "from"] = value;
    update(next);
  };

  return (
    <div className="flex flex-col gap-4 pb-8" data-testid="board-observability-dashboard">
      <div className={cn(PANEL, "flex flex-col gap-3 backdrop-blur-sm")}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <BarChart3 size={18} aria-hidden />
            </div>
            <div className="flex items-center gap-1.5">
              <h2 className="text-sm font-semibold">{t("title")}</h2>
              <InfoBubble text={t("subtitle")} align="start" />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {active.loadedAt !== null && (
              <span className="text-xs text-muted-foreground" data-testid="last-updated">
                {t("lastUpdated", { time: new Date(active.loadedAt).toLocaleTimeString(f.locale, { hour: "2-digit", minute: "2-digit" }) })}
              </span>
            )}
            <Button variant="outline" size="sm" onClick={refresh} disabled={active.loading} className="text-xs" data-testid="observability-refresh">
              <RefreshCw className={cn(active.loading && "animate-spin")} aria-hidden />
              {t("refresh")}
            </Button>
            <Button variant="outline" size="sm" onClick={() => void runExport("csv")} disabled={exporting !== null} className="text-xs">
              <FileSpreadsheet aria-hidden />
              {exporting === "csv" ? t("exporting") : t("exportCsv")}
            </Button>
            <Button variant="outline" size="sm" onClick={() => void runExport("bundle")} disabled={exporting !== null} className="text-xs">
              <FileJson aria-hidden />
              {exporting === "bundle" ? t("exporting") : t("exportJson")}
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Segmented label={t("sectionLabel")} value={section} options={sections} onChange={(next) => update({ section: next })} />
          <Segmented
            label={t("rangeLabel")}
            value={filters.range}
            options={DATE_PRESETS.map((preset) => ({ value: preset, label: t(`preset_${preset}`) }))}
            onChange={(range) =>
              update(range === "custom" ? { range, ...(filters.from && filters.to ? {} : customDaysFor(dateWindow, clock.now)) } : { range })
            }
          />
          {filters.range === "custom" && (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <DateField aria-label={t("rangeFrom")} value={filters.from} onChange={(e) => setCustomDay("from", e.target.value)} className="h-8 w-auto text-xs" />
              <span aria-hidden>–</span>
              <DateField aria-label={t("rangeTo")} value={filters.to} onChange={(e) => setCustomDay("to", e.target.value)} className="h-8 w-auto text-xs" />
            </div>
          )}
          {(epics.length > 0 || filters.epicId) && (
            <ChoiceSelect aria-label={t("epicFilterLabel")} value={filters.epicId || "all"} onChange={(e) => update({ epicId: e.target.value === "all" ? "" : e.target.value })} className={cn(SELECT, "max-w-48")}>
              <option value="all">{t("allEpics")}</option>
              {filters.epicId && !epics.some((epic) => epic.id === filters.epicId) && <option value={filters.epicId}>{filters.epicId}</option>}
              {epics.map((epic) => <option key={epic.id} value={epic.id}>{epic.title}</option>)}
            </ChoiceSelect>
          )}
          {section === "delivery" && (
            <>
              <ChoiceSelect aria-label={t("groupByLabel")} value={filters.groupBy} onChange={(e) => update({ groupBy: e.target.value as GroupByInterval })} className={SELECT}>
                {INTERVALS.map((i) => <option key={i} value={i}>{t(`interval_${i}`)}</option>)}
              </ChoiceSelect>
              <ChoiceSelect aria-label={t("userFilterLabel")} value={filters.userId || "all"} onChange={(e) => update({ userId: e.target.value === "all" ? "" : e.target.value })} className={SELECT}>
                <option value="all">{t("allUsers")}</option>
                {boardUsers.map((u) => <option key={u.id} value={u.id}>{u.name || u.email}</option>)}
              </ChoiceSelect>
              <span className="flex items-center gap-1">
                <ChoiceSelect aria-label={t("allocationLabel")} value={filters.allocation} onChange={(e) => update({ allocation: e.target.value as AllocationPolicy })} className={SELECT}>
                  {ALLOCATIONS.map((a) => <option key={a} value={a}>{t(`allocation_${a}`)}</option>)}
                </ChoiceSelect>
                <InfoBubble text={t("infoAllocation")} label={t("aboutMetric", { metric: t("allocationLabel") })} />
              </span>
            </>
          )}
        </div>
      </div>

      {exportError && (
        <LoadFailure
          error={exportError.error}
          message={exportError.error.status === 413 ? t("exportTooLarge") : exportError.error.status === 429 ? t("exportRateLimited") : t("exportError")}
          onRetry={() => void runExport(exportError.kind)}
          filtered
        />
      )}
      {exported && (
        <div role="status" className="flex flex-wrap items-center gap-3 rounded-xl border border-border/60 bg-muted/30 p-3 text-xs" data-testid="export-manifest">
          <div className="min-w-0 flex-1">
            <p className="font-medium">{t("exportDone", { file: exported.filename, count: exported.manifest.rowCounts.total })}</p>
            <p className="mt-0.5 font-mono break-all text-muted-foreground">SHA-256 {exported.manifest.checksum.value}</p>
            <dl className="mt-2 flex flex-col gap-1">
              {manifestFilters(exported.manifest).map(({ dataset, filters: applied }) => (
                <div key={dataset} className="flex flex-wrap gap-x-2">
                  <dt className="font-medium">{dataset === "transitions" ? t("tabTransitionsIdle") : dataset === "auditLogs" ? t("tabSecurityIdle") : t("sectionDelivery")}</dt>
                  <dd className="text-muted-foreground">
                    {applied.length === 0 ? t("manifestNoFilters") : applied.map(([key, value]) => manifestFilter(key, value)).join(" · ")}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="text-xs"
            onClick={() => downloadFile(manifestFilename(exported.filename), JSON.stringify(exported.manifest, null, 2), "application/json;charset=utf-8")}
          >
            <Download aria-hidden />
            {t("downloadManifest")}
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label={t("dismiss")} onClick={() => setExported(null)}>
            <X aria-hidden />
          </Button>
        </div>
      )}

      {section === "delivery" ? (
        <div aria-busy={metrics.loading} className={cn("flex flex-col gap-4 transition-opacity", metrics.loading && summary && "opacity-60")}>
          {metrics.error && <LoadFailure error={metrics.error} onRetry={metrics.retry} filtered />}
          {summary ? (
            <DeliverySection
              boardId={boardId}
              metrics={summary}
              scope={scope}
              canManage={canManage}
              onOpenTicket={openTicket}
              onStageChanged={onStageChanged}
            />
          ) : (
            !metrics.error && <DeliverySkeleton />
          )}
        </div>
      ) : (
        <AuditSection
          filters={filters}
          update={update}
          canManage={canManage}
          transitions={transitions}
          audit={audit}
          boardUsers={boardUsers}
          columns={columns}
          tickets={tickets}
          onOpenTicket={openTicket}
        />
      )}
    </div>
  );
}
