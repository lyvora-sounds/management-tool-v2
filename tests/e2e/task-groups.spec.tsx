import { expect, test } from "@playwright/experimental-ct-react";
import { FieldGroupsStory, TaskStateAgeStory } from "./stories";

const FIRST_CALL = { timeout: 10_000 };
const cors = { "access-control-allow-origin": "*" };

test("a property group closes, stays closed after a reload and opens again when a control inside is needed", async ({ mount, page }) => {
  const component = await mount(<FieldGroupsStory />);
  const toggle = page.getByRole("button", { name: "Details" });

  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByRole("button", { name: "Priority" })).toBeHidden();

  await component.unmount();
  await mount(<FieldGroupsStory />);
  await expect(page.getByRole("button", { name: "Details" })).toHaveAttribute("aria-expanded", "false");

  await page.getByRole("button", { name: "Reach a control" }).click();
  await expect(page.getByRole("button", { name: "Priority" })).toBeVisible();
});

test("the time in the current status comes from the last move", async ({ mount, page }) => {
  const moved = new Date(Date.now() - (2 * 86_400_000 + 3 * 3_600_000)).toISOString();
  await page.route("https://api.test/v1/tasks/task-1/state-history**", (route) =>
    route.fulfill({ json: { transitions: [{ transitionedAt: "2026-01-01T00:00:00.000Z" }, { transitionedAt: moved }] }, headers: cors }),
  );
  await mount(<TaskStateAgeStory />);
  await expect(page.getByTestId("task-state-age")).toHaveText("2d 3h", FIRST_CALL);
});

test("nothing is shown for a ticket that never moved", async ({ mount, page }) => {
  await page.route("https://api.test/v1/tasks/task-1/state-history**", (route) => route.fulfill({ json: { transitions: [] }, headers: cors }));
  await mount(<TaskStateAgeStory />);
  await page.waitForTimeout(500);
  await expect(page.getByTestId("task-state-age")).toHaveCount(0);
});
