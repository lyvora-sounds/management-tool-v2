import { describe, expect, it, vi } from "vitest";
import { apiPathFor } from "@/lib/apiRoutes";
import { exportBody, manifestFilename, manifestFilters } from "@/lib/metrics/exportObservability";
import {
  auditDiff,
  auditFilters,
  auditTicketIds,
  clearObservabilityParams,
  compareToPrevious,
  dateWindowOf,
  DEFAULT_OBSERVABILITY_FILTERS,
  drilldownFilters,
  formatDuration,
  hasObservabilityParams,
  labelIndexes,
  metricsFilters,
  readObservabilityFilters,
  tabCount,
  transitionFilters,
  writeObservabilityFilters,
  type DrillScope,
  type ObservabilityFilters,
} from "@/lib/metrics/observabilityDashboard";
import { ObservabilityRequestError, requestJson } from "@/lib/metrics/observabilityRequests";
import en from "@/messages/en.json";

const filters = (patch: Partial<ObservabilityFilters> = {}): ObservabilityFilters => ({ ...DEFAULT_OBSERVABILITY_FILTERS, ...patch });

const scope = (patch: Partial<DrillScope> = {}): DrillScope => ({
  window: { startDate: "2026-12-05T00:00:00.000Z", endDate: "2026-12-20T00:00:00.000Z" },
  allocation: "primary",
  ...patch,
});

describe("observability routes", () => {
  it("maps the new endpoints to kiki-api", () => {
    expect(apiPathFor("POST", "/api/boards/b1/observability/export")).toBe("/v1/boards/b1/observability/export");
    expect(apiPathFor("GET", "/api/boards/b1/metrics/tickets")).toBe("/v1/boards/b1/metrics/tickets");
    expect(apiPathFor("GET", "/api/audit-events")).toBe("/v1/audit-events");
    expect(apiPathFor("GET", "/api/organizations/o1/audit-logs")).toBe("/v1/organizations/o1/audit-logs");
    expect(apiPathFor("PUT", "/api/lists/l1/stage")).toBe("/v1/lists/l1/stage");
  });
});

describe("filters in the URL", () => {
  it("round-trips filters and keeps the board's own parameters", () => {
    const value = filters({ section: "audit", range: "custom", from: "2026-12-01", to: "2026-12-10", tab: "security", taskId: "t9", includeRoutine: true, allocation: "split", epicId: "e1" });
    const params = writeObservabilityFilters(new URLSearchParams("taskId=open"), value);
    expect(params.get("taskId")).toBe("open");
    expect(readObservabilityFilters(params, true)).toEqual(value);
    expect(hasObservabilityParams(params)).toBe(true);
    expect(clearObservabilityParams(params).toString()).toBe("taskId=open");
  });

  it("marks the dashboard open even with default filters", () => {
    expect(writeObservabilityFilters(new URLSearchParams(), filters()).toString()).toBe("obs=delivery");
  });

  it("ignores invalid values and keeps members out of the security log", () => {
    const params = new URLSearchParams("obs=nope&obsRange=custom&obsFrom=2026-12-10&obsTo=2026-12-01&obsTab=security&obsSource=evil&obsAction=ROLE_CHANGED");
    expect(readObservabilityFilters(params, false)).toEqual(filters());
  });
});

describe("queries", () => {
  const now = new Date("2026-12-28T12:00:00.000Z");

  it("computes preset and custom windows", () => {
    expect(dateWindowOf(filters({ range: "7d" }), now)).toEqual({ startDate: "2026-12-21T12:00:00.000Z", endDate: now.toISOString() });
    expect(dateWindowOf(filters({ range: "all" }), now)).toEqual({});
    expect(dateWindowOf(filters({ range: "custom", from: "2026-12-01", to: "2026-12-02" }), now)).toEqual({
      startDate: "2026-12-01T00:00:00.000Z",
      endDate: "2026-12-02T23:59:59.999Z",
    });
  });

  it("sends only the filters that are set", () => {
    expect(metricsFilters(filters(), {})).toEqual({ groupBy: "week" });
    expect(metricsFilters(filters({ userId: "u1", epicId: "e1", allocation: "split" }), {})).toEqual({
      groupBy: "week", userId: "u1", epicId: "e1", allocationPolicy: "split",
    });
    expect(transitionFilters(filters({ search: "  login ", kind: "moved", action: "X" }), {})).toEqual({ search: "login", kind: "moved" });
    expect(auditFilters(filters({ severity: "high", includeRoutine: true, kind: "moved" }), {})).toEqual({ severity: "high", includeRoutine: true });
    expect(transitionFilters(filters({ epicId: "e1" }), {})).toEqual({ epicId: "e1" });
    expect(auditFilters(filters({ epicId: "e1" }), {})).toEqual({ epicId: "e1" });
  });

  it("shows the server's total or a lower bound", () => {
    expect(tabCount({ total: 1234, hasMore: true, loaded: 50 })).toBe("1234");
    expect(tabCount({ total: null, hasMore: true, loaded: 150 })).toBe("150+");
  });
});

describe("server export", () => {
  const window = { startDate: "2026-12-01T00:00:00.000Z", endDate: "2026-12-10T00:00:00.000Z" };

  it("exports the log on screen with its filters", () => {
    const value = filters({ section: "audit", tab: "security", severity: "high", includeRoutine: true });
    expect(exportBody("csv", value, window, true)).toEqual({ format: "csv", dataset: "audit-logs", ...window, severity: "high", includeRoutine: true });
    expect(exportBody("csv", value, window, false)).toEqual({ format: "csv", dataset: "transitions", ...window });
  });

  it("exports the whole range from the delivery section and in the bundle", () => {
    const value = filters({ search: "x", epicId: "e1" });
    expect(exportBody("csv", value, window, true)).toEqual({ format: "csv", dataset: "transitions", ...window, epicId: "e1" });
    expect(exportBody("bundle", value, window, true)).toEqual({ format: "json", dataset: "bundle", ...window, groupBy: "week", epicId: "e1" });
    expect(manifestFilename("a.csv")).toBe("a.manifest.json");
  });

  it("reads the filters applied to each dataset of the manifest", () => {
    expect(manifestFilters({ filters: { transitions: { epicId: "e1" }, metrics: { groupBy: "week", allocationPolicy: "primary" } } })).toEqual([
      { dataset: "transitions", filters: [["epicId", "e1"]] },
      { dataset: "metrics", filters: [["groupBy", "week"], ["allocationPolicy", "primary"]] },
    ]);
  });
});

describe("formatting", () => {
  const t = (key: string, values?: Record<string, unknown>) =>
    String((en.observability as Record<string, unknown>)[key]).replace("{value}", String(values?.value ?? ""));

  it("localizes durations", () => {
    expect(formatDuration(null, t, "en-US")).toBe("—");
    expect(formatDuration(10_000, t, "en-US")).toBe("<1 min");
    expect(formatDuration(5 * 60_000, t, "en-US")).toBe("5 min");
    expect(formatDuration(90 * 60_000, t, "es-ES")).toBe("1,5 h");
    expect(formatDuration(72 * 3_600_000, t, "en-US")).toBe("3 d");
  });

  it("compares with the previous period", () => {
    expect(compareToPrevious(12, 10, true)).toEqual({ direction: "up", percent: 20, tone: "good" });
    expect(compareToPrevious(12, 10, false)?.tone).toBe("bad");
    expect(compareToPrevious(5, 0, true)).toEqual({ direction: "up", percent: null, tone: "good" });
    expect(compareToPrevious(5, 5, true)?.direction).toBe("flat");
    expect(compareToPrevious(5, undefined, true)).toBeNull();
  });

  it("thins axis labels", () => {
    expect(labelIndexes(3)).toEqual([0, 1, 2]);
    expect(labelIndexes(100, 5)).toEqual([0, 25, 50, 74, 99]);
  });
});

describe("audit details", () => {
  it("lists changed fields first", () => {
    expect(auditDiff({ name: "A", role: "MEMBER" }, { name: "A", role: "ADMIN", extra: 1 })).toEqual([
      { key: "role", before: "MEMBER", after: "ADMIN", changed: true },
      { key: "extra", before: null, after: "1", changed: true },
      { key: "name", before: "A", after: "A", changed: false },
    ]);
    expect(auditDiff(null, null)).toEqual([]);
  });

  it("finds the tickets an entry concerns", () => {
    expect(auditTicketIds({ entityType: "TASK", entityId: "t1", afterState: null })).toEqual(["t1"]);
    expect(auditTicketIds({ entityType: "REQUEST", entityId: "r", afterState: { resourceIds: { taskId: "t2" } } })).toEqual(["t2"]);
    expect(auditTicketIds({ entityType: "BOARD", entityId: "b", afterState: { taskIds: ["t3", "t4"] } })).toEqual(["t3", "t4"]);
    expect(auditTicketIds({ entityType: "BOARD", entityId: "b", afterState: null })).toEqual([]);
  });
});

describe("drill-downs", () => {
  const window = scope().window;

  it("sends the metric with the filters of the shown summary", () => {
    expect(drilldownFilters({ metric: "lead", title: "" }, scope({ userId: "u1", epicId: "e1", allocation: "split" }))).toEqual({
      metric: "lead", ...window, userId: "u1", epicId: "e1", allocationPolicy: "split",
    });
  });

  it("narrows to a user, unassigned work, a period or a column", () => {
    expect(drilldownFilters({ metric: "completed", title: "", userId: "u2" }, scope({ userId: "u1" }))).toEqual({ metric: "completed", ...window, userId: "u2" });
    expect(drilldownFilters({ metric: "completed", title: "", userId: null }, scope({ userId: "u1" }))).toEqual({ metric: "completed", ...window, unassigned: true });
    expect(drilldownFilters({ metric: "completed", title: "", period: { start: "a", end: "b" } }, scope())).toEqual({ metric: "completed", ...window, periodStart: "a", periodEnd: "b" });
    expect(drilldownFilters({ metric: "wip", title: "", listId: "l1" }, scope())).toEqual({ metric: "wip", ...window, listId: "l1" });
  });
});

describe("requestJson", () => {
  it("keeps the request ID of a failed call", async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ message: "nope" }), { status: 500, headers: { "x-request-id": "abc" } }));
    const error = await requestJson("/api/audit-events", {}, fetchImpl).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ObservabilityRequestError);
    expect(error).toMatchObject({ status: 500, requestId: "abc", detail: "nope" });
  });
});
