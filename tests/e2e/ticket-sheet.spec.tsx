import { expect, test } from "@playwright/experimental-ct-react";
import { TicketSheetStory } from "./stories";

test("the sheet height can be changed from the keyboard, and a screen reader is told which height it has", async ({ mount, page }) => {
  await mount(<TicketSheetStory />);
  const slider = page.getByRole("slider", { name: "Resize the ticket" });

  await expect(slider).toHaveAttribute("aria-valuetext", "Half");
  await slider.focus();
  await page.keyboard.press("ArrowUp");
  await expect(slider).toHaveAttribute("aria-valuetext", "Full");
  await page.keyboard.press("ArrowUp");
  await expect(slider).toHaveAttribute("aria-valuetext", "Full"); // the end stays
  await page.keyboard.press("Home");
  await expect(slider).toHaveAttribute("aria-valuetext", "Peek");
  await page.keyboard.press("End");
  await expect(slider).toHaveAttribute("aria-valuetext", "Full");
  await expect(page.getByTestId("state")).toHaveText("full");
});

test("a slow drag up snaps to the next height and a long drag down from the lowest closes the sheet", async ({ mount, page }) => {
  await mount(<TicketSheetStory />);
  const slider = page.getByRole("slider", { name: "Resize the ticket" });
  const box = (await slider.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const viewport = page.viewportSize()!.height;

  // up by about a quarter of the screen: half (65%) asks for ~90%, which is full
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y - viewport * 0.1, { steps: 5 });
  await page.waitForTimeout(250);
  await page.mouse.move(x, y - viewport * 0.25, { steps: 5 });
  await page.waitForTimeout(250);
  await page.mouse.up();
  await expect(page.getByTestId("state")).toHaveText("full");

  await slider.focus();
  await page.keyboard.press("Home");
  await expect(page.getByTestId("state")).toHaveText("peek");

  const low = (await slider.boundingBox())!;
  await page.mouse.move(low.x + low.width / 2, low.y + 10);
  await page.mouse.down();
  await page.mouse.move(low.x + low.width / 2, low.y + 10 + viewport * 0.1, { steps: 4 });
  await page.waitForTimeout(250);
  await page.mouse.move(low.x + low.width / 2, low.y + 10 + viewport * 0.25, { steps: 4 });
  await page.waitForTimeout(250);
  await page.mouse.up();
  await expect(page.getByTestId("state")).toHaveText("closed");
});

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
