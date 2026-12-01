import { expect, test } from "@playwright/experimental-ct-react";
import { DescriptionEditorStory, DescriptionViewStory } from "./stories";

const checklist =
  '<ul data-type="taskList">' +
  '<li data-checked="true" data-type="taskItem"><label><input type="checkbox" checked="checked"><span></span></label><div><p>Write it</p></div></li>' +
  '<li data-checked="false" data-type="taskItem"><label><input type="checkbox"><span></span></label><div><p>Ship it</p></div></li>' +
  "</ul>";

const BLOCKS = ["Heading", "Subheading", "Bulleted list", "Numbered list", "Task list", "Quote", "Code block", "Divider"];

async function typeInEditor(page: import("@playwright/test").Page, text: string) {
  const editor = page.locator(".ProseMirror");
  await editor.click();
  await page.keyboard.type(text);
}
const save = (page: import("@playwright/test").Page) => page.getByRole("button", { name: "Save" }).click();

test("a slash opens the menu of blocks, announced as a listbox with its first option highlighted", async ({ mount, page }) => {
  await mount(<DescriptionEditorStory onSave={() => {}} />);
  await typeInEditor(page, "/");
  const menu = page.getByRole("listbox", { name: "Insert a block" });
  await expect(menu).toBeVisible();
  await expect(menu.getByRole("option")).toHaveText(BLOCKS);
  await expect(menu.getByRole("option").first()).toHaveAttribute("aria-selected", "true");
  // The field points at the highlighted option, for a screen reader.
  await expect(page.locator(".ProseMirror")).toHaveAttribute("aria-controls", /.+/);
  await expect(page.locator(".ProseMirror")).toHaveAttribute("aria-activedescendant", /.+/);
});

test("it filters as you type, moves with the arrows, inserts with Enter and removes the slash text", async ({ mount, page }) => {
  let saved = "";
  await mount(<DescriptionEditorStory onSave={(html) => (saved = html)} />);
  await typeInEditor(page, "/");
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("option", { name: "Subheading" })).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp"); // wraps to the last one
  await expect(page.getByRole("option", { name: "Divider" })).toHaveAttribute("aria-selected", "true");

  await page.keyboard.type("sub");
  await expect(page.getByRole("option")).toHaveText(["Subheading"]);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await page.keyboard.type("Plan");
  await save(page);
  // The editor keeps an empty paragraph after a last heading, as it always has.
  expect(saved).toMatch(/^<h3>Plan<\/h3>(<p><\/p>)?$/);
});

test("a task list from the menu is real checkboxes that can be ticked in the editor", async ({ mount, page }) => {
  let saved = "";
  await mount(<DescriptionEditorStory onSave={(html) => (saved = html)} />);
  await typeInEditor(page, "/task");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Write it");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Ship it");
  await expect(page.getByRole("checkbox")).toHaveCount(2);
  await page.getByRole("checkbox").first().check();
  await save(page);
  expect(saved).toContain('data-type="taskList"');
  expect(saved).toMatch(/data-checked="true"[^>]*>.*Write it/);
  expect(saved).toMatch(/data-checked="false"[^>]*>.*Ship it/);
});

test("Escape closes the menu and keeps the text, a click on an option inserts it", async ({ mount, page }) => {
  let saved = "";
  await mount(<DescriptionEditorStory onSave={(html) => (saved = html)} />);
  await typeInEditor(page, "/qu");
  await expect(page.getByRole("option", { name: "Quote" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await expect(page.locator(".ProseMirror")).toContainText("/qu");

  // A new slash opens it again, and the mouse can choose.
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("Backspace");
  await page.keyboard.type("/");
  await page.getByRole("option", { name: "Quote" }).click();
  await page.keyboard.type("Wise words");
  await save(page);
  expect(saved).toMatch(/^<blockquote><p>Wise words<\/p><\/blockquote>(<p><\/p>)?$/);
});

test("a slash inside a word, an address or a code block is just a character", async ({ mount, page }) => {
  await mount(<DescriptionEditorStory onSave={() => {}} />);
  await typeInEditor(page, "and/or https://x.dev/path");
  await expect(page.getByRole("listbox")).toHaveCount(0);

  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("Backspace");
  await page.getByTitle("Code block").dispatchEvent("mousedown");
  await page.keyboard.type("/");
  await expect(page.getByRole("listbox")).toHaveCount(0);
});

test("with nothing that matches, Enter is just a new line", async ({ mount, page }) => {
  let saved = "";
  await mount(<DescriptionEditorStory onSave={(html) => (saved = html)} />);
  await typeInEditor(page, "/zzzz");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await page.keyboard.press("Enter");
  await page.keyboard.type("next");
  await save(page);
  expect(saved).toBe("<p>/zzzz</p><p>next</p>");
});

test("an existing description opens and saves exactly as it was", async ({ mount, page }) => {
  let saved = "";
  const html = "<h3>Summary</h3><p>Some <strong>text</strong></p><ul><li><p>one</p></li></ul>";
  await mount(<DescriptionEditorStory content={html} onSave={(h) => (saved = h)} />);
  await save(page);
  expect(saved).toBe(html);
});

test("ticking a checkbox in the read view saves in place and does not open the editor", async ({ mount, page }) => {
  await mount(<DescriptionViewStory html={checklist} />);
  const boxes = page.getByRole("checkbox");
  await expect(boxes).toHaveCount(2);
  await expect(boxes.nth(0)).toBeChecked();
  await expect(boxes.nth(1)).not.toBeChecked();

  await boxes.nth(1).click();
  await expect(boxes.nth(1)).toBeChecked();
  await expect(page.getByTestId("stored")).toContainText('data-checked="true" data-type="taskItem"><label><input type="checkbox" checked="checked"><span></span></label><div><p>Ship it');
  await boxes.nth(0).click();
  await expect(boxes.nth(0)).not.toBeChecked();
  await expect(page.getByTestId("edits")).toHaveText("0");

  // The label counts once, and the text of the item still opens the editor.
  await page.locator("label").nth(1).click();
  await expect(boxes.nth(1)).not.toBeChecked();
  await page.locator(".prose p", { hasText: "Write it" }).click();
  await expect(page.getByTestId("edits")).toHaveText("1");
});

test("someone who cannot edit sees the checkboxes but cannot tick them", async ({ mount, page }) => {
  await mount(<DescriptionViewStory html={checklist} canEdit={false} />);
  await page.getByRole("checkbox").nth(1).click();
  await expect(page.getByRole("checkbox").nth(1)).not.toBeChecked();
  await expect(page.getByTestId("stored")).toContainText('data-checked="false"');
  await page.locator(".prose p", { hasText: "Write it" }).click();
  await expect(page.getByTestId("edits")).toHaveText("0");
});

const tickets = [
  { key: "KI-00002", title: "Fix the login" },
  { key: "KI-00005", title: "Checkout page" },
  { key: "KI-00057", title: "Emails" },
];
const people = [
  { id: "u1", name: "Ana Lopez" },
  { id: "u2", name: "Luis" },
];

test("# lists the board's tickets, filters by title or key and inserts the key", async ({ mount, page }) => {
  let saved = "";
  await mount(<DescriptionEditorStory tickets={tickets} people={people} onSave={(html) => (saved = html)} />);
  await typeInEditor(page, "Blocked by #");
  const menu = page.getByRole("listbox", { name: "Pick a ticket" });
  await expect(menu.getByRole("option")).toHaveText(["KI-00002 · Fix the login", "KI-00005 · Checkout page", "KI-00057 · Emails"]);
  await page.keyboard.type("check");
  await expect(menu.getByRole("option")).toHaveText(["KI-00005 · Checkout page"]);
  await page.keyboard.press("Enter");
  await save(page);
  expect(saved).toBe("<p>Blocked by #KI-00005 </p>");
});

test("a key typed out in full leaves Enter as a new line", async ({ mount, page }) => {
  let saved = "";
  await mount(<DescriptionEditorStory tickets={tickets} onSave={(html) => (saved = html)} />);
  await typeInEditor(page, "#KI-00057");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await page.keyboard.press("Enter");
  await page.keyboard.type("next");
  await save(page);
  expect(saved).toBe("<p>#KI-00057</p><p>next</p>");
});

test("@ lists the board's people and inserts the name", async ({ mount, page }) => {
  let saved = "";
  await mount(<DescriptionEditorStory tickets={tickets} people={people} onSave={(html) => (saved = html)} />);
  await typeInEditor(page, "Ask @");
  await expect(page.getByRole("listbox", { name: "Pick a person" }).getByRole("option")).toHaveText(["Ana Lopez", "Luis"]);
  await page.keyboard.type("an");
  await page.keyboard.press("Enter");
  await save(page);
  expect(saved).toBe("<p>Ask @Ana Lopez </p>");
});

test("the / menu offers the two ways in, and choosing one opens that list", async ({ mount, page }) => {
  await mount(<DescriptionEditorStory tickets={tickets} people={people} onSave={() => {}} />);
  await typeInEditor(page, "/");
  await expect(page.getByRole("option", { name: "Link to a ticket" })).toBeVisible();
  await expect(page.getByRole("option", { name: "Mention a person" })).toBeVisible();
  await page.getByRole("option", { name: "Link to a ticket" }).click();
  await expect(page.getByRole("listbox", { name: "Pick a ticket" }).getByRole("option")).toHaveCount(3);
});

test("without tickets or people the menus are not offered, and # or @ inside a word is just text", async ({ mount, page }) => {
  await mount(<DescriptionEditorStory onSave={() => {}} />);
  await typeInEditor(page, "/");
  await expect(page.getByRole("option", { name: "Link to a ticket" })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("Backspace");
  await page.keyboard.type("#");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await page.keyboard.press("Backspace");
  await page.keyboard.type("C#");
  await page.keyboard.type(" me@example.com");
  await expect(page.getByRole("listbox")).toHaveCount(0);
});

const withKeys = "<p>Waiting on #KI-00057 and #KI-00099, see <code>#KI-00057</code></p>";
const mockResolve = async (page: import("@playwright/test").Page, body: unknown, status = 200) => {
  const asked: string[] = [];
  await page.route("https://api.test/v1/tasks/resolve**", (route) => {
    asked.push(route.request().url());
    return route.fulfill({ status, json: body, headers: { "access-control-allow-origin": "*" } });
  });
  return asked;
};

test("a key the person can read becomes a chip that opens the ticket; one they cannot stays plain text", async ({ mount, page }) => {
  const asked = await mockResolve(page, { tickets: [{ key: "KI-00057", id: "t57", boardId: "b1", title: "Emails" }] });
  const opened: { id: string; boardId: string }[] = [];
  await mount(<DescriptionViewStory html={withKeys} taskId="t0" onOpenTicket={(ticket) => opened.push(ticket)} />);

  const chip = page.getByRole("link", { name: "KI-00057" });
  await expect(chip).toHaveAttribute("href", "/board/b1?taskId=t57");
  await expect(chip).toHaveAttribute("title", "Emails");
  await expect(page.locator(".prose")).toContainText("#KI-00099");
  await expect(page.getByRole("link", { name: "KI-00099" })).toHaveCount(0);
  // Inside code it is left alone.
  await expect(page.locator(".prose code")).toHaveText("#KI-00057");
  expect(asked).toHaveLength(1);
  expect(new URL(asked[0]!).searchParams.get("keys")).toBe("KI-00057,KI-00099");
  expect(new URL(asked[0]!).searchParams.get("taskId")).toBe("t0");

  await chip.click();
  expect(opened).toEqual([{ id: "t57", boardId: "b1" }]);
  await expect(page.getByTestId("edits")).toHaveText("0");
});

test("when the keys cannot be resolved the text stays as written", async ({ mount, page }) => {
  await mockResolve(page, { error: "boom" }, 500);
  await mount(<DescriptionViewStory html={withKeys} taskId="t0" />);
  await expect(page.locator(".prose")).toContainText("#KI-00057");
  await expect(page.getByRole("link")).toHaveCount(0);
});

test("a description with no keys never asks the API", async ({ mount, page }) => {
  const asked = await mockResolve(page, { tickets: [] });
  await mount(<DescriptionViewStory html="<p>Nothing to link</p>" taskId="t0" />);
  await expect(page.locator(".prose")).toContainText("Nothing to link");
  expect(asked).toHaveLength(0);
});
