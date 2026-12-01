import { expect, test, type Page } from "@playwright/experimental-ct-react";
import { KikiSummarySettingStory, KikiSummaryStory } from "./stories";

const cors = { "access-control-allow-origin": "*" };
const SENTENCE = "Falta probar en Safari; Dani espera respuesta.";

const mockSummary = async (page: Page, body: unknown, status = 200) => {
  await page.route("https://api.test/v1/tasks/*/comments", (route) => route.fulfill({ json: [], headers: cors }));
  await page.route("https://api.test/v1/tasks/*/summary", (route) => route.fulfill({ status, json: body, headers: cors }));
};
const answer = (over: Record<string, unknown> = {}) => ({
  text: SENTENCE,
  suggestions: [
    { kind: "propose_subtasks", label: "x" },
    { kind: "answer_comment", label: "y" },
  ],
  generatedAt: "2026-12-01T10:00:00.000Z",
  stale: false,
  ...over,
});

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.clear());
});

test("shows the sentence as a labelled region, with the chips as real buttons", async ({ mount, page }) => {
  await mockSummary(page, answer());
  await mount(<KikiSummaryStory />);
  const region = page.getByRole("region", { name: "Kiki's summary of this ticket" });
  await expect(region).toContainText(SENTENCE);
  await expect(region.getByRole("button", { name: "Suggest subtasks" })).toBeVisible();
  await expect(region.getByRole("button", { name: "Reply to a person" })).toBeVisible();
  await expect(region.getByRole("button", { name: "Suggest priority" })).toHaveCount(0);
});

test("a chip fills the comment box with the Kiki prompt and focuses it, and changes nothing else", async ({ mount, page }) => {
  await mockSummary(page, answer());
  let writes = 0;
  page.on("request", (request) => {
    if (request.url().startsWith("https://api.test") && request.method() !== "GET") writes++;
  });
  await mount(<KikiSummaryStory />);
  await page.getByRole("button", { name: "Suggest subtasks" }).click();
  await expect(page.getByRole("combobox")).toHaveValue(/^@Kiki suggest subtasks/);
  await expect(page.getByRole("combobox")).toBeFocused();
  expect(writes).toBe(0);
});

test("is hidden without a key", async ({ mount, page }) => {
  await mockSummary(page, { text: null, suggestions: [], generatedAt: null, stale: false, reason: "no_key" });
  await mount(<KikiSummaryStory />);
  await expect(page.getByRole("region", { name: "Kiki's summary of this ticket" })).toHaveCount(0);
  await expect(page.getByRole("status", { name: "Kiki's summary of this ticket" })).toHaveCount(0);
});

test("is hidden when the API fails, with no message", async ({ mount, page }) => {
  await mockSummary(page, { error: "boom" }, 500);
  await mount(<KikiSummaryStory />);
  await expect(page.getByRole("status", { name: "Kiki's summary of this ticket" })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Kiki's summary of this ticket" })).toHaveCount(0);
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("a stale text is dimmed and can be refreshed", async ({ mount, page }) => {
  let calls = 0;
  await page.route("https://api.test/v1/tasks/*/comments", (route) => route.fulfill({ json: [], headers: cors }));
  await page.route("https://api.test/v1/tasks/*/summary", (route) => {
    calls++;
    return route.fulfill({ json: calls === 1 ? answer({ stale: true }) : answer({ text: "Ya está probado." }), headers: cors });
  });
  await mount(<KikiSummaryStory />);
  await expect(page.getByText(SENTENCE)).toHaveClass(/text-muted-foreground/);
  await page.getByRole("button", { name: "Refresh the summary" }).click();
  await expect(page.getByText("Ya está probado.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Refresh the summary" })).toHaveCount(0);
});

test("hiding it is remembered for that ticket only", async ({ mount, page }) => {
  await mockSummary(page, answer());
  const component = await mount(<KikiSummaryStory />);
  await expect(page.getByText(SENTENCE)).toBeVisible();
  await page.getByRole("button", { name: "Hide the summary for this ticket" }).click();
  await expect(page.getByText(SENTENCE)).toHaveCount(0);
  await component.unmount();

  await mount(<KikiSummaryStory />);
  await expect(page.getByRole("region", { name: "Kiki's summary of this ticket" })).toHaveCount(0);
  await component.unmount();

  await mount(<KikiSummaryStory taskId="task-2" />);
  await expect(page.getByText(SENTENCE)).toBeVisible();
});

test("is turned off for good, and back on, from Settings", async ({ mount, page }) => {
  await mockSummary(page, answer());
  await mount(<KikiSummarySettingStory />);
  const toggle = page.getByRole("switch", { name: "Show Kiki's summary on tickets" });
  await expect(toggle).toBeChecked();
  await toggle.click();
  await expect(toggle).not.toBeChecked();
  await toggle.click();
  await expect(toggle).toBeChecked();
});

test("with the setting off the card never asks the API", async ({ mount, page }) => {
  await mockSummary(page, answer());
  await page.addInitScript(() => localStorage.setItem("kiki.summary.off", "1"));
  let asked = 0;
  page.on("request", (request) => {
    if (request.url().includes("/summary")) asked++;
  });
  await mount(<KikiSummaryStory />);
  await expect(page.getByRole("combobox")).toBeVisible();
  expect(asked).toBe(0);
});
