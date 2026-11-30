import { expect, test } from "@playwright/experimental-ct-react";
import { TicketSheetStory } from "./stories";

test("the bottom bar offers Comment, Assign and a More menu with Share and Complete", async ({ mount, page }) => {
  await mount(<TicketSheetStory />);
  await page.getByRole("button", { name: "Comment" }).click();
  await page.getByRole("button", { name: "Assign" }).click();
  await page.getByRole("button", { name: "More" }).click();
  await page.getByRole("menuitem", { name: "Mark as complete" }).click();
  await expect(page.getByTestId("log")).toHaveText("comment,assign,toggle");
});

test("a viewer only gets Comment: no Assign, and nothing to share or complete", async ({ mount, page }) => {
  await mount(<TicketSheetStory canEdit={false} />);
  await expect(page.getByRole("button", { name: "Comment" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Assign" })).toHaveCount(0);
  await page.getByRole("button", { name: "More" }).click();
  await expect(page.getByRole("menuitem")).toHaveCount(0);
});

test("a completed ticket offers Reopen", async ({ mount, page }) => {
  await mount(<TicketSheetStory completed />);
  await page.getByRole("button", { name: "More" }).click();
  await expect(page.getByRole("menuitem", { name: "Reopen" })).toBeVisible();
});
