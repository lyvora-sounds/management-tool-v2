import { expect, test } from "@playwright/experimental-ct-react";
import { BoardFiltersStory } from "./stories";

test("choosing an epic applies it and closes the filter panel so the board is in view", async ({ mount, page }) => {
  await mount(<BoardFiltersStory />);
  await page.getByTestId("board-filters-trigger").click();
  await expect(page.getByText("Archive", { exact: true })).toBeAttached();

  const select = page.getByRole("combobox").filter({ hasText: "All epics" });
  await select.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("option", { name: "Security" })).toBeAttached();
  await page.getByRole("option", { name: "Security" }).focus();
  await page.keyboard.press("Enter");

  await expect(page.getByTestId("epic")).toHaveText("e2");
  await expect(page.getByText("Archive", { exact: true })).toHaveCount(0);
});

test("picking labels keeps the panel open, because several are chosen one after another", async ({ mount, page }) => {
  await mount(<BoardFiltersStory />);
  await page.getByTestId("board-filters-trigger").click();
  await page.getByText("Bug", { exact: true }).click();
  await expect(page.getByText("Archive", { exact: true })).toBeAttached();
});
