import { expect, test } from "@playwright/experimental-ct-react";
import { TaskCommentsStory } from "./stories";

const comments = [
  { id: "c1", content: "First", createdAt: "2026-11-20T10:00:00.000Z", user: { name: "Ana", email: "ana@example.com" } },
  { id: "c2", content: "Second", createdAt: "2026-11-20T11:00:00.000Z", user: { name: "Luis", email: "luis@example.com" } },
];

const logEntry = (id: string, createdAt: string, actor: string) => ({
  id,
  type: "task_moved",
  message: JSON.stringify({ k: "activity.ticketMoved", p: { actor, ticket: "Checkout", from: "To do", to: "Done" } }),
  boardId: "b1",
  userId: "u1",
  createdAt,
  references: [],
});

async function mockActivity(page: import("@playwright/experimental-ct-react").Page, pages: { entries: unknown[]; nextCursor: string | null }[]) {
  let call = 0;
  await page.route("https://api.test/v1/tasks/task-1/activity**", (route) =>
    route.fulfill({ json: pages[Math.min(call++, pages.length - 1)], headers: { "access-control-allow-origin": "*" } }),
  );
}

async function mockComments(page: import("@playwright/experimental-ct-react").Page, body: unknown) {
  await page.route("https://api.test/v1/tasks/task-1/comments", (route) =>
    route.fulfill({ json: body, headers: { "access-control-allow-origin": "*" } }),
  );
}

test("the AI shortcuts are one menu next to Send, not three chips above the text box", async ({ mount, page }) => {
  await mockComments(page, []);
  await mount(<TaskCommentsStory />);

  await expect(page.getByRole("button", { name: "Summarize" })).toHaveCount(0);
  await page.getByRole("button", { name: "Ask Kiki" }).click();
  await expect(page.getByRole("menuitem", { name: "Summarize" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Suggest priority" })).toBeVisible();

  await page.getByRole("menuitem", { name: "Summarize" }).click();
  await expect(page.getByRole("combobox")).toHaveValue(/^@Kiki .*2 sentences/);
  // the focus goes back to the text box on the next frame, so wait for it instead of reading it at once
  await expect(page.getByRole("combobox")).toBeFocused();
});

test("tells its owner how many comments there are once they are loaded", async ({ mount, page }) => {
  await mockComments(page, comments);
  const counts: number[] = [];
  await mount(<TaskCommentsStory onCount={(count) => counts.push(count)} />);

  await expect(page.getByText("Second")).toBeVisible();
  expect(counts).toContain(2);
  expect(counts).not.toContain(0); // nothing is reported while the first fetch is still running

});

test("comments and history are one stream in time order, and the filters narrow it", async ({ mount, page }) => {
  await mockComments(page, comments);
  await mockActivity(page, [
    { entries: [logEntry("h2", "2026-11-20T10:30:00.000Z", "Bea"), logEntry("h1", "2026-11-20T09:00:00.000Z", "Ana")], nextCursor: null },
  ]);
  await mount(<TaskCommentsStory />);

  await expect(page.getByText("Second")).toBeVisible();
  const texts = await page.locator("p, div").filter({ hasText: /^(First|Second)$|moved/ }).allInnerTexts();
  const flat = texts.join("|");
  expect(flat.indexOf("Ana moved")).toBeLessThan(flat.indexOf("First"));
  expect(flat.indexOf("First")).toBeLessThan(flat.indexOf("Bea moved"));
  expect(flat.indexOf("Bea moved")).toBeLessThan(flat.indexOf("Second"));

  await page.getByRole("radio", { name: "History" }).click();
  await expect(page.getByText("Second")).toHaveCount(0);
  await expect(page.getByText(/Bea moved/)).toBeVisible();

  await page.getByRole("radio", { name: "Comments" }).click();
  await expect(page.getByText(/Bea moved/)).toHaveCount(0);
  await expect(page.getByText("Second")).toBeVisible();
});

test("without history there are no filters, so the panel looks as it always did", async ({ mount, page }) => {
  await mockComments(page, comments);
  await mockActivity(page, [{ entries: [], nextCursor: null }]);
  await mount(<TaskCommentsStory />);
  await expect(page.getByText("Second")).toBeVisible();
  await expect(page.getByRole("radiogroup")).toHaveCount(0);
});

test("a long history is paged: the button brings the older entries", async ({ mount, page }) => {
  await mockComments(page, comments);
  await mockActivity(page, [
    { entries: [logEntry("h2", "2026-11-20T10:30:00.000Z", "Bea")], nextCursor: "h2" },
    { entries: [logEntry("h1", "2026-11-19T09:00:00.000Z", "Ana")], nextCursor: null },
  ]);
  await mount(<TaskCommentsStory />);

  await expect(page.getByText(/Bea moved/)).toBeVisible();
  await page.getByRole("button", { name: "Show earlier history" }).click();
  await expect(page.getByText(/Ana moved/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Show earlier history" })).toHaveCount(0);
});
