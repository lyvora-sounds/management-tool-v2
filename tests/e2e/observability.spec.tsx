import { expect, test, type Page } from "@playwright/experimental-ct-react";
import { ObservabilityStory } from "./stories";

const cors = { "access-control-allow-origin": "*", "access-control-expose-headers": "x-request-id" };
const DAY = 86_400_000;
const HOUR = 3_600_000;
const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString();

const duration = (median: number, sampleSize = 8) => ({ averageMs: median * 1.2, medianMs: median, p85Ms: median * 1.8, sampleSize });
const totals = (achieved: number) => ({ plannedPoints: 60, achievedPoints: achieved, remainingPoints: 60 - achieved, completionRate: Math.round((achieved / 60) * 100), totalTasks: 14, completedTasks: 6 });

function metrics() {
  const points = [5, 9, 4, 12, 8];
  let cumulative = 0;
  const buckets = points.map((p, i) => {
    cumulative += p;
    const start = ago(28 - i * 7);
    return { periodKey: start.slice(0, 10), periodStart: start, periodEnd: ago(21 - i * 7), achievedPoints: p, completedTasks: 1, cumulativePoints: cumulative, remainingPoints: 60 - cumulative, byUser: [] };
  });
  const list = (listId: string, listTitle: string, order: number, stage: string) => ({ listId, listTitle, order, stage: null, effectiveStage: stage });
  return {
    boardId: "b1",
    dateRange: { startDate: ago(30), endDate: ago(0) },
    totals: totals(38),
    achievedByUser: [
      { userId: "u2", userName: "Ben Cruz", userEmail: "ben@example.com", achievedPoints: 11, completedTasks: 2, buckets: [] },
      { userId: "u1", userName: "Ana Ruiz", userEmail: "ana@example.com", achievedPoints: 18, completedTasks: 2, buckets: [] },
      { userId: "u3", userName: "Cara Lim", userEmail: "cara@example.com", achievedPoints: 6, completedTasks: 1, buckets: [] },
      { userId: null, userName: "Unassigned", userEmail: null, achievedPoints: 3, completedTasks: 1, buckets: [] },
    ],
    velocity: { interval: "week", totalPlannedPoints: 60, totalAchievedPoints: 38, totalCompletedTasks: 6, buckets },
    cycleAndLeadTime: {
      leadTime: duration(6 * DAY),
      cycleTime: duration(30 * HOUR, 7),
      dwellByList: [
        { listId: "l1", listTitle: "Backlog", transitionCount: 9, averageDwellMs: 5 * DAY, medianDwellMs: 4 * DAY, p85DwellMs: 8 * DAY, totalDwellMs: 45 * DAY, isBottleneck: false, stage: "backlog", order: 0 },
        { listId: "l2", listTitle: "In progress", transitionCount: 8, averageDwellMs: 20 * HOUR, medianDwellMs: 18 * HOUR, p85DwellMs: 30 * HOUR, totalDwellMs: 160 * HOUR, isBottleneck: false, stage: "active", order: 1 },
        { listId: "l3", listTitle: "Review", transitionCount: 6, averageDwellMs: 30 * HOUR, medianDwellMs: 26 * HOUR, p85DwellMs: 40 * HOUR, totalDwellMs: 180 * HOUR, isBottleneck: true, stage: "active", order: 2 },
      ],
      bottleneckListId: "l3",
      bottleneckListTitle: "Review",
      bottleneckMinSampleSize: 3,
      workInProgress: {
        asOf: ago(0),
        lists: [
          { listId: "l1", listTitle: "Backlog", stage: "backlog", order: 0, taskCount: 2, averageAgeMs: 8 * DAY, medianAgeMs: 8 * DAY, maxAgeMs: 10 * DAY, tasks: [{ taskId: "t1", taskTitle: "Checkout flow", enteredAt: ago(10), ageMs: 10 * DAY }, { taskId: "t2", taskTitle: "Invoice export", enteredAt: ago(6), ageMs: 6 * DAY }] },
          { listId: "l2", listTitle: "In progress", stage: "active", order: 1, taskCount: 2, averageAgeMs: 2 * DAY, medianAgeMs: 2 * DAY, maxAgeMs: 3 * DAY, tasks: [{ taskId: "t3", taskTitle: "Login redirect", enteredAt: ago(3), ageMs: 3 * DAY }, { taskId: "t4", taskTitle: "Search filters", enteredAt: ago(1), ageMs: DAY }] },
          { listId: "l3", listTitle: "Review", stage: "active", order: 2, taskCount: 1, averageAgeMs: 20 * HOUR, medianAgeMs: 20 * HOUR, maxAgeMs: 20 * HOUR, tasks: [{ taskId: "t5", taskTitle: "Mobile layout", enteredAt: ago(1), ageMs: 20 * HOUR }] },
        ],
      },
    },
    coverage: { mayBeIncomplete: false, legacyThrough: null },
    epicId: null,
    previousPeriod: { dateRange: { startDate: ago(60), endDate: ago(30) }, totals: totals(30), leadTime: duration(7 * DAY), cycleTime: duration(26 * HOUR), bottleneck: { listId: "l3", listTitle: "Review", medianDwellMs: 20 * HOUR, p85DwellMs: 30 * HOUR, sampleSize: 5 } },
    burndown: {
      startAt: ago(30),
      endAt: ago(0),
      plannedPoints: 60,
      plannedTasks: 14,
      points: [
        { periodKey: null, at: ago(30), remainingPoints: 60, idealPoints: 60, remainingTasks: 14, cumulativePoints: 0 },
        ...buckets.map((b, i) => ({ periodKey: b.periodKey, at: ago(Math.max(0, 21 - i * 7)), remainingPoints: b.remainingPoints, idealPoints: 60 - (i + 1) * 12, remainingTasks: 13 - i, cumulativePoints: b.cumulativePoints })),
      ],
    },
    listStages: [list("l1", "Backlog", 0, "backlog"), list("l2", "In progress", 1, "active"), list("l3", "Review", 2, "active"), list("l4", "Done", 3, "done")],
  };
}

const transition = (id: string, taskId: string, title: string, days: number, patch: Record<string, unknown> = {}) => ({
  id, taskId, taskTitle: title, boardId: "b1", fromListId: "l3", fromListTitle: "Review", toListId: "l4", toListTitle: "Done",
  movedById: "u1", movedByName: "Ana Ruiz", assigneeIdAtMove: "u1", assigneeNameAtMove: "Ana Ruiz", storyPointsAtMove: 5,
  completedAfterMove: true, durationMs: 26 * HOUR, transitionedAt: ago(days), kind: "moved", source: "ui", requestId: `req-${id}`,
  mcpChangeId: null, ticketKey: `KI-0000${taskId.slice(1)}`, collaboratorIdsAtMove: [], mcpTokenId: null, ...patch,
});

const transitions = [
  transition("a", "t6", "Email digest", 2),
  transition("b", "t7", "Audit trail", 4, { source: "mcp", movedById: "u2", movedByName: "Ben Cruz", assigneeIdAtMove: "u2", assigneeNameAtMove: "Ben Cruz" }),
  transition("c", "t8", "Onboarding tour", 6, { kind: "completed", fromListId: "l4", fromListTitle: "Done", durationMs: null, source: "kiki" }),
  transition("d", "t3", "Login redirect", 3, { fromListId: "l1", fromListTitle: "Backlog", toListId: "l2", toListTitle: "In progress", completedAfterMove: false, assigneeIdAtMove: null, assigneeNameAtMove: null }),
  transition("e", "t1", "Checkout flow", 10, { kind: "created", fromListId: null, fromListTitle: null, toListId: "l1", toListTitle: "Backlog", completedAfterMove: false, durationMs: null }),
];

const auditLog = (id: string, patch: Record<string, unknown> = {}) => ({
  id, boardId: "b1", organizationId: "o1", actorId: "u1", actorEmail: "ana@example.com", actorName: "Ana Ruiz", ipAddress: "203.0.113.10",
  userAgent: "Mozilla/5.0 Test", action: "ROLE_CHANGED", actionLabel: "Role changed", category: "membership", severity: "high",
  entityType: "BOARD_MEMBER", entityId: "u2", entityName: "Ben Cruz", beforeState: { role: "MEMBER" }, afterState: { role: "ADMIN" },
  createdAt: ago(1), requestId: `req-${id}`, source: "ui", mcpTokenId: null, ...patch,
});

const drillTicket = (taskId: string, title: string | null, points: number) => ({ taskId, title, ticketKey: `KI-0000${taskId.slice(1)}`, at: ago(2), points, durationMs: null });

async function mockApi(page: Page, options: { failMetrics?: boolean; noVelocity?: boolean } = {}) {
  const calls: { method: string; url: URL; body: unknown; requestId: string | undefined }[] = [];
  let failMetrics = options.failMetrics ?? false;
  await page.route("https://api.test/v1/**", (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "*", "access-control-allow-headers": "*" } });
    const url = new URL(request.url());
    const requestId = request.headers()["x-request-id"];
    calls.push({ method: request.method(), url, body: request.postData() ? request.postDataJSON() : null, requestId });
    const headers = { ...cors, "x-request-id": requestId ?? "" };
    const ok = (json: unknown) => route.fulfill({ json, headers });
    if (url.pathname.endsWith("/metrics")) {
      if (failMetrics) return route.fulfill({ status: 500, json: { error: "internal", message: "boom" }, headers });
      const summary = metrics();
      if (options.noVelocity) summary.velocity.buckets = [];
      return ok({ ...summary, epicId: url.searchParams.get("epicId") });
    }
    if (url.pathname.endsWith("/metrics/tickets")) {
      const metric = url.searchParams.get("metric");
      if (url.searchParams.get("cursor")) return ok({ metric, total: 2, tickets: [drillTicket("t9", null, 3)], nextCursor: null });
      return ok({ metric, total: 2, tickets: [drillTicket("t6", "Email digest", 5)], nextCursor: "1" });
    }
    if (url.pathname.endsWith("/state-history")) {
      if (url.searchParams.get("cursor")) return ok({ transitions: [transition("z", "t5", "Mobile layout", 20)], nextCursor: null, hasMore: false, total: 240 });
      if (url.searchParams.get("search") === "broad") return route.fulfill({ status: 400, json: { error: "invalid_request", message: "This filter matches more than 10000 tickets or people." }, headers });
      return ok({ transitions, nextCursor: "next", hasMore: true, total: 240 });
    }
    if (url.pathname.endsWith("/audit-logs")) {
      return ok({ boardId: "b1", auditLogs: [auditLog("x"), auditLog("y", { action: "TICKET_SHARE_ENABLED", actionLabel: "Public ticket link enabled", entityType: "TASK", entityId: "t6", entityName: "Email digest" }), auditLog("w", { action: "LIST_STAGE_CHANGED", actionLabel: "List stage changed", category: "data", severity: "medium", entityType: "LIST", entityId: "l3", entityName: "Review", beforeState: { stage: null, effectiveStage: "active" }, afterState: { stage: "done", effectiveStage: "done" } })], nextCursor: null, hasMore: false, total: 3 });
    }
    if (url.pathname === "/v1/audit-events") return ok({ events: [{ action: "ROLE_CHANGED", category: "membership", severity: "high", label: "Role changed", routine: false }] });
    if (url.pathname.endsWith("/observability/export")) {
      return ok({
        filename: "export.csv", contentType: "text/csv", content: "id\n1",
        manifest: { schemaVersion: "v2", boardId: "b1", format: "csv", dataset: "transitions", exportedAt: ago(0), exportedBy: { id: "u1", email: "ana@example.com" }, requestId, filters: { auditLogs: { search: "digest", epicId: "e1", includeRoutine: false } }, rowCounts: { transitions: 240, auditLogs: 0, total: 240 }, includesAuditLogs: false, checksum: { algorithm: "sha256", value: "abc123" } },
      });
    }
    if (url.pathname.endsWith("/stage")) return ok({ id: "l3", stage: "done", effectiveStage: "done" });
    return route.fulfill({ status: 404, json: {}, headers });
  });
  return { calls, recover: () => { failMetrics = false; } };
}

const paths = (calls: { url: URL }[]) => calls.map((c) => c.url.pathname);

test("an admin sees delivery metrics, drills into tickets and sets a column stage", async ({ mount, page }) => {
  const { calls } = await mockApi(page);
  await mount(<ObservabilityStory />);
  await expect(page.getByTestId("kpi-points")).toContainText("38");
  await expect(page.getByTestId("kpi-points")).toContainText("+27% vs previous period");
  await expect(page.getByTestId("kpi-lead")).toContainText("6 d");
  await expect(page.getByTestId("kpi-lead")).toContainText("8 samples");
  await expect(page.getByTestId("kpi-bottleneck")).toContainText("+30% vs previous period");
  await expect(page.getByTestId("user-contribution").first()).toContainText("Ana Ruiz");
  expect(paths(calls)).toEqual(["/v1/boards/b1/metrics"]);
  expect(calls[0]!.requestId).toMatch(/^[0-9a-f-]{36}$/);

  await page.getByTestId("user-contribution").first().click();
  const dialog = page.getByTestId("observability-drilldown");
  await expect(dialog).toContainText("Email digest");
  await expect(dialog).toContainText("2 tickets");
  const drill = calls.find((c) => c.url.pathname.endsWith("/metrics/tickets"))!.url.searchParams;
  expect(drill.get("metric")).toBe("completed");
  expect(drill.get("userId")).toBe("u1");
  await page.getByTestId("drilldown-load-more").press("Enter");
  await expect(dialog).toContainText("Deleted ticket");
  await dialog.getByRole("button", { name: /Email digest/ }).press("Enter");
  await expect.poll(() => page.evaluate(() => (window as Window & { __nav?: string }).__nav)).toContain("taskId=t6");

  await page.getByRole("combobox", { name: "Stage of Review" }).click();
  await page.getByRole("option", { name: "Done", exact: true }).click();
  await expect.poll(() => calls.find((c) => c.method === "PUT")?.body).toEqual({ stage: "done" });
});

test("filters go to the API and the URL", async ({ mount, page }) => {
  const { calls } = await mockApi(page);
  await mount(<ObservabilityStory />);
  await page.getByRole("combobox", { name: "Filter by epic" }).click();
  await page.getByRole("option", { name: "Launch" }).click();
  await page.getByRole("combobox", { name: "Points allocation" }).click();
  await page.getByRole("option", { name: "Split with collaborators" }).click();
  await expect.poll(() => calls.at(-1)?.url.searchParams.get("allocationPolicy")).toBe("split");
  expect(calls.at(-1)?.url.searchParams.get("epicId")).toBe("e1");
  await page.getByRole("button", { name: "Custom" }).click();
  await expect(page.getByRole("button", { name: "Start date" })).toBeVisible();
  const search = await page.evaluate(() => window.location.search);
  expect(search).toContain("obsEpic=e1");
  expect(search).toContain("obsAllocation=split");
  expect(search).toContain("obsRange=custom");
});

test("the audit section paginates, searches and loads security logs only when opened", async ({ mount, page }) => {
  const { calls } = await mockApi(page);
  await mount(<ObservabilityStory />);
  await page.getByTestId("section-audit").click();
  await expect(page.getByTestId("tab-transitions")).toHaveText("State Transitions (240)");
  await expect(page.getByTestId("transitions-table")).toContainText("Moved by");
  expect(paths(calls).some((p) => p.endsWith("/audit-logs"))).toBe(false);

  await page.getByTestId("load-more").click();
  await expect(page.getByTestId("transitions-table")).toContainText("Mobile layout");

  await page.getByRole("searchbox", { name: "Search the log" }).fill("digest");
  await expect.poll(() => calls.at(-1)?.url.searchParams.get("search")).toBe("digest");

  await page.getByRole("combobox", { name: "Filter by epic" }).click();
  await page.getByRole("option", { name: "Launch" }).click();
  await expect.poll(() => calls.at(-1)?.url.searchParams.get("epicId")).toBe("e1");

  await page.getByTestId("tab-security").click();
  await expect(page.getByTestId("tab-security")).toHaveText("Security Audit (3)");
  expect(calls.find((c) => c.url.pathname.endsWith("/audit-logs"))?.url.searchParams.get("epicId")).toBe("e1");
  await page.getByRole("button", { name: "Details for Column stage changed" }).click();
  await expect(page.getByTestId("audit-details")).toContainText("Auto");
  await expect(page.getByTestId("audit-details")).toContainText("Done");
  await page.getByRole("button", { name: "Details for Role changed" }).click();
  const details = page.getByTestId("audit-details");
  await expect(details).toContainText("MEMBER");
  await expect(details).toContainText("ADMIN");
  await expect(details).toContainText("req-x");
  await expect(details).toContainText("Mozilla/5.0 Test");

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV" }).click();
  expect((await download).suggestedFilename()).toBe("export.csv");
  expect(calls.find((c) => c.method === "POST")?.body).toMatchObject({ format: "csv", dataset: "audit-logs", search: "digest", epicId: "e1" });
  const manifest = page.getByTestId("export-manifest");
  await expect(manifest).toContainText("abc123");
  await expect(manifest).toContainText("Filter by epic: Launch");
  await expect(manifest).toContainText("Routine events excluded");
});

test("a member sees no security audit or stage controls", async ({ mount, page }) => {
  const { calls } = await mockApi(page, {});
  await mount(<ObservabilityStory canManage={false} />);
  await expect(page.getByTestId("kpi-points")).toBeVisible();
  await expect(page.getByTestId("list-stages")).toHaveCount(0);
  await page.getByTestId("section-audit").click();
  await expect(page.getByTestId("transitions-table")).toBeVisible();
  await expect(page.getByTestId("tab-security")).toHaveCount(0);
  expect(paths(calls).some((p) => p.endsWith("/audit-logs") || p.endsWith("/audit-events"))).toBe(false);
});

test("a failed load shows the request ID and retries", async ({ mount, page }) => {
  const { calls, recover } = await mockApi(page, { failMetrics: true });
  await mount(<ObservabilityStory />);
  const error = page.getByTestId("observability-error");
  await expect(error).toBeVisible();
  await expect(error).toContainText(`Request ID: ${calls[0]!.requestId}`);
  recover();
  await error.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByTestId("kpi-points")).toBeVisible();
  await expect(error).toHaveCount(0);
});

test("burndown points without velocity open the planned tickets", async ({ mount, page }) => {
  const { calls } = await mockApi(page, { noVelocity: true });
  await mount(<ObservabilityStory />);
  await page.getByTestId("burndown-point").nth(1).press("Enter");
  await expect(page.getByTestId("observability-drilldown")).toContainText("Planned tickets");
  await expect.poll(() => calls.find((c) => c.url.pathname.endsWith("/metrics/tickets"))?.url.searchParams.get("metric")).toBe("planned");
});

test("a rejected history filter shows why", async ({ mount, page }) => {
  await mockApi(page);
  await mount(<ObservabilityStory />);
  await page.getByTestId("section-audit").click();
  await page.getByRole("searchbox", { name: "Search the log" }).fill("broad");
  const error = page.getByTestId("observability-error");
  await expect(error).toContainText("Try a narrower search or filter.");
  await expect(error).toContainText("more than 10000 tickets");
});
