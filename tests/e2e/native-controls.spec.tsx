import { expect, test } from "@playwright/experimental-ct-react";
import { ControlsStory } from "./stories";

test("a select opens the app's own menu, shows the chosen label and works with the keyboard", async ({ mount, page }) => {
  await mount(<ControlsStory />);
  const select = page.getByRole("combobox", { name: "Role" });
  await expect(select).toContainText("Member");
  await select.click();
  await expect(page.getByRole("option", { name: "Admin" })).toBeVisible();
  await page.getByRole("option", { name: "Admin" }).click();
  await expect(page.getByTestId("role")).toHaveText("admin");
  await expect(select).toContainText("Admin");

  // With the keyboard only: open, jump to the first option, wait until it is the highlighted one, and choose it.
  await select.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("option", { name: "Viewer" })).toBeVisible();
  // The popup takes a moment to start listening for keys, so the key is pressed again until it has an effect.
  await expect(async () => {
    await page.keyboard.press("Home");
    await expect(page.getByRole("option", { name: "Viewer" })).toHaveAttribute("data-highlighted", "", { timeout: 400 });
  }).toPass({ timeout: 5000 });
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("role")).toHaveText("viewer");
});

test("a confirmation names what is affected, starts on Cancel and answers yes or no", async ({ mount, page }) => {
  await mount(<ControlsStory />);
  await page.getByRole("button", { name: "delete" }).click();
  const dialog = page.getByTestId("confirm-dialog");
  await expect(dialog).toContainText("Delete the epic Launch? This cannot be undone.");
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("answer")).toHaveText("no");
  await expect(dialog).toHaveCount(0);

  await page.getByRole("button", { name: "delete" }).click();
  // The harness has no stylesheet, so the dialog has no size to click: reach the button with the keyboard, as a person would.
  await expect(page.getByTestId("confirm-dialog").getByRole("button", { name: "Cancel" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByTestId("confirm-dialog").getByRole("button", { name: "Confirm" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("answer")).toHaveText("yes");
});

test("a date field opens the calendar and returns YYYY-MM-DD", async ({ mount, page }) => {
  await mount(<ControlsStory />);
  const field = page.getByRole("button", { name: "Start" });
  await expect(field).toContainText("Feb 3, 2027");
  await field.click();
  await page.getByRole("button", { name: /February 10th, 2027/ }).click();
  await expect(page.getByTestId("day")).toHaveText("2027-02-10");
  await expect(field).toContainText("Feb 10, 2027");
});

test("a checkbox is the library's and reports checked", async ({ mount, page }) => {
  await mount(<ControlsStory />);
  const box = page.getByRole("checkbox", { name: "Write access" });
  await box.focus(); // no stylesheet in the harness: the box has no size to click
  await page.keyboard.press("Space");
  await expect(page.getByTestId("checked")).toHaveText("true");
  await expect(box).toBeChecked();
});

test("every priority shows the same four-bar mark with its name, and none shows empty bars", async ({ mount, page }) => {
  await mount(<ControlsStory />);
  const rows = page.getByTestId("priorities");
  for (const name of ["Urgent", "High", "Medium", "Low", "No priority"]) {
    await expect(rows.getByRole("img", { name })).toBeAttached();
    await expect(rows.getByText(name, { exact: true })).toBeVisible();
  }
  // Urgent fills four bars, low fills one, none fills none: the level is not carried by color alone.
  const filled = async (name: string) => rows.getByRole("img", { name }).locator("span").evaluateAll((bars) => bars.filter((b) => (b as HTMLElement).style.opacity === "1").length);
  expect(await filled("Urgent")).toBe(4);
  expect(await filled("Low")).toBe(1);
  expect(await filled("No priority")).toBe(0);
});
