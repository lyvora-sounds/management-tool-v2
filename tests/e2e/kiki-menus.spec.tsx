import { expect, test, type Locator } from "@playwright/experimental-ct-react";
import { KikiTicketMenuStory, SuggestOnRequestStory } from "./stories";

const cors = { "access-control-allow-origin": "*", "access-control-allow-methods": "*", "access-control-allow-headers": "*" };
// The harness has no Tailwind, so menus and panels are not laid out for a pointer: click through the DOM.
const press = (locator: Locator) => locator.dispatchEvent("click");
// A menu opens on the keyboard even where a pointer cannot reach it.
const openMenu = async (trigger: Locator) => {
  await trigger.focus();
  await trigger.press("Enter");
};
const FIRST_CALL = { timeout: 10_000 }; // apiFetch waits up to 3 s for Clerk's browser SDK, which the harness does not load

test("the ticket's Kiki menu offers improve, summarize, subtasks, priority and ask, and reports each choice", async ({ mount, page }) => {
  await mount(<KikiTicketMenuStory />);
  for (const [name, action] of [
    ["Summarize", "summarize"],
    ["Suggest subtasks", "propose_subtasks"],
    ["Suggest priority", "suggest_priority"],
    ["Ask Kiki", "ask"],
  ] as const) {
    await openMenu(page.getByTestId("kiki-ticket-menu"));
    await press(page.getByRole("menuitem", { name }));
    await expect(page.getByTestId("chosen")).toContainText(action);
  }
  // The old "Improve with AI" pill is gone: the menu is the only way in.
  await expect(page.getByRole("button", { name: "Improve with AI" })).toHaveCount(0);
});

test("choosing Improve with AI in the menu starts the improvement, with no button of its own", async ({ mount, page }) => {
  const asked: unknown[] = [];
  await page.route("https://api.test/v1/ai/improve", (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    asked.push(route.request().postDataJSON());
    return route.fulfill({ json: { title: "Fix the login", description: "<p>Better</p>", suggestedSubtasks: [{ title: "Add a test" }] }, headers: cors });
  });
  await mount(<KikiTicketMenuStory />);
  await openMenu(page.getByTestId("kiki-ticket-menu"));
  await press(page.getByRole("menuitem", { name: "Improve with AI" }));
  await expect(page.getByText("Add a test")).toBeAttached(FIRST_CALL);
  expect(asked).toHaveLength(1);
  expect(asked[0]).toMatchObject({ title: "Fix login" });
});

test("the board's Kiki menu shows the roadmap and asks for dependencies", async ({ mount, page }) => {
  const asked: string[] = [];
  await page.route("https://api.test/v1/boards/b1/relation-suggestions", (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    asked.push(route.request().method());
    return route.fulfill({ json: { suggestions: [], generatedAt: null, reason: "too_few" }, headers: cors });
  });
  await mount(<SuggestOnRequestStory />);
  await expect(page.getByTestId("view")).toHaveText("kanban");
  await page.getByTestId("fire").click();
  await expect(page.getByTestId("view")).toHaveText("roadmap");
  await expect.poll(() => asked, FIRST_CALL).toEqual(["POST"]);
});

test("people who cannot edit the board ask for nothing", async ({ mount, page }) => {
  let asked = 0;
  await page.route("https://api.test/v1/boards/b1/relation-suggestions", (route) => {
    asked++;
    return route.fulfill({ json: { suggestions: [] }, headers: cors });
  });
  await mount(<SuggestOnRequestStory canEdit={false} />);
  await page.getByTestId("fire").click();
  await page.waitForTimeout(500);
  await expect(page.getByTestId("view")).toHaveText("kanban");
  expect(asked).toBe(0);
});
