import { expect, test, type Page } from "@playwright/experimental-ct-react";
import { TaskFollowStory } from "./stories";

const FIRST_CALL = { timeout: 10_000 };
const cors = { "access-control-allow-origin": "*", "access-control-allow-methods": "*", "access-control-allow-headers": "*" };

async function api(page: Page, state: { following: boolean; count: number }, calls: string[], fail = false) {
  await page.route("https://api.test/v1/tasks/task-1/follow", async (route) => {
    const method = route.request().method();
    if (method === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    calls.push(method);
    if (method !== "GET" && fail) return route.fulfill({ status: 500, json: { error: "boom" }, headers: cors });
    if (method === "PUT") state = { following: true, count: state.count + 1 };
    if (method === "DELETE") state = { following: false, count: Math.max(0, state.count - 1) };
    return route.fulfill({ json: state, headers: cors });
  });
}

test("following changes the button and the count, and sends one PUT", async ({ mount, page }) => {
  const calls: string[] = [];
  await api(page, { following: false, count: 2 }, calls);
  await mount(<TaskFollowStory />);

  const button = page.getByRole("button", { name: "Follow this ticket to get its comments" });
  await expect(button).toHaveAttribute("aria-pressed", "false", FIRST_CALL);
  await button.click();
  await expect(page.getByRole("button", { name: "Stop following this ticket" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("3", { exact: true })).toBeVisible();
  expect(calls).toEqual(["GET", "PUT"]);
});

test("stopping sends a DELETE", async ({ mount, page }) => {
  const calls: string[] = [];
  await api(page, { following: true, count: 1 }, calls);
  await mount(<TaskFollowStory />);
  await page.getByRole("button", { name: "Stop following this ticket" }).click({ ...FIRST_CALL });
  await expect(page.getByRole("button", { name: "Follow this ticket to get its comments" })).toBeVisible();
  expect(calls).toEqual(["GET", "DELETE"]);
});

test("the button goes back when the API refuses", async ({ mount, page }) => {
  const calls: string[] = [];
  await api(page, { following: false, count: 0 }, calls, true);
  await mount(<TaskFollowStory />);
  await page.getByRole("button", { name: "Follow this ticket to get its comments" }).click({ ...FIRST_CALL });
  await expect(page.getByRole("button", { name: "Follow this ticket to get its comments" })).toHaveAttribute("aria-pressed", "false");
});

test("nothing is drawn when the ticket cannot be read", async ({ mount, page }) => {
  await page.route("https://api.test/v1/tasks/task-1/follow", (route) => route.fulfill({ status: 404, json: {}, headers: cors }));
  await mount(<TaskFollowStory />);
  await page.waitForTimeout(500);
  await expect(page.getByRole("button", { name: /follow/i })).toHaveCount(0);
});
