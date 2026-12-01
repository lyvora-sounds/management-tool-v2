import { expect, test, type Page } from "@playwright/experimental-ct-react";
import { RoadmapStory } from "./stories";

const cors = { "access-control-allow-origin": "*" };

const blocks = (id: string, from: string, to: string) => ({ id, type: "blocks", fromTaskId: from, toTaskId: to });

async function mockApi(page: Page, relations: unknown[]) {
  const patches: { id: string; body: { startDate: string | null; dueDate: string | null } }[] = [];
  await page.route("https://api.test/v1/boards/b1/relations", (route) => route.fulfill({ json: { relations }, headers: cors }));
  await page.route("https://api.test/v1/tasks/*", (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "PATCH", "access-control-allow-headers": "*" } });
    patches.push({ id: request.url().split("/").pop()!, body: request.postDataJSON() });
    return route.fulfill({ json: { success: true }, headers: cors });
  });
  return patches;
}

const chain = [blocks("r1", "a", "b"), blocks("r2", "b", "c")];

test("draws a bar for each ticket with dates, a line for each block, and keeps the others in a list", async ({ mount, page }) => {
  await mockApi(page, chain);
  await mount(<RoadmapStory />);
  await expect(page.getByTestId("roadmap-bar")).toHaveCount(3);
  await expect(page.getByTestId("roadmap-edge")).toHaveCount(2);
  await page.getByTestId("roadmap-unscheduled").locator("summary").click();
  await expect(page.getByTestId("roadmap-unscheduled")).toContainText("KI-00004");
  await expect(page.getByTestId("roadmap-unscheduled")).toContainText("Without dates (1)");
});

test("a ticket that starts before its blocker ends is flagged on the line, on the bar and in the list on top", async ({ mount, page }) => {
  await mockApi(page, chain);
  await mount(<RoadmapStory />);
  await expect(page.getByTestId("roadmap-edge").and(page.locator("[data-conflict]"))).toHaveCount(1);
  const conflicts = page.getByTestId("roadmap-conflicts");
  await expect(conflicts).toContainText("1 conflict");
  await conflicts.locator("summary").click();
  await expect(conflicts).toContainText("KI-00002");
  await expect(conflicts).toContainText("starts 5 days before it can, blocked by");
  await expect(page.getByRole("button", { name: /^KI-00002 Ticket b.*starts before its blocker ends/ })).toBeVisible();
});

test("shows the critical path with its length", async ({ mount, page }) => {
  await mockApi(page, chain);
  await mount(<RoadmapStory />);
  await expect(page.getByText("Critical path: 3 tickets, 33 days")).toBeVisible();
  await expect(page.getByTestId("roadmap-edge").and(page.locator("[data-critical]"))).toHaveCount(2);
});

test("draws no line and no warning when nothing blocks anything", async ({ mount, page }) => {
  await mockApi(page, [{ id: "r", type: "relates_to", fromTaskId: "a", toTaskId: "b" }]);
  await mount(<RoadmapStory />);
  await expect(page.getByTestId("roadmap-bar")).toHaveCount(3);
  await expect(page.getByTestId("roadmap-edge")).toHaveCount(0);
  await expect(page.getByTestId("roadmap-conflicts")).toHaveCount(0);
});

test("clicking a bar opens the ticket", async ({ mount, page }) => {
  await mockApi(page, []);
  await mount(<RoadmapStory canEdit={false} />);
  const opened = page.evaluate(() => new Promise<string>((resolve) => window.addEventListener("app:replace", (event) => resolve((event as CustomEvent<string>).detail), { once: true })));
  await page.getByRole("button", { name: /^KI-00003 Ticket c/ }).click();
  expect(await opened).toContain("taskId=c");
});

test("the arrow keys follow a line to the ticket it blocks and back to its blocker", async ({ mount, page }) => {
  await mockApi(page, chain);
  await mount(<RoadmapStory />);
  await expect(page.getByTestId("roadmap-edge")).toHaveCount(2);
  await page.getByRole("button", { name: /^KI-00001 Ticket a/ }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("button", { name: /^KI-00002 Ticket b/ })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("button", { name: /^KI-00003 Ticket c/ })).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("button", { name: /^KI-00002 Ticket b/ })).toBeFocused();
});

test("the lines are also written out for a screen reader", async ({ mount, page }) => {
  await mockApi(page, chain);
  await mount(<RoadmapStory />);
  const list = page.getByRole("region", { name: "Dependencies" });
  await expect(list).toContainText("KI-00001 blocks KI-00002");
  await expect(list).toContainText("KI-00002 blocks KI-00003");
});

test("dragging a bar moves its start and due dates by whole days", async ({ mount, page }) => {
  const patches = await mockApi(page, []);
  await mount(<RoadmapStory />);
  const bar = page.getByRole("button", { name: /^KI-00003 Ticket c/ });
  const box = (await bar.boundingBox())!;
  await page.mouse.move(box.x + 10, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 10 + 16 * 3 + 2, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect.poll(() => patches.length).toBe(1);
  expect(patches[0].id).toBe("c");
  expect(new Date(patches[0].body.startDate!).getDate()).toBe(4);
  expect(new Date(patches[0].body.dueDate!).getDate()).toBe(8);
});

test("refuses a move that takes a ticket out of its quarter, and says why", async ({ mount, page }) => {
  const patches = await mockApi(page, []);
  const quarters = [{ key: "2027-Q1", startDate: "2027-01-01T00:00:00.000Z", endDate: "2027-03-31T23:59:59.999Z" }];
  await mount(<RoadmapStory quarters={quarters} quarterOfC="2027-Q1" />);
  const bar = page.getByRole("button", { name: /^KI-00003 Ticket c/ });
  const box = (await bar.boundingBox())!;
  await page.mouse.move(box.x + 10, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 10 + 16 * 40, box.y + box.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect(page.getByText("Ticket dates must fall inside the selected quarter")).toBeVisible();
  await page.waitForTimeout(200);
  expect(patches).toHaveLength(0);
});

test("a move inside the quarter goes through", async ({ mount, page }) => {
  const patches = await mockApi(page, []);
  const quarters = [{ key: "2027-Q1", startDate: "2027-01-01T00:00:00.000Z", endDate: "2027-03-31T23:59:59.999Z" }];
  await mount(<RoadmapStory quarters={quarters} quarterOfC="2027-Q1" />);
  const bar = page.getByRole("button", { name: /^KI-00003 Ticket c/ });
  const box = (await bar.boundingBox())!;
  await page.mouse.move(box.x + 10, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 10 + 16 * 3, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect.poll(() => patches.length).toBe(1);
});

test("someone who can only read cannot drag a bar", async ({ mount, page }) => {
  const patches = await mockApi(page, []);
  await mount(<RoadmapStory canEdit={false} />);
  const bar = page.getByRole("button", { name: /^KI-00003 Ticket c/ });
  const box = (await bar.boundingBox())!;
  await page.mouse.move(box.x + 10, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 80, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(200);
  expect(patches).toHaveLength(0);
});

test("switching the zoom narrows the timeline", async ({ mount, page }) => {
  await mockApi(page, []);
  await mount(<RoadmapStory />);
  const bar = page.getByRole("button", { name: /^KI-00001 Ticket a/ });
  const month = (await bar.boundingBox())!.width;
  await page.getByRole("button", { name: "Quarter" }).click();
  await expect(page.getByRole("button", { name: "Quarter" })).toHaveAttribute("aria-pressed", "true");
  expect((await bar.boundingBox())!.width).toBeLessThan(month);
});
