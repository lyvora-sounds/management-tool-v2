import type { AppTranslator } from "@/lib/i18nFormat";
import type { AuditCategory, AuditSeverity, SecurityAuditLogRecord } from "@/lib/securityAudit";
import { inferListStage, type ListStage } from "@/lib/statusTheme";
import type {
  AllocationPolicy,
  ChangeSource,
  GroupByInterval,
  ListStageEntry,
  StateTransitionHistoryEntry,
  TransitionKind,
} from "./storyPoints";

export const DATE_PRESETS = ["7d", "30d", "quarter", "all", "custom"] as const;
export type DatePreset = (typeof DATE_PRESETS)[number];
export const SECTIONS = ["delivery", "audit"] as const;
export type ObservabilitySection = (typeof SECTIONS)[number];
export const AUDIT_TABS = ["transitions", "security"] as const;
export type AuditTab = (typeof AUDIT_TABS)[number];
export const INTERVALS = ["day", "week", "month"] as const satisfies readonly GroupByInterval[];
export const ALLOCATIONS = ["primary", "split"] as const satisfies readonly AllocationPolicy[];
export const SOURCES = ["ui", "mcp", "kiki", "revert", "system"] as const satisfies readonly ChangeSource[];
export const KINDS = ["created", "moved", "completed", "reopened"] as const satisfies readonly TransitionKind[];
export const CATEGORIES = [
  "membership", "access", "credentials", "integrations", "data", "sharing", "impersonation", "ai", "audit", "other",
] as const satisfies readonly AuditCategory[];
export const SEVERITIES = ["info", "low", "medium", "high", "critical"] as const satisfies readonly AuditSeverity[];

export const HISTORY_PAGE_SIZE = 50;
export const SEARCH_MAX_LENGTH = 200;

/** Everything the dashboard filters by. An empty string means "any". */
export type ObservabilityFilters = {
  section: ObservabilitySection;
  range: DatePreset;
  from: string;
  to: string;
  groupBy: GroupByInterval;
  userId: string;
  epicId: string;
  allocation: AllocationPolicy;
  tab: AuditTab;
  search: string;
  actorId: string;
  source: ChangeSource | "";
  listId: string;
  taskId: string;
  kind: TransitionKind | "";
  action: string;
  category: AuditCategory | "";
  severity: AuditSeverity | "";
  includeRoutine: boolean;
};

export const DEFAULT_OBSERVABILITY_FILTERS: ObservabilityFilters = {
  section: "delivery",
  range: "30d",
  from: "",
  to: "",
  groupBy: "week",
  userId: "",
  epicId: "",
  allocation: "primary",
  tab: "transitions",
  search: "",
  actorId: "",
  source: "",
  listId: "",
  taskId: "",
  kind: "",
  action: "",
  category: "",
  severity: "",
  includeRoutine: false,
};

/** The query parameter of each filter. Prefixed so they never collide with the board's own `taskId`. */
const PARAMS: Record<keyof ObservabilityFilters, string> = {
  section: "obs",
  range: "obsRange",
  from: "obsFrom",
  to: "obsTo",
  groupBy: "obsGroup",
  userId: "obsUser",
  epicId: "obsEpic",
  allocation: "obsAllocation",
  tab: "obsTab",
  search: "obsSearch",
  actorId: "obsActor",
  source: "obsSource",
  listId: "obsList",
  taskId: "obsTicket",
  kind: "obsKind",
  action: "obsAction",
  category: "obsCategory",
  severity: "obsSeverity",
  includeRoutine: "obsRoutine",
};

const DAY = /^\d{4}-\d{2}-\d{2}$/;

function isDay(value: string): boolean {
  if (!DAY.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

function oneOf<T extends string>(values: readonly T[], value: string | null, fallback: T): T {
  return value && (values as readonly string[]).includes(value) ? (value as T) : fallback;
}

export function hasObservabilityParams(params: URLSearchParams): boolean {
  return Object.values(PARAMS).some((name) => params.has(name));
}

export function readObservabilityFilters(params: URLSearchParams, canManage: boolean): ObservabilityFilters {
  const get = (key: keyof ObservabilityFilters) => params.get(PARAMS[key]) ?? "";
  const d = DEFAULT_OBSERVABILITY_FILTERS;
  const from = get("from");
  const to = get("to");
  const custom = get("range") === "custom" && isDay(from) && isDay(to) && from <= to;
  const range = oneOf(DATE_PRESETS, get("range"), d.range);
  const tab = oneOf(AUDIT_TABS, get("tab"), d.tab);
  return {
    section: oneOf(SECTIONS, get("section"), d.section),
    range: range === "custom" && !custom ? d.range : range,
    from: custom ? from : "",
    to: custom ? to : "",
    groupBy: oneOf(INTERVALS, get("groupBy"), d.groupBy),
    userId: get("userId"),
    epicId: get("epicId"),
    allocation: oneOf(ALLOCATIONS, get("allocation"), d.allocation),
    tab: canManage ? tab : "transitions",
    search: get("search").slice(0, SEARCH_MAX_LENGTH),
    actorId: get("actorId"),
    source: oneOf<ChangeSource | "">(SOURCES, get("source"), ""),
    listId: get("listId"),
    taskId: get("taskId"),
    kind: oneOf<TransitionKind | "">(KINDS, get("kind"), ""),
    action: canManage ? get("action") : "",
    category: canManage ? oneOf<AuditCategory | "">(CATEGORIES, get("category"), "") : "",
    severity: canManage ? oneOf<AuditSeverity | "">(SEVERITIES, get("severity"), "") : "",
    includeRoutine: canManage && get("includeRoutine") === "1",
  };
}

export function clearObservabilityParams(params: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams(params.toString());
  for (const name of Object.values(PARAMS)) next.delete(name);
  return next;
}

/** `params` with the filters written in. The section is always present, so a reload reopens the dashboard. */
export function writeObservabilityFilters(params: URLSearchParams, filters: ObservabilityFilters): URLSearchParams {
  const next = clearObservabilityParams(params);
  for (const key of Object.keys(PARAMS) as (keyof ObservabilityFilters)[]) {
    const value = filters[key];
    if (key === "section") next.set(PARAMS.section, filters.section);
    else if (value === DEFAULT_OBSERVABILITY_FILTERS[key]) continue;
    else if ((key === "from" || key === "to") && filters.range !== "custom") continue;
    else next.set(PARAMS[key], value === true ? "1" : String(value));
  }
  return next;
}

export type DateWindow = { startDate?: string; endDate?: string };

const DAY_MS = 24 * 60 * 60 * 1000;
const PRESET_DAYS: Record<"7d" | "30d" | "quarter", number> = { "7d": 7, "30d": 30, quarter: 90 };

/** The window a range covers. Custom days are whole UTC days, like the API's periods. */
export function dateWindowOf(filters: Pick<ObservabilityFilters, "range" | "from" | "to">, now: Date): DateWindow {
  if (filters.range === "all") return {};
  if (filters.range === "custom") {
    return { startDate: `${filters.from}T00:00:00.000Z`, endDate: `${filters.to}T23:59:59.999Z` };
  }
  return {
    startDate: new Date(now.getTime() - PRESET_DAYS[filters.range] * DAY_MS).toISOString(),
    endDate: now.toISOString(),
  };
}

/** The days a custom range starts from when it is chosen. */
export function customDaysFor(window: DateWindow, now: Date): { from: string; to: string } {
  const to = window.endDate ?? now.toISOString();
  const from = window.startDate ?? new Date(now.getTime() - 30 * DAY_MS).toISOString();
  return { from: from.slice(0, 10), to: to.slice(0, 10) };
}

function compact<T extends Record<string, string | boolean | undefined>>(values: T): Partial<T> {
  return Object.fromEntries(Object.entries(values).filter(([, v]) => v !== undefined && v !== "" && v !== false)) as Partial<T>;
}

export function metricsFilters(filters: ObservabilityFilters, window: DateWindow) {
  return compact({
    startDate: window.startDate,
    endDate: window.endDate,
    groupBy: filters.groupBy,
    userId: filters.userId,
    epicId: filters.epicId,
    allocationPolicy: filters.allocation === "split" ? "split" : undefined,
  });
}

function sharedHistoryFilters(filters: ObservabilityFilters, window: DateWindow) {
  return {
    startDate: window.startDate,
    endDate: window.endDate,
    actorId: filters.actorId,
    source: filters.source,
    listId: filters.listId,
    taskId: filters.taskId,
    search: filters.search.trim().slice(0, SEARCH_MAX_LENGTH),
  };
}

export function transitionFilters(filters: ObservabilityFilters, window: DateWindow) {
  return compact({ ...sharedHistoryFilters(filters, window), kind: filters.kind });
}

export function auditFilters(filters: ObservabilityFilters, window: DateWindow) {
  return compact({
    ...sharedHistoryFilters(filters, window),
    action: filters.action,
    category: filters.category,
    severity: filters.severity,
    includeRoutine: filters.includeRoutine,
  });
}

export function queryString(values: Record<string, string | number | boolean | undefined>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  return params.toString();
}

export function hasHistoryFilters(filters: ObservabilityFilters): boolean {
  const shared = Boolean(filters.search || filters.actorId || filters.source || filters.listId || filters.taskId);
  return filters.tab === "security"
    ? shared || Boolean(filters.action || filters.category || filters.severity || filters.includeRoutine)
    : shared || Boolean(filters.kind);
}

export const CLEARED_HISTORY_FILTERS: Partial<ObservabilityFilters> = {
  search: "", actorId: "", source: "", listId: "", taskId: "", kind: "", action: "", category: "", severity: "", includeRoutine: false,
};

/** A duration in the reader's language. */
export function formatDuration(ms: number | null | undefined, t: AppTranslator, locale: string): string {
  if (ms === null || ms === undefined || Number.isNaN(ms) || ms < 0) return "—";
  const oneDecimal = (n: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(n);
  const minutes = ms / 60_000;
  if (minutes < 1) return t("durationUnderMinute");
  const hours = minutes / 60;
  if (hours < 1) return t("durationMinutes", { value: Math.round(minutes) });
  if (hours < 48) return t("durationHours", { value: oneDecimal(hours) });
  return t("durationDays", { value: oneDecimal(hours / 24) });
}

export type Comparison = { direction: "up" | "down" | "flat"; percent: number | null; tone: "good" | "bad" | "neutral" };

/** How a KPI moved against the previous period. */
export function compareToPrevious(
  current: number | null | undefined,
  previous: number | null | undefined,
  higherIsBetter: boolean,
): Comparison | null {
  if (current == null || previous == null) return null;
  if (current === previous) return { direction: "flat", percent: 0, tone: "neutral" };
  const direction = current > previous ? "up" : "down";
  const percent = previous === 0 ? null : Math.round(((current - previous) / Math.abs(previous)) * 100);
  if (percent === 0) return { direction: "flat", percent: 0, tone: "neutral" };
  return { direction, percent, tone: (direction === "up") === higherIsBetter ? "good" : "bad" };
}

/** The count shown on a tab: the server's total, or "N+" when only a partial page is known. */
export function tabCount(page: { total?: number | null; hasMore?: boolean; loaded: number }): string {
  if (typeof page.total === "number") return String(page.total);
  return page.hasMore ? `${page.loaded}+` : String(page.loaded);
}

export type DiffRow = { key: string; before: string | null; after: string | null; changed: boolean };

function stateRecord(state: unknown): Record<string, unknown> {
  if (state === null || state === undefined) return {};
  if (typeof state === "object" && !Array.isArray(state)) return state as Record<string, unknown>;
  return { value: state };
}

function stateText(value: unknown): string | null {
  if (value === undefined) return null;
  if (value === null) return "null";
  return typeof value === "string" ? value : JSON.stringify(value);
}

/** Field-by-field before and after of an audit entry, changes first. */
export function auditDiff(before: unknown, after: unknown): DiffRow[] {
  const a = stateRecord(before);
  const b = stateRecord(after);
  const keys = Array.from(new Set([...Object.keys(a), ...Object.keys(b)]));
  return keys
    .map((key) => {
      const left = stateText(a[key]);
      const right = stateText(b[key]);
      return { key, before: left, after: right, changed: left !== right };
    })
    .sort((x, y) => Number(y.changed) - Number(x.changed));
}

/** The tickets an audit entry concerns. */
export function auditTicketIds(log: Pick<SecurityAuditLogRecord, "entityType" | "entityId" | "afterState">): string[] {
  if (log.entityType === "TASK" && log.entityId) return [log.entityId];
  const after = stateRecord(log.afterState);
  const resource = stateRecord(after.resourceIds).taskId;
  if (typeof resource === "string" && resource) return [resource];
  if (Array.isArray(after.taskIds)) return after.taskIds.filter((id): id is string => typeof id === "string");
  return [];
}

/** What the dashboard knows about a ticket on the board. */
export type KnownTicket = {
  id: string;
  title: string;
  ticketKey: string | null;
  createdAt: string | null;
  epicId: string | null;
  collaboratorIds: string[];
};

export type DrillTicket = {
  taskId: string;
  title: string;
  ticketKey: string | null;
  at: string;
  points?: number | null;
  durationMs?: number | null;
};

export type DrillScope = {
  window: DateWindow;
  allocation: AllocationPolicy;
  /** `undefined` for everyone, `null` for unassigned work. */
  userId?: string | null;
  epicId?: string;
  tickets: ReadonlyMap<string, KnownTicket>;
  stages: readonly ListStageEntry[];
};

function recipients(row: StateTransitionHistoryEntry, scope: DrillScope): (string | null)[] {
  const assignee = row.assigneeIdAtMove ?? null;
  if (scope.allocation !== "split") return [assignee];
  const collaborators = row.collaboratorIdsAtMove ?? scope.tickets.get(row.taskId)?.collaboratorIds ?? [];
  const ids = Array.from(new Set([assignee, ...collaborators].filter((id): id is string => Boolean(id))));
  return ids.length > 0 ? ids : [null];
}

function inScope(row: StateTransitionHistoryEntry, scope: DrillScope): boolean {
  if (scope.epicId && scope.tickets.get(row.taskId)?.epicId !== scope.epicId) return false;
  return scope.userId === undefined || recipients(row, scope).includes(scope.userId);
}

const time = (iso: string) => new Date(iso).getTime();

function within(iso: string, window: DateWindow): boolean {
  const at = time(iso);
  return (!window.startDate || at >= time(window.startDate)) && (!window.endDate || at <= time(window.endDate));
}

/** Transitions per ticket, oldest first, up to the end of the window. */
function byTicket(rows: readonly StateTransitionHistoryEntry[], window: DateWindow) {
  const map = new Map<string, StateTransitionHistoryEntry[]>();
  for (const row of rows) {
    if (window.endDate && time(row.transitionedAt) > time(window.endDate)) continue;
    const list = map.get(row.taskId);
    if (list) list.push(row);
    else map.set(row.taskId, [row]);
  }
  for (const list of map.values()) list.sort((a, b) => time(a.transitionedAt) - time(b.transitionedAt));
  return map;
}

function drillTicket(row: StateTransitionHistoryEntry, scope: DrillScope, extra: Partial<DrillTicket> = {}): DrillTicket {
  const known = scope.tickets.get(row.taskId);
  return {
    taskId: row.taskId,
    title: row.taskTitle || known?.title || row.taskId,
    ticketKey: row.ticketKey ?? known?.ticketKey ?? null,
    at: row.transitionedAt,
    ...extra,
  };
}

function stageLookup(stages: readonly ListStageEntry[]) {
  const map = new Map(stages.map((s) => [s.listId, s.effectiveStage as ListStage]));
  return (id: string, title: string | null) => map.get(id) ?? inferListStage(title);
}

function cycleStart(rows: StateTransitionHistoryEntry[], doneAt: number, createdAt: number | null, stages: readonly ListStageEntry[]) {
  const stageOf = stageLookup(stages);
  const first = rows[0];
  if (!first) return null;
  if (first.kind !== "created" && first.fromListId) {
    const originTitle = first.fromListTitle ?? (first.fromListId === first.toListId ? first.toListTitle : null);
    const known = stages.some((s) => s.listId === first.fromListId);
    if ((originTitle || known) && stageOf(first.fromListId, originTitle) === "active") {
      const dwell = first.kind === "moved" ? first.durationMs : null;
      if (dwell != null && dwell >= 0) return time(first.transitionedAt) - dwell;
      if (createdAt !== null) return createdAt;
    }
  }
  for (const row of rows) {
    const at = time(row.transitionedAt);
    if (at >= doneAt) break;
    if ((row.kind !== "created" && row.kind !== "moved") || row.completedAfterMove) continue;
    if (stageOf(row.toListId, row.toListTitle) === "active") return at;
  }
  return null;
}

/**
 * The tickets completed in the window, following the API's rule: the last state is completed and the completion is
 * the start of that unbroken run.
 */
export function completedTickets(
  rows: readonly StateTransitionHistoryEntry[],
  scope: DrillScope,
  options: { measure?: "lead" | "cycle"; period?: { start: string; end: string } } = {},
): DrillTicket[] {
  const out: DrillTicket[] = [];
  for (const [taskId, history] of byTicket(rows, scope.window)) {
    let index = history.length - 1;
    if (!history[index]?.completedAfterMove) continue;
    while (index > 0 && history[index - 1]!.completedAfterMove) index--;
    const done = history[index]!;
    if (!within(done.transitionedAt, scope.window) || !inScope(done, scope)) continue;
    if (options.period && !within(done.transitionedAt, { startDate: options.period.start, endDate: options.period.end })) continue;

    const share = recipients(done, scope).length;
    const points = Math.round((Math.max(0, done.storyPointsAtMove ?? 0) / share) * 100) / 100;
    if (!options.measure) {
      out.push(drillTicket(done, scope, { points: scope.userId === undefined ? Math.max(0, done.storyPointsAtMove ?? 0) : points }));
      continue;
    }
    const doneAt = time(done.transitionedAt);
    const created = scope.tickets.get(taskId)?.createdAt ?? history.find((r) => r.fromListId === null)?.transitionedAt ?? null;
    const createdAt = created ? time(created) : null;
    const start = options.measure === "lead" ? createdAt : cycleStart(history, doneAt, createdAt, scope.stages);
    if (start === null) continue;
    out.push(drillTicket(done, scope, { points, durationMs: Math.max(0, doneAt - start) }));
  }
  return options.measure
    ? out.sort((a, b) => (b.durationMs ?? 0) - (a.durationMs ?? 0))
    : out.sort((a, b) => time(b.at) - time(a.at));
}

/** The stays in a column that ended inside the window. */
export function dwellTickets(rows: readonly StateTransitionHistoryEntry[], listId: string, scope: DrillScope): DrillTicket[] {
  return rows
    .filter((row) => row.kind === "moved" && row.fromListId === listId && row.durationMs != null && row.durationMs >= 0)
    .filter((row) => within(row.transitionedAt, scope.window) && inScope(row, scope))
    .map((row) => drillTicket(row, scope, { durationMs: row.durationMs }))
    .sort((a, b) => (b.durationMs ?? 0) - (a.durationMs ?? 0));
}

/** Evenly spaced indexes for axis labels. */
export function labelIndexes(count: number, max = 6): number[] {
  if (count <= 0) return [];
  if (count <= max) return Array.from({ length: count }, (_, i) => i);
  const step = (count - 1) / (max - 1);
  return Array.from(new Set(Array.from({ length: max }, (_, i) => Math.round(i * step))));
}
