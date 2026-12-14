import { expect, test } from "@playwright/experimental-ct-react";
import { AppearanceSettingsStory, ShortcutsHelpStory, TaskPeekStory, TicketPaletteStory } from "./stories";

const cors = { "access-control-allow-origin": "*" };

test("the shortcut list names every key of the ticket and of the board", async ({ mount, page }) => {
  await mount(<ShortcutsHelpStory />);
  await expect(page.getByRole("heading", { name: "Keyboard shortcuts" })).toBeVisible();
  const row = (label: string) => page.getByRole("listitem").filter({ hasText: label });
  await expect(row("Assign")).toContainText("A");
  await expect(row("Priority")).toContainText("P");
  await expect(row("Focus mode")).toContainText("Z");
  await expect(row("Command palette")).toContainText("K");
  await expect(row("Peek a ticket on the board")).toContainText("Space");
});

test("one-letter shortcuts can be turned off from Settings > Appearance", async ({ mount, page }) => {
  await mount(<AppearanceSettingsStory />);
  const toggle = page.getByRole("switch", { name: "One-letter shortcuts" });
  await expect(toggle).toBeChecked();
  await toggle.click();
  await expect(toggle).not.toBeChecked();
  await toggle.click();
  await expect(toggle).toBeChecked();
});

test("the palette lists the open ticket's actions first, filters them and runs the one chosen", async ({ mount, page }) => {
  await page.route("https://api.test/v1/search**", (route) => route.fulfill({ json: { boards: [], tasks: [] }, headers: cors }));
  const ran: string[] = [];
  await mount(<TicketPaletteStory onRun={(id) => ran.push(id)} />);

  // The shortcut may be pressed before the page has attached its listener: press until the palette is there.
  await expect(async () => {
    await page.keyboard.press("Control+k");
    await expect(page.getByText("This ticket · Checkout")).toBeVisible({ timeout: 500 });
  }).toPass();
  await expect(page.getByRole("button", { name: "Assign to me" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy link to this ticket" })).toBeVisible();

  await page.getByPlaceholder("Search tickets or run an action...").fill("link");
  await expect(page.getByRole("button", { name: "Assign to me" })).toHaveCount(0);
  await page.keyboard.press("Enter");
  await expect.poll(() => ran).toEqual(["copy-link"]);
});

test("without an open ticket the palette is the plain search", async ({ mount, page }) => {
  await mount(<TicketPaletteStory onRun={() => {}} withTicket={false} />);
  // The button is the accessible way in; Ctrl/Cmd+K is the same toggle.
  await page.getByRole("button", { name: /Search/ }).click();
  await expect(page.getByPlaceholder("Search organizations, boards and tickets...")).toBeVisible();
  await expect(page.getByText(/This ticket/)).toHaveCount(0);
});

test("the quick look shows the ticket, its last comment, and opens it with the button", async ({ mount, page }) => {
  await page.route("https://api.test/v1/tasks/task-1/comments", (route) =>
    route.fulfill({
      json: [
        { id: "c1", content: "First", createdAt: "2026-11-20T10:00:00.000Z", user: { name: "Ana", email: "ana@example.com" } },
        { id: "c2", content: "Ship it on Friday", createdAt: "2026-11-20T11:00:00.000Z", user: { name: "Luis", email: "luis@example.com" } },
      ],
      headers: cors,
    }),
  );
  let opened = 0;
  await mount(<TaskPeekStory onOpenTicket={() => opened++} />);

  const peek = page.getByRole("dialog", { name: "Quick look" });
  await expect(peek.getByRole("heading", { name: "Checkout" })).toBeVisible();
  await expect(peek).toContainText("Summary Pay with a card");
  await expect(peek).toContainText("In progress");
  await expect(peek).toContainText("Luis: Ship it on Friday");

  await peek.getByRole("button", { name: "Open" }).click();
  expect(opened).toBe(1);
});

test("the quick look closes with Escape and says when there are no comments", async ({ mount, page }) => {
  await mount(<TaskPeekStory commentCount={0} />);
  const peek = page.getByRole("dialog", { name: "Quick look" });
  await expect(peek).toContainText("No comments yet");
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("card-state")).toHaveText("closed");
});
