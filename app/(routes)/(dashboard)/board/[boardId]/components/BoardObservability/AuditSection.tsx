"use client";

import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown, ChevronRight, Search, ShieldCheck, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChoiceCheckbox } from "@/components/ui/choice-checkbox";
import { ChoiceSelect } from "@/components/ui/choice-select";
import { Input } from "@/components/ui/input";
import type { AppTranslator } from "@/lib/i18nFormat";
import {
  auditDiff,
  auditTicketIds,
  CATEGORIES,
  CLEARED_HISTORY_FILTERS,
  hasHistoryFilters,
  KINDS,
  SEARCH_MAX_LENGTH,
  SEVERITIES,
  SOURCES,
  tabCount,
  type AuditTab,
  type KnownTicket,
  type ObservabilityFilters,
} from "@/lib/metrics/observabilityDashboard";
import type { StateTransitionHistoryEntry, TransitionHistoryPage } from "@/lib/metrics/storyPoints";
import type { AuditCatalogEntry, AuditHistoryPage, AuditSeverity, SecurityAuditLogRecord } from "@/lib/securityAudit";
import { LIST_STAGES, type ListStage } from "@/lib/statusTheme";
import { cn } from "@/lib/utils";
import { Empty, LoadFailure, PANEL, PanelTitle, Segmented, SELECT, TableSkeleton, TicketLink, useObservabilityFormat } from "./ObservabilityParts";
import { useResource, type useHistory } from "./useObservabilityData";

const ANY = "__any__";

const SEVERITY_STYLE: Record<AuditSeverity, string> = {
  info: "bg-muted text-muted-foreground",
  low: "bg-blue-500/10 text-blue-700 dark:text-blue-300",
  medium: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
  high: "bg-orange-500/15 text-orange-700 dark:text-orange-300",
  critical: "bg-destructive/15 text-destructive",
};

type History<P extends object, R extends { id: string }> = ReturnType<typeof useHistory<P, R>>;

function useLabels() {
  const { t } = useObservabilityFormat();
  const dynamic = t as unknown as AppTranslator & { has: (key: string) => boolean };
  const lookup = (key: string, fallback: string) => (dynamic.has(key) ? dynamic(key) : fallback);
  return {
    action: (action: string, fallback: string) => lookup(`actions.${action}`, fallback),
    entity: (type: string) => lookup(`entities.${type}`, type),
  };
}

function FilterSelect({
  label,
  value,
  anyLabel,
  options,
  onChange,
}: {
  label: string;
  value: string;
  anyLabel: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  const known = !value || options.some((o) => o.value === value);
  return (
    <ChoiceSelect aria-label={label} value={value || ANY} onChange={(e) => onChange(e.target.value === ANY ? "" : e.target.value)} className={cn(SELECT, "max-w-48")}>
      <option value={ANY}>{anyLabel}</option>
      {!known && <option value={value}>{value}</option>}
      {options.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </ChoiceSelect>
  );
}

function SearchBox({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { t } = useObservabilityFormat();
  const [draft, setDraft] = useState(value);
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    if (value !== draft.trim()) setDraft(value);
  }
  const commit = useRef(onChange);
  useEffect(() => {
    commit.current = onChange;
  });
  useEffect(() => {
    const next = draft.trim();
    if (next === value) return;
    const timer = setTimeout(() => commit.current(next), 350);
    return () => clearTimeout(timer);
  }, [draft, value]);

  return (
    <div className="relative min-w-48 flex-1">
      <Search size={14} className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <Input
        type="search"
        value={draft}
        maxLength={SEARCH_MAX_LENGTH}
        onChange={(e) => setDraft(e.target.value)}
        aria-label={t("searchLabel")}
        placeholder={t("searchPlaceholder")}
        className="h-8 rounded-lg pl-8 text-xs md:text-xs"
      />
    </div>
  );
}

function Detail({ label, value, mono }: { label: string; value: string | null | undefined; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn("break-all", mono && "font-mono")}>{value || "—"}</dd>
    </div>
  );
}

function ExpandButton({ open, onToggle, label }: { open: boolean; onToggle: () => void; label: string }) {
  const Icon = open ? ChevronDown : ChevronRight;
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      className="grid size-6 place-items-center rounded text-muted-foreground outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Icon size={14} aria-hidden />
    </button>
  );
}

function Pager<P extends object, R extends { id: string }>({ history }: { history: History<P, R> }) {
  const { t } = useObservabilityFormat();
  if (history.rows.length === 0) return null;
  return (
    <div className="mt-3 flex flex-col items-center gap-2 text-xs text-muted-foreground">
      <span>{t("showingCount", { shown: history.rows.length, total: tabCount({ total: history.total, hasMore: history.hasMore, loaded: history.rows.length }) })}</span>
      {typeof history.more === "object" && <LoadFailure error={history.more} onRetry={history.loadMore} filtered />}
      {history.hasMore && typeof history.more !== "object" && (
        <Button variant="outline" size="sm" className="text-xs" disabled={history.more === "loading" || history.loading} onClick={history.loadMore} data-testid="load-more">
          {history.more === "loading" ? t("loadingMore") : t("loadMore")}
        </Button>
      )}
    </div>
  );
}

function HistoryBody<P extends object, R extends { id: string }>({ history, empty, children }: { history: History<P, R>; empty: string; children: ReactNode }) {
  if (history.loading && history.loadedAt === null) return <TableSkeleton />;
  return (
    <div aria-busy={history.loading} className={cn("flex flex-col gap-2 transition-opacity", history.loading && "opacity-60")}>
      {history.error && <LoadFailure error={history.error} onRetry={history.retry} filtered />}
      {history.rows.length === 0 ? !history.error && <Empty>{empty}</Empty> : <div className="overflow-x-auto">{children}</div>}
      <Pager history={history} />
    </div>
  );
}

export function AuditSection({
  filters,
  update,
  canManage,
  transitions,
  audit,
  boardUsers,
  columns,
  tickets,
  onOpenTicket,
}: {
  filters: ObservabilityFilters;
  update: (patch: Partial<ObservabilityFilters>) => void;
  canManage: boolean;
  transitions: History<TransitionHistoryPage, StateTransitionHistoryEntry>;
  audit: History<AuditHistoryPage, SecurityAuditLogRecord>;
  boardUsers: { id: string; name: string | null; email: string }[];
  columns: { id: string; title: string }[];
  tickets: ReadonlyMap<string, KnownTicket>;
  onOpenTicket: (taskId: string) => void;
}) {
  const f = useObservabilityFormat();
  const { t } = f;
  const labels = useLabels();
  const [expanded, setExpanded] = useState<string | null>(null);
  const tab: AuditTab = canManage ? filters.tab : "transitions";
  const catalog = useResource<{ events: AuditCatalogEntry[] }>(tab === "security" ? "/api/audit-events" : null);
  const toggle = (id: string) => setExpanded((prev) => (prev === id ? null : id));
  const source = (value: StateTransitionHistoryEntry["source"]) => (value ? t(`source_${value}`) : "—");
  const diffValue = (action: string, key: string, value: string | null) => {
    if (value === null) return "—";
    if (action !== "LIST_STAGE_CHANGED" || (key !== "stage" && key !== "effectiveStage")) return value;
    if (key === "stage" && value === "null") return t("stageAutoShort");
    return (LIST_STAGES as readonly string[]).includes(value) ? t(`stage_${value as ListStage}`) : value;
  };
  const userName = (id: string) => {
    const user = boardUsers.find((u) => u.id === id);
    return user ? user.name || user.email : id;
  };

  const count = <P extends object, R extends { id: string }>(h: History<P, R>) =>
    h.loadedAt === null ? null : tabCount({ total: h.total, hasMore: h.hasMore, loaded: h.rows.length });
  const transitionCount = count(transitions);
  const auditCount = count(audit);
  const tabs: { value: AuditTab; label: string; testId: string }[] = [
    { value: "transitions", testId: "tab-transitions", label: transitionCount === null ? t("tabTransitionsIdle") : t("tabStateTransitions", { count: transitionCount }) },
  ];
  if (canManage) {
    tabs.push({ value: "security", testId: "tab-security", label: auditCount === null ? t("tabSecurityIdle") : t("tabSecurityAudit", { count: auditCount }) });
  }

  const ticketOptions = Array.from(tickets.values(), (ticket) => ({
    value: ticket.id,
    label: ticket.ticketKey ? `${ticket.ticketKey} ${ticket.title}` : ticket.title,
  }));

  return (
    <section className={PANEL} data-testid="audit-section">
      <PanelTitle
        icon={<ShieldCheck size={16} className="text-emerald-500" aria-hidden />}
        title={t("isoAuditTitle")}
        info={canManage ? t("infoAudit") : t("infoTransitions")}
        aside={<Segmented label={t("auditTabsLabel")} value={tab} options={tabs} onChange={(next) => update({ tab: next })} />}
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchBox value={filters.search} onChange={(search) => update({ search })} />
        <FilterSelect
          label={tab === "security" ? t("colActor") : t("colMovedBy")}
          anyLabel={t("anyActor")}
          value={filters.actorId}
          options={boardUsers.map((u) => ({ value: u.id, label: u.name || u.email }))}
          onChange={(actorId) => update({ actorId })}
        />
        <FilterSelect
          label={t("colSource")}
          anyLabel={t("anySource")}
          value={filters.source}
          options={SOURCES.map((s) => ({ value: s, label: t(`source_${s}`) }))}
          onChange={(value) => update({ source: value as ObservabilityFilters["source"] })}
        />
        <FilterSelect
          label={t("filterColumn")}
          anyLabel={t("anyColumn")}
          value={filters.listId}
          options={columns.map((c) => ({ value: c.id, label: c.title }))}
          onChange={(listId) => update({ listId })}
        />
        <FilterSelect
          label={t("colTicket")}
          anyLabel={t("anyTicket")}
          value={filters.taskId}
          options={ticketOptions}
          onChange={(taskId) => update({ taskId })}
        />
        {tab === "transitions" ? (
          <FilterSelect
            label={t("filterKind")}
            anyLabel={t("anyKind")}
            value={filters.kind}
            options={KINDS.map((k) => ({ value: k, label: t(`kind_${k}`) }))}
            onChange={(value) => update({ kind: value as ObservabilityFilters["kind"] })}
          />
        ) : (
          <>
            <FilterSelect
              label={t("colAction")}
              anyLabel={t("anyAction")}
              value={filters.action}
              options={(catalog.data?.events ?? []).map((e) => ({ value: e.action, label: labels.action(e.action, e.label) }))}
              onChange={(action) => update({ action })}
            />
            <FilterSelect
              label={t("filterCategory")}
              anyLabel={t("anyCategory")}
              value={filters.category}
              options={CATEGORIES.map((c) => ({ value: c, label: t(`category_${c}`) }))}
              onChange={(value) => update({ category: value as ObservabilityFilters["category"] })}
            />
            <FilterSelect
              label={t("colSeverity")}
              anyLabel={t("anySeverity")}
              value={filters.severity}
              options={SEVERITIES.map((s) => ({ value: s, label: t(`severity_${s}`) }))}
              onChange={(value) => update({ severity: value as ObservabilityFilters["severity"] })}
            />
            <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <ChoiceCheckbox checked={filters.includeRoutine} onChange={(e) => update({ includeRoutine: e.target.checked })} aria-label={t("includeRoutine")} />
              {t("includeRoutine")}
            </label>
          </>
        )}
        {hasHistoryFilters({ ...filters, tab }) && (
          <Button variant="ghost" size="sm" className="text-xs" onClick={() => update(CLEARED_HISTORY_FILTERS)}>
            <X aria-hidden />
            {t("clearFilters")}
          </Button>
        )}
      </div>

      {tab === "transitions" ? (
        <HistoryBody history={transitions} empty={t("emptyTransitions")}>
          <table className="w-full text-left text-xs" data-testid="transitions-table">
            <thead>
              <tr className="border-b border-border/60 text-muted-foreground">
                <th className="w-7 py-2"><span className="sr-only">{t("colDetails")}</span></th>
                <th className="py-2 pr-3 font-medium">{t("colTimestamp")}</th>
                <th className="py-2 pr-3 font-medium">{t("colTicket")}</th>
                <th className="py-2 pr-3 font-medium">{t("colTransition")}</th>
                <th className="py-2 pr-3 font-medium">{t("colMovedBy")}</th>
                <th className="py-2 pr-3 font-medium">{t("colSource")}</th>
                <th className="py-2 pr-3 font-medium">{t("colAssigneeSnapshot")}</th>
                <th className="py-2 pr-3 font-medium">{t("colPointsSnapshot")}</th>
                <th className="py-2 font-medium">{t("colDwell")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {transitions.rows.map((tr) => {
                const open = expanded === tr.id;
                const known = tickets.get(tr.taskId);
                const title = tr.taskTitle || known?.title || tr.taskId;
                return (
                  <Fragment key={tr.id}>
                    <tr className="cursor-pointer hover:bg-muted/30" onClick={() => toggle(tr.id)}>
                      <td className="py-2"><ExpandButton open={open} onToggle={() => toggle(tr.id)} label={t("showDetails", { item: title })} /></td>
                      <td className="py-2 pr-3 whitespace-nowrap text-muted-foreground tabular-nums">{f.stamp(tr.transitionedAt)}</td>
                      <td className="py-2 pr-3"><TicketLink taskId={tr.taskId} ticketKey={tr.ticketKey ?? known?.ticketKey} title={title} onOpen={onOpenTicket} /></td>
                      <td className="py-2 pr-3">
                        {tr.kind === "moved" ? (
                          <>
                            <span className="text-muted-foreground">{tr.fromListTitle || tr.fromListId}</span> → <span className="font-medium">{tr.toListTitle}</span>
                          </>
                        ) : (
                          <>
                            <span className="font-medium">{t(`kind_${tr.kind}`)}</span> <span className="text-muted-foreground">· {tr.toListTitle}</span>
                          </>
                        )}
                      </td>
                      <td className="py-2 pr-3">{tr.movedByName || (tr.movedById ? userName(tr.movedById) : "—")}</td>
                      <td className="py-2 pr-3">{tr.source ? <Badge variant="outline">{source(tr.source)}</Badge> : "—"}</td>
                      <td className="py-2 pr-3">{tr.assigneeIdAtMove ? tr.assigneeNameAtMove || userName(tr.assigneeIdAtMove) : t("unassignedUser")}</td>
                      <td className="py-2 pr-3 tabular-nums">{tr.storyPointsAtMove ?? "—"}</td>
                      <td className="py-2 tabular-nums">{f.duration(tr.durationMs)}</td>
                    </tr>
                    {open && (
                      <tr className="bg-muted/20">
                        <td />
                        <td colSpan={8} className="py-3 pr-3">
                          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            <Detail label={t("filterKind")} value={t(`kind_${tr.kind}`)} />
                            <Detail label={t("requestIdLabel")} value={tr.requestId} mono />
                            <Detail label={t("collaboratorsLabel")} value={tr.collaboratorIdsAtMove?.map(userName).join(", ")} />
                            {tr.mcpChangeId && <Detail label={t("mcpChangeLabel")} value={tr.mcpChangeId} mono />}
                            {tr.mcpTokenId && <Detail label={t("mcpTokenLabel")} value={tr.mcpTokenId} mono />}
                          </dl>
                          <Button variant="link" size="xs" className="mt-2 px-0" onClick={() => update({ taskId: tr.taskId })}>{t("filterByTicket")}</Button>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </HistoryBody>
      ) : (
        <HistoryBody history={audit} empty={t("emptyAuditLogs")}>
          <table className="w-full text-left text-xs" data-testid="audit-table">
            <thead>
              <tr className="border-b border-border/60 text-muted-foreground">
                <th className="w-7 py-2"><span className="sr-only">{t("colDetails")}</span></th>
                <th className="py-2 pr-3 font-medium">{t("colTimestamp")}</th>
                <th className="py-2 pr-3 font-medium">{t("colAction")}</th>
                <th className="py-2 pr-3 font-medium">{t("colSeverity")}</th>
                <th className="py-2 pr-3 font-medium">{t("colActor")}</th>
                <th className="py-2 pr-3 font-medium">{t("colEntity")}</th>
                <th className="py-2 pr-3 font-medium">{t("colSource")}</th>
                <th className="py-2 font-medium">{t("colIpAddress")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {audit.rows.map((log) => {
                const open = expanded === log.id;
                const action = labels.action(log.action, log.actionLabel || log.action);
                const linked = auditTicketIds(log);
                const entity = log.entityName || log.entityId || "—";
                const diff = open ? auditDiff(log.beforeState, log.afterState) : [];
                return (
                  <Fragment key={log.id}>
                    <tr className="cursor-pointer hover:bg-muted/30" onClick={() => toggle(log.id)}>
                      <td className="py-2"><ExpandButton open={open} onToggle={() => toggle(log.id)} label={t("showDetails", { item: action })} /></td>
                      <td className="py-2 pr-3 whitespace-nowrap text-muted-foreground tabular-nums">{f.stamp(log.createdAt)}</td>
                      <td className="py-2 pr-3 font-medium" title={log.action}>{action}</td>
                      <td className="py-2 pr-3"><span className={cn("rounded-full px-2 py-0.5 font-medium", SEVERITY_STYLE[log.severity])}>{t(`severity_${log.severity}`)}</span></td>
                      <td className="py-2 pr-3" title={log.actorEmail ?? undefined}>{log.actorName || log.actorEmail || log.actorId || "—"}</td>
                      <td className="py-2 pr-3">
                        <span className="mr-1.5 text-muted-foreground">{labels.entity(log.entityType)}</span>
                        {log.entityType === "TASK" && log.entityId ? (
                          <TicketLink taskId={log.entityId} ticketKey={tickets.get(log.entityId)?.ticketKey} title={entity} onOpen={onOpenTicket} />
                        ) : (
                          entity
                        )}
                      </td>
                      <td className="py-2 pr-3">{log.source ? <Badge variant="outline">{source(log.source)}</Badge> : "—"}</td>
                      <td className="py-2 font-mono text-muted-foreground">{log.ipAddress || "—"}</td>
                    </tr>
                    {open && (
                      <tr className="bg-muted/20" data-testid="audit-details">
                        <td />
                        <td colSpan={7} className="py-3 pr-3">
                          <div className="flex flex-col gap-3">
                            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                              <Detail label={t("filterCategory")} value={t(`category_${log.category}`)} />
                              <Detail label={t("requestIdLabel")} value={log.requestId} mono />
                              <Detail label={t("actorEmailLabel")} value={log.actorEmail} />
                              <div className="sm:col-span-3"><Detail label={t("userAgentLabel")} value={log.userAgent} mono /></div>
                              {log.mcpTokenId && <Detail label={t("mcpTokenLabel")} value={log.mcpTokenId} mono />}
                            </dl>
                            {diff.length > 0 && (
                              <table className="w-full table-fixed text-left" aria-label={t("diffLabel")}>
                                <thead>
                                  <tr className="text-muted-foreground">
                                    <th className="w-1/4 py-1 pr-3 font-medium">{t("diffField")}</th>
                                    <th className="py-1 pr-3 font-medium">{t("diffBefore")}</th>
                                    <th className="py-1 font-medium">{t("diffAfter")}</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {diff.map((row) => (
                                    <tr key={row.key} className={cn("align-top", !row.changed && "text-muted-foreground")}>
                                      <td className="py-1 pr-3 font-mono break-all">{row.key}</td>
                                      <td className={cn("py-1 pr-3 font-mono break-all", row.changed && row.before !== null && "text-red-700 dark:text-red-300")}>{diffValue(log.action, row.key, row.before)}</td>
                                      <td className={cn("py-1 font-mono break-all", row.changed && row.after !== null && "text-emerald-700 dark:text-emerald-300")}>{diffValue(log.action, row.key, row.after)}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            )}
                            {linked.length > 0 && (
                              <div className="flex flex-wrap gap-x-3 gap-y-1">
                                {linked.map((id) => {
                                  const known = tickets.get(id);
                                  return <TicketLink key={id} taskId={id} ticketKey={known?.ticketKey} title={known?.title || (id === log.entityId ? entity : id)} onOpen={onOpenTicket} />;
                                })}
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </HistoryBody>
      )}
    </section>
  );
}
