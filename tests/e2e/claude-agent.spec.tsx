import { expect, test, type Page } from "@playwright/experimental-ct-react";
import { ClaudeAgentSettingsStory, ClaudeAssigneeStory, ClaudeCardStory } from "./stories";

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
  createdAt: "2026-12-21T10:00:00.000Z", finishedAt: null, steps: [], ...over,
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

test("the card offers to run Claude when it can work, and starts a run with the instructions", async ({ mount, page }) => {
  let runs: unknown[] = [];
  const calls = await api(page, {
    "GET /v1/boards/b1/claude-agent": () => available,
    "GET /v1/tasks/t1/claude-runs": () => ({ runs }),
    "POST /v1/tasks/t1/claude-runs": () => {
      runs = [run({ steps: [step("s1", "command", "git status")] })];
      return runs[0];
    },
  });
  await mount(<ClaudeCardStory />);
  await expect(page.getByRole("button", { name: "Run Claude" })).toBeVisible(FIRST_CALL);
  await expect(page.getByText("Works on acme/web")).toBeVisible();
  await page.getByLabel("Instructions for Claude (optional). It reads the ticket.").fill("Update the README");
  await page.getByRole("button", { name: "Run Claude" }).press("Enter");
  await expect(page.getByTestId("claude-card").getByText("git status")).toBeVisible(FIRST_CALL);
  expect(calls.find((c) => c.method === "POST")?.body).toEqual({ instruction: "Update the README" });
});

test("a run in progress shows its steps, the cost against the budget and can be stopped", async ({ mount, page }) => {
  const calls = await api(page, {
    "GET /v1/boards/b1/claude-agent": () => available,
    "GET /v1/tasks/t1/claude-runs": () => ({ runs: [run({ costCents: 3, steps: [step("s1", "message", "Reading the ticket"), step("s2", "command", "git checkout -b KI-1-x"), step("s3", "result", "Switched to a new branch")] })] }),
    "POST /v1/claude-runs/r1/stop": () => ({ stopped: true }),
  });
  await mount(<ClaudeCardStory />);
  const card = page.getByTestId("claude-card");
  await expect(card.getByText("Reading the ticket")).toBeVisible(FIRST_CALL);
  await expect(card.getByText("git checkout -b KI-1-x")).toBeVisible();
  await expect(card.getByText("$0.03 / $0.50")).toBeVisible();
  await expect(card.getByText("Working", { exact: true })).toBeVisible();
  await expect(card.getByText("Working… 1 step so far")).toBeVisible();
  await card.getByRole("button", { name: "Stop" }).press("Enter");
  await expect.poll(() => calls.some((c) => c.path === "/v1/claude-runs/r1/stop")).toBe(true);
});

test("a finished run links the pull request, or says why there is none", async ({ mount, page }) => {
  await api(page, {
    "GET /v1/boards/b1/claude-agent": () => available,
    "GET /v1/tasks/t1/claude-runs": () => ({ runs: [run({ status: "completed", prUrl: "https://github.com/acme/web/pull/5", steps: [step("s1", "message", "Pushed the branch")] })] }),
  });
  await mount(<ClaudeCardStory />);
  const link = page.getByRole("link", { name: "Open the pull request" });
  await expect(link).toHaveAttribute("href", "https://github.com/acme/web/pull/5", FIRST_CALL);
  await expect(page.getByPlaceholder("Ask Claude to continue…")).toBeVisible();
});

test("a run that cannot open the pull request says why", async ({ mount, page }) => {
  await api(page, {
    "GET /v1/boards/b1/claude-agent": () => available,
    "GET /v1/tasks/t1/claude-runs": () => ({ runs: [run({ status: "completed", prError: "the agent did not push the branch KI-1-x" })] }),
  });
  await mount(<ClaudeCardStory />);
  await expect(page.getByText("No pull request: the agent did not push the branch KI-1-x")).toBeVisible(FIRST_CALL);
});

test("nothing shows when Claude cannot be used and there is no run, or when the person cannot edit", async ({ mount, page }) => {
  await api(page, { "GET /v1/boards/b1/claude-agent": () => unavailable, "GET /v1/tasks/t1/claude-runs": () => ({ runs: [] }) });
  const mounted = await mount(<ClaudeCardStory />);
  await page.waitForTimeout(1500);
  await expect(page.getByTestId("claude-card")).toHaveCount(0);
  await mounted.unmount();

  await api(page, { "GET /v1/boards/b1/claude-agent": () => available, "GET /v1/tasks/t1/claude-runs": () => ({ runs: [] }) });
  await mount(<ClaudeCardStory canEdit={false} />);
  await page.waitForTimeout(1500);
  await expect(page.getByTestId("claude-card")).toHaveCount(0);
});

test("the assignee picker offers Claude and assigns it", async ({ mount, page }) => {
  const calls = await api(page, {
    "GET /v1/boards/b1/claude-agent": () => available,
    "POST /v1/tasks/t1/assignee": () => ({ success: true, assigneeId: "claude1", assignee: null }),
    "GET /v1/tasks/t1/claude-runs": () => ({ runs: [] }),
  });
  await mount(<ClaudeAssigneeStory />);
  await page.getByRole("button", { name: "Assign" }).click(FIRST_CALL);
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
  await page.getByRole("button", { name: "Assign" }).click(FIRST_CALL);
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

test("a finished run shows the code it changed, removed lines in red and added lines in green", async ({ mount, page }) => {
  await api(page, {
    "GET /v1/boards/b1/claude-agent": () => available,
    "GET /v1/tasks/t1/claude-runs": () => ({ runs: [run({ status: "completed", steps: [step("s1", "message", "Done")] })] }),
    "GET /v1/claude-runs/r1/diff": () => ({
      available: true, base: "main", head: "KI-1-x", additions: 2, deletions: 1, truncated: false, totalFiles: 2, compareUrl: "https://github.com/acme/web/compare/main...KI-1-x",
      files: [
        { path: "README.md", status: "modified", additions: 2, deletions: 1, patch: "@@ -1,2 +1,3 @@\n # Title\n-old line\n+new line\n+another line" },
        { path: "logo.png", status: "added", additions: 0, deletions: 0, patch: null },
      ],
    }),
  });
  await mount(<ClaudeCardStory />);
  const changes = page.getByTestId("claude-changes");
  await expect(changes.getByText("2 files changed")).toBeVisible(FIRST_CALL);
  await expect(changes.getByText("+2").first()).toBeVisible();
  await expect(changes.getByRole("link", { name: "View on GitHub" })).toHaveAttribute("href", "https://github.com/acme/web/compare/main...KI-1-x");
  await expect(changes.locator('[data-line="del"]')).toHaveCount(1);
  await expect(changes.locator('[data-line="add"]')).toHaveCount(2);
  await expect(changes.locator('[data-line="del"]')).toContainText("old line");
  // Up to three files start open: the binary one says there is nothing to show, and each file can be folded.
  await expect(changes.getByText("No preview for this file (binary or too large).")).toBeVisible();
  await changes.getByText("logo.png").click();
  await expect(changes.getByText("No preview for this file (binary or too large).")).toBeHidden();
});

test("no code changes block when the branch was never pushed", async ({ mount, page }) => {
  await api(page, {
    "GET /v1/boards/b1/claude-agent": () => available,
    "GET /v1/tasks/t1/claude-runs": () => ({ runs: [run({ status: "completed", steps: [step("s1", "message", "Done")] })] }),
    "GET /v1/claude-runs/r1/diff": () => ({ available: false, base: "main", head: "KI-1-x", files: [], additions: 0, deletions: 0, truncated: false, totalFiles: 0, compareUrl: null }),
  });
  await mount(<ClaudeCardStory />);
  await expect(page.getByText("Done", { exact: true }).first()).toBeVisible(FIRST_CALL);
  await page.waitForTimeout(800);
  await expect(page.getByTestId("claude-changes")).toHaveCount(0);
});
