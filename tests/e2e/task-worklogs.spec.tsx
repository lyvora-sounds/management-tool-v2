import { expect, test, type Page } from "@playwright/experimental-ct-react";
import { TaskWorklogsStory } from "./stories";

const FIRST_CALL = { timeout: 10_000 };
const cors = { "access-control-allow-origin": "*", "access-control-allow-methods": "*", "access-control-allow-headers": "*" };
const ana = { id: "u1", name: "Ana", email: "ana@x.test" };
const bea = { id: "u2", name: "Bea", email: "bea@x.test" };
const entry = (id: string, minutes: number, user = ana, note: string | null = null) => ({ id, taskId: "task-1", minutes, day: "2026-12-17", note, createdAt: "2026-12-17T10:00:00.000Z", updatedAt: "2026-12-17T10:00:00.000Z", user });

/** The API behind the panel; `calls` records what the person's clicks sent. */
async function api(page: Page, items: ReturnType<typeof entry>[], calls: string[] = []) {
  const state = { items };
  await page.route("https://api.test/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    const json = (body: unknown, status = 200) => route.fulfill({ status, json: body, headers: cors });
    if (url.pathname === "/v1/tasks/task-1/worklogs" && request.method() === "GET") {
      return json({ items: state.items, totalMinutes: state.items.reduce((sum, row) => sum + row.minutes, 0) });
    }
    calls.push(`${request.method()} ${url.pathname} ${request.postData() ?? ""}`.trim());
    if (request.method() === "POST") {
      const body = request.postDataJSON() as { minutes: number; note: string | null };
      state.items = [entry("w9", body.minutes, ana, body.note), ...state.items];
      return json(state.items[0], 201);
    }
    if (request.method() === "DELETE") {
      state.items = state.items.filter((row) => !url.pathname.endsWith(row.id));
      return json({ success: true });
    }
    return json({});
  });
}

test("lists the entries with the total", async ({ mount, page }) => {
  await api(page, [entry("w1", 90, ana, "pairing"), entry("w2", 30, bea)]);
  await mount(<TaskWorklogsStory />);
  await expect(page.getByTestId("worklogs-total")).toHaveText("Total: 2h", FIRST_CALL);
  await expect(page.getByTestId("worklog-item")).toHaveCount(2);
  await expect(page.getByText("pairing")).toBeVisible();
});

test("logs time written the way people say it, and shows the new total", async ({ mount, page }) => {
  const calls: string[] = [];
  await api(page, [entry("w1", 30, bea)], calls);
  await mount(<TaskWorklogsStory />);
  await page.getByLabel("Time").fill("1h 30m", FIRST_CALL);
  await page.getByLabel("Note (optional)").fill("review");
  await page.getByRole("button", { name: "Log time" }).click();
  await expect(page.getByTestId("worklogs-total")).toHaveText("Total: 2h");
  expect(calls[0]).toMatch(/^POST \/v1\/tasks\/task-1\/worklogs .*"minutes":90.*"note":"review"/);
});

test("refuses a time it cannot read, without calling the API", async ({ mount, page }) => {
  const calls: string[] = [];
  await api(page, [], calls);
  await mount(<TaskWorklogsStory />);
  await page.getByLabel("Time").fill("soon", FIRST_CALL);
  await page.getByRole("button", { name: "Log time" }).click();
  await expect(page.getByRole("alert")).toContainText("1h 30m");
  expect(calls).toEqual([]);
});

test("an editor changes only their own entries; an administrator anyone's", async ({ mount, page }) => {
  await api(page, [entry("w1", 60, ana), entry("w2", 30, bea)]);
  await mount(<TaskWorklogsStory />);
  await expect(page.getByTestId("worklog-item")).toHaveCount(2, FIRST_CALL);
  await expect(page.getByRole("button", { name: "Delete entry" })).toHaveCount(1);
});

test("an administrator can delete someone else's entry", async ({ mount, page }) => {
  const calls: string[] = [];
  await api(page, [entry("w2", 30, bea)], calls);
  await mount(<TaskWorklogsStory canManage />);
  await page.getByRole("button", { name: "Delete entry" }).click(FIRST_CALL);
  await expect(page.getByTestId("worklogs-empty")).toBeVisible();
  expect(calls).toEqual(["DELETE /v1/worklogs/w2"]);
});

test("a viewer sees the entries and no form or buttons", async ({ mount, page }) => {
  await api(page, [entry("w1", 60, ana)]);
  await mount(<TaskWorklogsStory canEdit={false} />);
  await expect(page.getByTestId("worklog-item")).toHaveCount(1, FIRST_CALL);
  await expect(page.getByRole("button", { name: "Log time" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Delete entry" })).toHaveCount(0);
});
