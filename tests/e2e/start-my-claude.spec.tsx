import { expect, test, type Page } from "@playwright/experimental-ct-react";
import { AgentTriggerStory, BoardAgentsStory, TaskAgentRunsStory } from "./stories";

const FIRST_CALL = { timeout: 10_000 };
const cors = { "access-control-allow-origin": "*", "access-control-allow-methods": "*", "access-control-allow-headers": "*" };
const FIRE = "https://api.anthropic.com/v1/claude_code/routines/trig_01ABC/fire";

async function api(page: Page, handler: (method: string, path: string, body: string | null) => { status?: number; json: unknown }, calls: string[] = []) {
  await page.route("https://api.test/v1/**", async (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    const path = new URL(request.url()).pathname;
    calls.push(`${request.method()} ${path} ${request.postData() ?? ""}`.trim());
    const answer = handler(request.method(), path, request.postData());
    return route.fulfill({ status: answer.status ?? 200, json: answer.json, headers: cors });
  });
}

const trigger = (over = {}) => ({ configured: false, url: null, tokenHint: null, lastFiredAt: null, lastError: null, ...over });

test("saving the trigger sends the URL and token once, then shows only the end of the token", async ({ mount, page }) => {
  const calls: string[] = [];
  await api(page, (method) => ({ json: method === "PUT" ? trigger({ configured: true, url: FIRE, tokenHint: "wxyz" }) : trigger() }), calls);
  await mount(<AgentTriggerStory />);
  await page.getByLabel("Fire URL").fill(FIRE, FIRST_CALL);
  await page.getByLabel("Token").fill("sk-ant-oat01-secret-wxyz");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByLabel("Token")).toHaveValue("");
  await expect(page.getByLabel("Token")).toHaveAttribute("placeholder", /ends in wxyz/);
  await expect(page.getByLabel("Token")).toHaveAttribute("type", "password");
  expect(calls.find((call) => call.startsWith("PUT"))).toContain("sk-ant-oat01-secret-wxyz");
});

test("says what to check when the API refuses the address, and why the last start failed", async ({ mount, page }) => {
  await api(page, (method) => (method === "PUT" ? { status: 400, json: { error: "invalid_request" } } : { json: trigger({ configured: true, url: FIRE, tokenHint: "wxyz", lastError: "Claude answered HTTP 401" }) }));
  await mount(<AgentTriggerStory />);
  await expect(page.getByText("The last start failed: Claude answered HTTP 401")).toBeVisible(FIRST_CALL);
  await page.getByLabel("Token").fill("sk-ant-oat01-another-token");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("alert")).toContainText("Check the URL and the token");
});

test("adding my Claude to a board asks only for a name", async ({ mount, page }) => {
  const calls: string[] = [];
  await api(page, (method) => (method === "POST" ? { status: 201, json: {} } : { json: [] }), calls);
  await mount(<BoardAgentsStory />);
  await page.getByRole("button", { name: "Add my Claude" }).press("Enter", FIRST_CALL);
  await page.getByRole("button", { name: "Add", exact: true }).press("Enter");
  await expect.poll(() => calls.some((call) => call.startsWith('POST /v1/boards/b1/agents/own {"name":"Claude"}'))).toBe(true);
});

const run = (over = {}) => ({
  id: "r1", taskId: "task-1", status: "created", agent: { id: "a1", name: "Claude", kind: "claude" }, startedById: "u1",
  createdAt: new Date().toISOString(), lastActivityAt: new Date().toISOString(), endedAt: null, sessionUrl: null, wakeError: null,
  activities: [{ id: "x1", type: "prompt", text: "Work", commentId: null, createdAt: new Date().toISOString() }], ...over,
});

test("a started run links to its session and drops the manual instructions", async ({ mount, page }) => {
  await api(page, () => ({ json: [run({ sessionUrl: "https://claude.ai/code/session_1" })] }));
  await mount(<TaskAgentRunsStory />);
  await expect(page.getByRole("link", { name: "Open the Claude session" })).toHaveAttribute("href", "https://claude.ai/code/session_1", FIRST_CALL);
  await expect(page.getByTestId("agent-run-start-hint")).toHaveCount(0);
});

test("a failed start says why", async ({ mount, page }) => {
  await api(page, () => ({ json: [run({ wakeError: "Claude answered HTTP 429" })] }));
  await mount(<TaskAgentRunsStory />);
  await expect(page.getByTestId("agent-run-wake-error")).toContainText("Claude answered HTTP 429", FIRST_CALL);
});
