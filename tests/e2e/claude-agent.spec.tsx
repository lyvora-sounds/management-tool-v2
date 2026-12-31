import { expect, test, type Page } from "@playwright/experimental-ct-react";
import { ClaudeAgentSettingsStory, ClaudeAssigneeStory, ClaudeInstructionsStory, ClaudeThreadStory } from "./stories";

// apiFetch waits up to 3 s for Clerk's browser SDK, which the harness does not load, before its first call.
const FIRST_CALL = { timeout: 10_000 };
const cors = { "access-control-allow-origin": "*", "access-control-allow-methods": "*", "access-control-allow-headers": "*" };

const available = {
  available: true, reason: null, keyMode: "organization", keySource: "organization", model: "claude-haiku-5-5", perRunBudgetCents: 50,
  repository: { name: "acme/web", branch: "main" }, claudeUser: { id: "claude1", name: "Claude" },
};
const unavailable = { ...available, available: false, reason: "disabled", claudeUser: null };
const step = (id: string, kind: string, title: string, over = {}) => ({ id, kind, title, detail: null, isError: false, createdAt: "2026-12-21T10:00:00.000Z", ...over });
const run = (over = {}) => ({
  id: "r1", taskId: "t1", status: "running", instruction: "", model: "claude-haiku-5-5", keySource: "organization", budgetCents: 50, costCents: 1,
  error: null, branch: "KI-1-x", prUrl: null, prError: null, summary: null, startedBy: { id: "u1", name: "Ana" },
  createdAt: "2026-12-21T10:00:00.000Z", finishedAt: null, steps: [], files: [], proposals: [], ...over,
});

type Calls = { method: string; path: string; body: unknown }[];

async function api(page: Page, handlers: Record<string, (body: unknown, method: string) => unknown>): Promise<Calls> {
  const calls: Calls = [];
  await page.route("https://api.test/v1/**", (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    const body = request.postData() ? JSON.parse(request.postData()!) : null;
    calls.push({ method: request.method(), path, body });
    const handler = handlers[`${request.method()} ${path}`];
    if (!handler) return route.fulfill({ json: {}, headers: cors });
    const answer = handler(body, request.method());
    return answer && typeof answer === "object" && "__status" in (answer as object)
      ? route.fulfill({ status: (answer as { __status: number }).__status, json: (answer as { json: unknown }).json, headers: cors })
      : route.fulfill({ json: answer, headers: cors });
  });
  return calls;
}

const claudeUser = { name: "Claude", email: "claude@agent.kikiboard.local", isAgent: true };
const done = [step("p", "user", "Work on this ticket. Branch: secret prompt"), step("s1", "message", "Reading the ticket"), step("s2", "command", "git push -u origin KI-1-x"), step("s3", "result", "remote: created", { detail: "remote: created branch" }), step("s4", "message", "Pushed the **branch**")];
/** The thread's calls: comments, history, whether Claude can be used and its runs. */
const thread = (runs: () => unknown[], comments: () => unknown[] = () => [], over = {}) => ({
  "GET /v1/boards/b1/claude-agent": () => available,
  "GET /v1/tasks/t1/claude-runs": () => ({ runs: runs() }),
  "GET /v1/tasks/t1/comments": () => comments(),
  "GET /v1/tasks/t1/activity": () => ({ entries: [], nextCursor: null }),
  ...over,
});

test("there is one place to write: @Claude in a comment says what will happen and puts it to work", async ({ mount, page }) => {
  let runs: unknown[] = [];
  const calls = await api(page, thread(() => runs, () => [], {
    "POST /v1/tasks/t1/comments": (body: unknown) => {
      runs = [run({ steps: [step("s1", "command", "git status")] })];
      return { id: "c1", content: (body as { content: string }).content, createdAt: new Date().toISOString(), user: { name: "Ana", email: "ana@example.com" } };
    },
  }));
  await mount(<ClaudeThreadStory />);
  await expect(page.getByRole("button", { name: "Ask Claude" })).toBeVisible(FIRST_CALL);
  await expect(page.locator("textarea")).toHaveCount(1);
  await expect(page.getByTestId("claude-hint")).toHaveCount(0);
  await page.getByRole("button", { name: "Ask Claude" }).click();
  await expect(page.getByTestId("claude-hint")).toHaveText("Claude will work on acme/web. Up to $0.50.");
  // The focus and the cursor are placed on the next frame.
  await expect(page.locator("textarea")).toBeFocused();
  await page.locator("textarea").pressSequentially("update the README");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByTestId("claude-entry")).toContainText("git status", FIRST_CALL);
  expect(calls.filter((c) => c.method === "POST").map((c) => [c.path, c.body])).toEqual([["/v1/tasks/t1/comments", { content: "@Claude update the README" }]]);
  await expect(page.locator("textarea")).toHaveCount(1);
});

test("while Claude works its steps stay closed: one line says what it is doing, and opening shows them", async ({ mount, page }) => {
  const calls = await api(page, thread(() => [run({ costCents: 3, steps: done.slice(0, 4).concat(step("s5", "command", "cd /workspace/web && pnpm test")) })], () => [], { "POST /v1/claude-runs/r1/stop": () => ({ stopped: true }) }));
  await mount(<ClaudeThreadStory />);
  const entry = page.getByTestId("claude-entry");
  await expect(entry.getByText("pnpm test", { exact: true })).toBeVisible(FIRST_CALL);
  await expect(entry.getByTestId("trace-step")).toHaveCount(0);
  await entry.getByRole("button", { name: /Working/ }).click();
  await expect(entry.getByTestId("trace-step")).toHaveCount(3);
  await expect(entry.getByText("remote: created branch")).toHaveCount(0);
  await entry.getByRole("button", { name: /git push/ }).click();
  await expect(entry.getByText("remote: created branch")).toBeVisible();
  await expect(entry).not.toContainText("secret prompt");
  await entry.getByRole("button", { name: "Stop" }).press("Enter");
  await expect.poll(() => calls.some((c) => c.path === "/v1/claude-runs/r1/stop")).toBe(true);
});

test("a finished run is one entry: the answer, its steps closed and the pull request, without repeating the comment", async ({ mount, page }) => {
  const finishedAt = "2026-12-21T10:05:00.000Z";
  await api(page, thread(
    () => [run({ status: "completed", costCents: 0, finishedAt, prUrl: "https://github.com/acme/web/pull/5", steps: done })],
    () => [{ id: "c9", content: "Pushed the **branch**\n\nPull request: https://github.com/acme/web/pull/5", createdAt: finishedAt, user: claudeUser }],
  ));
  await mount(<ClaudeThreadStory />);
  const entry = page.getByTestId("claude-entry");
  await expect(entry).toHaveCount(1, FIRST_CALL);
  await expect(page.getByText("Pushed the branch")).toHaveCount(1);
  await expect(entry.getByTestId("trace-step")).toHaveCount(0);
  await expect(entry.getByRole("button", { name: "Worked through 2 steps" })).toBeVisible();
  await expect(entry.getByRole("link", { name: "Pull request #5" })).toHaveAttribute("href", "https://github.com/acme/web/pull/5");
  await expect(entry.getByText("< $0.01")).toBeVisible();
});

test("a run that opened no pull request, or failed, says why", async ({ mount, page }) => {
  await api(page, thread(() => [
    run({ id: "r2", status: "failed", error: "The session ended", createdAt: "2026-12-21T11:00:00.000Z", finishedAt: "2026-12-21T11:05:00.000Z" }),
    run({ status: "completed", finishedAt: "2026-12-21T10:05:00.000Z", prError: "the agent did not push the branch KI-1-x", steps: done }),
  ]));
  await mount(<ClaudeThreadStory />);
  await expect(page.getByText("No pull request: the agent did not push the branch KI-1-x")).toBeVisible(FIRST_CALL);
  await expect(page.getByText("The session ended")).toBeVisible();
});

test("where Claude cannot be used it is not offered, and mentioning it says why", async ({ mount, page }) => {
  await api(page, thread(() => [], () => [], { "GET /v1/boards/b1/claude-agent": () => unavailable }));
  await mount(<ClaudeThreadStory />);
  await page.locator("textarea").fill("@Claude help");
  await expect(page.getByTestId("claude-hint")).toHaveText("Claude is off for this organization.", FIRST_CALL);
  await expect(page.getByRole("button", { name: "Ask Claude" })).toHaveCount(0);
});

test("the assignee picker offers Claude and assigns it", async ({ mount, page }) => {
  const calls = await api(page, {
    "GET /v1/boards/b1/claude-agent": () => available,
    "POST /v1/tasks/t1/assignee": () => ({ success: true, assigneeId: "claude1", assignee: null }),
    "GET /v1/tasks/t1/claude-runs": () => ({ runs: [] }),
  });
  await mount(<ClaudeAssigneeStory />);
  await page.getByRole("button", { name: "Assignee: None" }).click(FIRST_CALL);
  await page.getByRole("button", { name: /Claude/ }).click();
  await expect(page.getByTestId("assignee-now")).toHaveText("claude@agent.kikiboard.local");
  expect(calls.find((c) => c.path === "/v1/tasks/t1/assignee")?.body).toEqual({ assigneeId: "claude1" });
});

test("assigning Claude puts the previous assignee back and says why when the API refuses", async ({ mount, page }) => {
  await api(page, {
    "GET /v1/boards/b1/claude-agent": () => available,
    "POST /v1/tasks/t1/assignee": () => ({ __status: 400, json: { error: "invalid_request", message: "The organization has no Anthropic key yet" } }),
  });
  await mount(<ClaudeAssigneeStory />);
  await page.getByRole("button", { name: "Assignee: None" }).click(FIRST_CALL);
  await page.getByRole("button", { name: /Claude/ }).click();
  await expect(page.getByText("The organization has no Anthropic key yet")).toBeVisible(FIRST_CALL);
  await expect(page.getByTestId("assignee-now")).toHaveText("nobody");
});

test("the settings let an owner choose who pays and save the key without ever showing it", async ({ mount, page }) => {
  let settings = { enabled: false, keyMode: "member", model: "claude-haiku-5-5", perRunBudgetCents: 50, hasOrganizationKey: false, keyHint: null as string | null, canManage: true };
  const calls = await api(page, {
    "GET /v1/organizations/o1/claude-agent": () => settings,
    "GET /v1/me/claude-key": () => ({ hasKey: false, keyHint: null }),
    "PUT /v1/organizations/o1/claude-agent": (body) => {
      const input = body as { enabled: boolean; keyMode: "organization" | "member"; key?: string };
      settings = { ...settings, enabled: input.enabled, keyMode: input.keyMode, hasOrganizationKey: Boolean(input.key), keyHint: input.key ? input.key.slice(-4) : null };
      return settings;
    },
  });
  await mount(<ClaudeAgentSettingsStory />);
  await expect(page.getByText("Use Claude in this organization")).toBeVisible(FIRST_CALL);
  await page.getByRole("switch").click();
  await page.getByLabel("One key for the whole organization").check();
  await page.getByLabel("Organization Anthropic key").fill("sk-ant-api03-ABCDEFGHIJKLMNOPQRSTUVWXYZ-1234");
  await page.getByRole("button", { name: "Save", exact: true }).press("Enter");
  await expect(page.getByText("Organization key saved (ends in 1234)")).toBeVisible(FIRST_CALL);
  await expect(page.getByLabel("Organization Anthropic key")).toHaveValue("");
  const put = calls.find((c) => c.method === "PUT")?.body as Record<string, unknown>;
  expect(put).toMatchObject({ enabled: true, keyMode: "organization", model: "claude-haiku-5-5", perRunBudgetCents: 50, key: "sk-ant-api03-ABCDEFGHIJKLMNOPQRSTUVWXYZ-1234" });
  await expect(page.getByText("sk-ant-api03-ABCDEFGHIJKLMNOPQRSTUVWXYZ-1234")).toHaveCount(0);
});

test("a member sees a summary, and brings their own key when each person pays", async ({ mount, page }) => {
  let mine = { hasKey: false, keyHint: null as string | null };
  const calls = await api(page, {
    "GET /v1/organizations/o1/claude-agent": () => ({ enabled: true, keyMode: "member", model: "claude-sonnet-5-5", perRunBudgetCents: 50, hasOrganizationKey: null, keyHint: null, canManage: false }),
    "GET /v1/me/claude-key": () => mine,
    "PUT /v1/me/claude-key": (body) => {
      mine = { hasKey: true, keyHint: (body as { key: string }).key.slice(-4) };
      return mine;
    },
  });
  await mount(<ClaudeAgentSettingsStory />);
  await expect(page.getByText("Claude is on (Claude Sonnet 5.5). Each person uses their own key.")).toBeVisible(FIRST_CALL);
  await expect(page.getByRole("switch")).toHaveCount(0);
  await page.getByLabel("Your Anthropic key").fill("sk-ant-api03-PERSONAL-KEY-0000000000-9876");
  await page.getByRole("button", { name: "Save my key" }).press("Enter");
  await expect(page.getByText("Your key is saved (ends in 9876).")).toBeVisible(FIRST_CALL);
  expect(calls.find((c) => c.method === "PUT")?.body).toEqual({ key: "sk-ant-api03-PERSONAL-KEY-0000000000-9876" });
});

test("the owner chooses who can use Claude", async ({ mount, page }) => {
  const members = [
    { userId: "u1", name: "Ana", email: "ana@example.com", isOwner: true, allowed: true },
    { userId: "u2", name: "Bo", email: "bo@example.com", isOwner: false, allowed: false },
  ];
  const calls = await api(page, {
    "GET /v1/organizations/o1/claude-agent": () => ({ enabled: true, keyMode: "organization", model: "claude-haiku-5-5", perRunBudgetCents: 50, hasOrganizationKey: true, keyHint: "1234", canManage: true, canManageAccess: true }),
    "GET /v1/organizations/o1/claude-agent/access": () => ({ members }),
    "PUT /v1/organizations/o1/claude-agent/access/u2": () => ({ members: [members[0], { ...members[1], allowed: true }] }),
  });
  await mount(<ClaudeAgentSettingsStory />);
  const list = page.getByTestId("claude-access");
  await expect(list.getByText("Owner · always")).toBeVisible(FIRST_CALL);
  await expect(list.getByRole("switch")).toHaveCount(1);
  await list.getByRole("switch", { name: "Let Bo use Claude" }).press("Enter");
  await expect(list.getByRole("switch", { name: "Let Bo use Claude" })).toHaveAttribute("aria-checked", "true", FIRST_CALL);
  expect(calls.find((c) => c.method === "PUT")?.body).toEqual({ allowed: true });
});

test("the files it made are under its answer and open through the ticket's attachments", async ({ mount, page }) => {
  const files = [
    { id: "f1", filename: "budget.xlsx", sizeBytes: 5000, attachmentId: "a1", createdAt: "2026-12-21T10:05:01.000Z" },
    { id: "f2", filename: "old.pdf", sizeBytes: 900, attachmentId: null, createdAt: "2026-12-21T10:05:02.000Z" },
  ];
  const calls = await api(page, thread(() => [run({ status: "completed", branch: null, finishedAt: "2026-12-21T10:05:00.000Z", steps: done, files })]));
  await mount(<ClaudeThreadStory />);
  const list = page.getByTestId("claude-entry").getByRole("list", { name: "Files Claude made" });
  await expect(list.getByRole("button", { name: "old.pdf" })).toBeDisabled(FIRST_CALL);
  await list.getByRole("button", { name: "budget.xlsx" }).click();
  await expect.poll(() => calls.some((c) => c.path === "/v1/tasks/t1/attachments/a1/download")).toBe(true);
});

const readme = { path: "README.md", status: "modified", additions: 2, deletions: 1, patch: "@@ -1,2 +1,3 @@\n # Title\n-old line\n+new line\n+another line" };
const changesOf = (files: unknown[], over = {}) => ({ available: files.length > 0, base: "main", head: "KI-1-x", additions: 2, deletions: 1, truncated: false, totalFiles: files.length, compareUrl: "https://github.com/acme/web/pull/5/files", files, ...over });
const finished = () => [run({ status: "completed", finishedAt: "2026-12-21T10:05:00.000Z", steps: done })];

test("the code it changed is one closed line; opening it shows removed lines in red and added lines in green", async ({ mount, page }) => {
  await api(page, thread(finished, () => [], { "GET /v1/claude-runs/r1/diff": () => changesOf([readme, { path: "logo.png", status: "added", additions: 0, deletions: 0, patch: null }]) }));
  await mount(<ClaudeThreadStory />);
  const changes = page.getByTestId("claude-changes");
  await expect(changes.getByText("2 files changed")).toBeVisible(FIRST_CALL);
  await expect(changes.getByTestId("file-diff")).toHaveCount(0);
  await changes.getByRole("button", { name: /2 files changed/ }).click();
  await expect(changes.getByTestId("file-diff")).toHaveCount(2);
  await changes.getByRole("button", { name: /README.md/ }).click();
  await expect(changes.locator('[data-line="del"]')).toContainText("old line");
  await expect(changes.locator('[data-line="add"]')).toHaveCount(2);
  await changes.getByRole("button", { name: /logo.png/ }).click();
  await expect(changes.getByText("No preview for this file (binary or too large).")).toBeVisible();
  await expect(changes.getByRole("link", { name: "View on GitHub" })).toHaveAttribute("href", "https://github.com/acme/web/pull/5/files");
});

test("no code line when the branch was never pushed", async ({ mount, page }) => {
  const calls = await api(page, thread(finished, () => [], { "GET /v1/claude-runs/r1/diff": () => changesOf([]) }));
  await mount(<ClaudeThreadStory />);
  await expect.poll(() => calls.some((c) => c.path.endsWith("/diff")), FIRST_CALL).toBe(true);
  await expect(page.getByTestId("claude-changes")).toHaveCount(0);
});

test("the board's instructions are read, edited and saved", async ({ mount, page }) => {
  const url = "/v1/boards/b1/claude-agent/instructions";
  const calls = await api(page, {
    [`GET ${url}`]: () => ({ instructions: "Answer in Spanish", updatedAt: null, canEdit: true }),
    [`PUT ${url}`]: () => ({ instructions: "Short reports", updatedAt: null, canEdit: true }),
  });
  await mount(<ClaudeInstructionsStory />);
  const box = page.getByRole("textbox", { name: "Claude instructions" });
  await expect(box).toHaveValue("Answer in Spanish", FIRST_CALL);
  await box.fill("Short reports");
  // Pressed, not clicked: without styles the dialog's backdrop lies over its buttons.
  await page.getByRole("button", { name: "Save" }).press("Enter");
  await expect.poll(() => calls.find((call) => call.method === "PUT")?.body).toEqual({ instructions: "Short reports" });
});

test("a proposal changes nothing until it is applied, with only what stayed chosen", async ({ mount, page }) => {
  let status = "pending";
  const proposals = () => [{ id: "p1", description: null, subtasks: ["Write the tests", "Update the docs"], tickets: [{ title: "Follow up", description: "" }], epic: { title: "Billing", description: "", existing: false }, relations: [{ from: "new:1", to: "this", type: "blocks", fromTitle: "Follow up", toTitle: "Fix it" }], status, createdAt: "2026-12-21T10:00:00.000Z" }];
  const calls = await api(page, thread(() => [run({ status: "completed", steps: done, proposals: proposals() })], () => [], {
    "POST /v1/claude-proposals/p1/apply": () => {
      status = "applied";
      return { success: true, createdTickets: 1 };
    },
  }));
  await mount(<ClaudeThreadStory />);
  const card = page.getByRole("region", { name: "Claude proposes" });
  await expect(card).toContainText("Write the tests", FIRST_CALL);
  expect(calls.filter((c) => c.method === "POST")).toEqual([]);
  await card.getByRole("checkbox", { name: "Update the docs" }).press(" ");
  // Without the ticket it needs, the dependency cannot be applied.
  const link = card.getByRole("checkbox", { name: /blocks/ });
  await card.getByRole("checkbox", { name: "Follow up", exact: true }).press(" ");
  await expect(link).toBeDisabled();
  await card.getByRole("checkbox", { name: "Follow up", exact: true }).press(" ");
  await expect(link).toBeChecked();
  await card.getByRole("button", { name: "Apply" }).click();
  await expect(card).toContainText("Applied.");
  await expect(card.getByRole("button", { name: "Apply" })).toHaveCount(0);
  expect(calls.filter((c) => c.method === "POST").map((c) => [c.path, c.body])).toEqual([["/v1/claude-proposals/p1/apply", { description: false, subtasks: [0], tickets: [0], epic: true, relations: [0] }]]);
});
