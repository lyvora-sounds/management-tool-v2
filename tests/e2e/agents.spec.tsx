import { expect, test, type Page } from "@playwright/experimental-ct-react";
import { AssigneeWithAgentsStory, BoardAgentsStory, TaskAgentRunsStory } from "./stories";

// apiFetch waits up to 3 s for Clerk's browser SDK, which the harness does not load, before its first call.
const FIRST_CALL = { timeout: 10_000 };
const cors = { "access-control-allow-origin": "*", "access-control-allow-methods": "*", "access-control-allow-headers": "*" };

const agent = (over = {}) => ({ id: "a1", name: "Claude", kind: "claude", userId: "ua1", role: "member", tokenPrefix: "kiki_abcdefg", activeRuns: 0, createdAt: "2026-12-18T10:00:00.000Z", ...over });
const activity = (id: string, type: string, text: string) => ({ id, type, text, commentId: null, createdAt: "2026-12-18T10:00:00.000Z" });
const run = (over = {}) => ({
  id: "r1", taskId: "task-1", status: "in_progress", agent: { id: "a1", name: "Claude", kind: "claude" }, startedById: "u1",
  createdAt: "2026-12-18T10:00:00.000Z", lastActivityAt: "2026-12-18T10:01:00.000Z", endedAt: null,
  activities: [activity("x1", "prompt", "Work on ticket KI-00007: Fix it"), activity("x2", "thought", "Reading the ticket")], ...over,
});

/** The API behind the screens. `calls` records what the person's clicks sent. */
async function api(page: Page, state: { agents?: unknown[]; runs?: unknown[] }, calls: string[] = [], extra: { createStatus?: number } = {}) {
  await page.route("https://api.test/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    calls.push(`${request.method()} ${url.pathname}`);
    const json = (body: unknown, status = 200) => route.fulfill({ status, json: body, headers: cors });
    if (url.pathname === "/v1/boards/b1/agents" && request.method() === "GET") return json(state.agents ?? []);
    if (url.pathname === "/v1/boards/b1/agents" && request.method() === "POST") {
      calls.push(`body ${request.postData()}`);
      if (extra.createStatus && extra.createStatus !== 201) return json({ error: "conflict", message: "That name is already used by someone on this board" }, extra.createStatus);
      return json({ agent: agent({ name: "Cursor", kind: "cursor", userId: "ua2", id: "a2" }), token: "kiki_the-secret-token" }, 201);
    }
    if (url.pathname.startsWith("/v1/agents/")) return json({ success: true });
    if (url.pathname === "/v1/tasks/task-1/runs") return json(state.runs ?? []);
    if (url.pathname.endsWith("/stop")) {
      state.runs = (state.runs ?? []).map((r) => ({ ...(r as object), status: "stopped" }));
      return json({ status: "stopped" });
    }
    if (url.pathname.endsWith("/reply")) {
      calls.push(`body ${request.postData()}`);
      state.runs = (state.runs ?? []).map((r) => ({ ...(r as object), status: "in_progress" }));
      return json({ success: true });
    }
    return json({}, 404);
  });
}

test.describe("the ticket's agent work", () => {
  test("shows nothing when no agent has worked on the ticket", async ({ mount, page }) => {
    const calls: string[] = [];
    await api(page, { runs: [] }, calls);
    await mount(<TaskAgentRunsStory />);
    await expect.poll(() => calls.length, FIRST_CALL).toBeGreaterThan(0);
    await expect(page.getByTestId("task-agent-runs")).toHaveCount(0);
  });

  test("a run in progress: who is working, the steps it reported (not the prompt), and a Stop button", async ({ mount, page }) => {
    await api(page, { runs: [run()] });
    await mount(<TaskAgentRunsStory />);
    await expect(page.getByTestId("agent-run-status")).toContainText("Claude is working", FIRST_CALL);
    await expect(page.getByTestId("agent-run-steps")).toContainText("Reading the ticket");
    await expect(page.getByTestId("agent-run-steps")).not.toContainText("Work on ticket");
    await expect(page.getByRole("button", { name: "Stop" })).toBeVisible();
  });

  test("a run nobody has taken tells the person what to say to their AI", async ({ mount, page }) => {
    await api(page, { runs: [run({ status: "created", activities: [activity("x1", "prompt", "Work")] })] });
    await mount(<TaskAgentRunsStory />);
    await expect(page.getByTestId("agent-run-status")).toContainText("Waiting for Claude to take it", FIRST_CALL);
    await expect(page.getByTestId("agent-run-start-hint")).toContainText("list_my_runs");
  });

  test("a run that went quiet says so", async ({ mount, page }) => {
    await api(page, { runs: [run({ status: "stale" })] });
    await mount(<TaskAgentRunsStory />);
    await expect(page.getByTestId("agent-run-status")).toContainText("has not answered for 5 minutes", FIRST_CALL);
  });

  test("stopping asks the API and shows the run as stopped", async ({ mount, page }) => {
    const calls: string[] = [];
    await api(page, { runs: [run()] }, calls);
    await mount(<TaskAgentRunsStory />);
    await page.getByRole("button", { name: "Stop" }).click({ timeout: 10_000 });
    await expect(page.getByTestId("agent-run-status")).toHaveAttribute("data-status", "stopped");
    expect(calls).toContain("POST /v1/runs/r1/stop");
    await expect(page.getByRole("button", { name: "Stop" })).toHaveCount(0);
  });

  test("a question: the person answers it, and the run goes on", async ({ mount, page }) => {
    const calls: string[] = [];
    await api(page, { runs: [run({ status: "awaiting", activities: [activity("x1", "prompt", "Work"), activity("x2", "elicitation", "Which database?")] })] }, calls);
    await mount(<TaskAgentRunsStory />);
    await expect(page.getByTestId("agent-run-status")).toContainText("waiting for your answer", FIRST_CALL);
    await expect(page.getByTestId("agent-run-steps")).toContainText("Which database?");
    await page.getByLabel("Answer Claude").fill("Postgres");
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.getByTestId("agent-run-status")).toHaveAttribute("data-status", "in_progress");
    expect(calls).toContain("POST /v1/runs/r1/reply");
    expect(calls).toContain(`body ${JSON.stringify({ text: "Postgres" })}`);
    await expect(page.getByTestId("agent-run-reply")).toHaveCount(0);
  });

  test("a viewer can watch: no Stop, no answer box", async ({ mount, page }) => {
    await api(page, { runs: [run({ status: "awaiting" })] });
    await mount(<TaskAgentRunsStory canEdit={false} />);
    await expect(page.getByTestId("agent-run-status")).toBeVisible(FIRST_CALL);
    await expect(page.getByRole("button", { name: "Stop" })).toHaveCount(0);
    await expect(page.getByTestId("agent-run-reply")).toHaveCount(0);
  });

  test("a finished run is shown with its steps folded, and they open on request", async ({ mount, page }) => {
    await api(page, { runs: [run({ status: "completed", endedAt: "2026-12-18T10:05:00.000Z", activities: [activity("x1", "prompt", "Work"), activity("x2", "response", "PR #12 is open")] })] });
    await mount(<TaskAgentRunsStory />);
    await expect(page.getByTestId("agent-run-status")).toContainText("Claude finished", FIRST_CALL);
    await expect(page.getByTestId("agent-run-steps")).toHaveCount(0);
    await page.getByRole("button", { name: /Show steps/ }).click();
    await expect(page.getByTestId("agent-run-steps")).toContainText("PR #12 is open");
  });
});

test.describe("the agents of a board", () => {
  test("lists them with their kind and active runs", async ({ mount, page }) => {
    await api(page, { agents: [agent({ activeRuns: 2 }), agent({ id: "a2", name: "Cursor", kind: "cursor", userId: "ua2", role: "viewer" })] });
    await mount(<BoardAgentsStory />);
    const rows = page.getByTestId("agent-row");
    await expect(rows).toHaveCount(2, FIRST_CALL);
    await expect(rows.nth(0)).toContainText("Claude");
    await expect(rows.nth(0)).toContainText("2 active runs");
    await expect(rows.nth(1)).toContainText("No active runs");
  });

  test("says so when there are none", async ({ mount, page }) => {
    await api(page, { agents: [] });
    await mount(<BoardAgentsStory />);
    await expect(page.getByText("No agents on this board yet.")).toBeVisible(FIRST_CALL);
  });

  test("adding one shows the credential once, with the address and what to tell the AI", async ({ mount, page }) => {
    const calls: string[] = [];
    await api(page, { agents: [] }, calls);
    await mount(<BoardAgentsStory />);
    // Buttons inside the dialog are pressed with the keyboard: the harness's overlay swallows pointer clicks.
    await page.getByRole("button", { name: "Add an agent" }).press("Enter", { timeout: 10_000 });
    await page.getByLabel("Name").fill("Cursor");
    await page.getByRole("button", { name: "Add agent" }).press("Enter");
    await expect(page.getByTestId("agent-created")).toContainText("Cursor is ready");
    await expect(page.getByTestId("agent-token")).toHaveText("kiki_the-secret-token");
    await expect(page.getByTestId("agent-endpoint")).toContainText("/api/mcp/board/b1");
    await expect(page.getByTestId("agent-prompt")).toContainText("list_my_runs");
    expect(calls.find((c) => c.startsWith("body "))).toContain('"name":"Cursor"');
    await page.getByRole("button", { name: "Done" }).press("Enter");
    await expect(page.getByTestId("agent-token")).toHaveCount(0);
  });

  test("a name someone already has is explained, and the credential is not shown", async ({ mount, page }) => {
    await api(page, { agents: [] }, [], { createStatus: 409 });
    await mount(<BoardAgentsStory />);
    await page.getByRole("button", { name: "Add an agent" }).press("Enter", { timeout: 10_000 });
    await page.getByLabel("Name").fill("Ana");
    await page.getByRole("button", { name: "Add agent" }).press("Enter");
    await expect(page.getByText("Someone on this board already has that name.")).toBeVisible();
    await expect(page.getByTestId("agent-created")).toHaveCount(0);
  });

  test("removing asks first and says what happens", async ({ mount, page }) => {
    const calls: string[] = [];
    await api(page, { agents: [agent()] }, calls);
    await mount(<BoardAgentsStory />);
    await page.getByRole("button", { name: "Remove: Claude" }).press("Enter", { timeout: 10_000 });
    await expect(page.getByTestId("confirm-dialog")).toContainText("Its credential stops working");
    expect(calls).not.toContain("DELETE /v1/agents/a1");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await expect.poll(() => calls.includes("DELETE /v1/agents/a1")).toBe(true);
  });

  test("someone who cannot manage the board sees the agents but no controls", async ({ mount, page }) => {
    await api(page, { agents: [agent()] });
    await mount(<BoardAgentsStory canManage={false} />);
    await expect(page.getByTestId("agent-row")).toHaveCount(1, FIRST_CALL);
    await expect(page.getByRole("button", { name: "Add an agent" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Remove: Claude" })).toHaveCount(0);
  });
});

test.describe("the assignee picker", () => {
  test("lists the agents in their own group, apart from people", async ({ mount, page }) => {
    await api(page, { agents: [agent()] });
    await mount(<AssigneeWithAgentsStory />);
    await page.getByRole("button", { name: "Assign" }).click({ timeout: 10_000 });
    await expect(page.getByTestId("assignee-agents-heading")).toHaveText("Agents", FIRST_CALL);
    await expect(page.getByRole("button", { name: /Claude/ })).toContainText("Agent");
    await expect(page.getByRole("button", { name: /Ana/ })).toBeVisible();
  });

  test("without agents there is no group", async ({ mount, page }) => {
    const calls: string[] = [];
    await api(page, { agents: [] }, calls);
    await mount(<AssigneeWithAgentsStory />);
    await expect.poll(() => calls.length, FIRST_CALL).toBeGreaterThan(0);
    await page.getByRole("button", { name: "Assign" }).click();
    await expect(page.getByTestId("assignee-agents-heading")).toHaveCount(0);
  });

  test("an agent that has the ticket is marked as one", async ({ mount, page }) => {
    await api(page, { agents: [agent()] });
    await mount(<AssigneeWithAgentsStory assigneeId="ua1" />);
    await expect(page.getByRole("button", { name: "Assigned" })).toBeVisible(FIRST_CALL);
  });
});
