import { expect, test } from "@playwright/experimental-ct-react";
import { FeedbackStory } from "./stories";

test("a failed page says what happened, that the data is safe, the reference, and offers to try again", async ({ mount, page }) => {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  let retries = 0;
  await mount(<FeedbackStory onRetry={() => retries++} />);
  const failed = page.getByTestId("error-state").first();
  await expect(failed).toContainText("Something went wrong");
  await expect(failed).toContainText("What you saved is safe");
  await expect(failed).toContainText("Reference: 1325383664");
  await failed.getByRole("button", { name: "Try again" }).click();
  expect(retries).toBe(1);
  await expect(failed.getByRole("link", { name: "Go to the dashboard" })).toHaveAttribute("href", "/dashboard");
  expect(errors).toEqual([]);
});

test("a missing page has its own words and no retry", async ({ mount, page }) => {
  await mount(<FeedbackStory />);
  const missing = page.getByTestId("error-state").nth(1);
  await expect(missing).toContainText("We could not find that");
  await expect(missing.getByRole("button", { name: "Try again" })).toHaveCount(0);
});

test("losing the connection is said once at the top, and so is getting it back", async ({ mount, page }) => {
  await mount(<FeedbackStory />);
  await expect(page.getByTestId("offline-banner")).toHaveCount(0);
  await page.context().setOffline(true);
  await expect(page.getByTestId("offline-banner")).toContainText("You are offline");
  await page.context().setOffline(false);
  await expect(page.getByTestId("offline-banner")).toContainText("Back online");
  await expect(page.getByTestId("offline-banner")).toHaveCount(0, { timeout: 6000 });
});
