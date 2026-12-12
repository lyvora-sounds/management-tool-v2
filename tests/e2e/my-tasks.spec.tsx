import { expect, test } from "@playwright/experimental-ct-react";
import { MyTasksStory } from "./stories";

const cors = { "access-control-allow-origin": "*", "access-control-allow-methods": "*", "access-control-allow-headers": "*" };
const row = (n: number) => ({
  id: `t${n}`, title: `Ticket number ${n}`, completed: false, priority: "medium", dueDate: null, assigneeId: "u1", qaId: null,
  list: { id: "l1", title: "To do", board: { id: "b1", title: "Plan", color: null, list: [{ id: "l1", title: "To do", order: 0 }] } },
  labels: [], subtasks: [], collaborators: [], _count: { comments: 0, attachments: 0 },
});
test.use({ timezoneId: "UTC" });

const counts = { total: 5, pending: 5, completed: 0, overdue: 0, dueToday: 0 };

test("'Load more' asks for the next page with the cursor and appends it", async ({ mount, page }) => {
  const urls: string[] = [];
  await page.route("https://api.test/v1/me/tasks**", (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    urls.push(route.request().url());
    return route.fulfill({ json: { userId: "u1", boards: [], tasks: [row(3), row(4)], nextCursor: null, counts }, headers: cors });
  });
  await mount(<MyTasksStory count={2} nextCursor="t2" total={5} />);
  await expect(page.getByText("Showing 2 of 5 tickets")).toBeAttached();

  await page.getByRole("button", { name: "Load more" }).click();
  await expect(page.getByText("Ticket number 4")).toBeAttached();
  await expect(page.getByText("Ticket number 1")).toBeAttached();
  await expect(page.getByRole("button", { name: "Load more" })).toHaveCount(0);

  const url = new URL(urls[0]!);
  expect(url.searchParams.get("cursor")).toBe("t2");
  expect(url.searchParams.get("status")).toBe("pending");
  expect(url.searchParams.get("limit")).toBe("30");
});

test("changing a filter asks the server again instead of filtering what is loaded", async ({ mount, page }) => {
  const urls: string[] = [];
  await page.route("https://api.test/v1/me/tasks**", (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    urls.push(route.request().url());
    return route.fulfill({ json: { userId: "u1", boards: [], tasks: [{ ...row(9), title: "Ticket nine" }], nextCursor: null, counts }, headers: cors });
  });
  await mount(<MyTasksStory count={2} nextCursor="t2" total={5} />);
  await page.getByPlaceholder("Search tickets or boards...").fill("nine");
  await expect(page.getByText("Ticket nine")).toBeAttached();
  await expect(page.getByText("Ticket number 1", { exact: true })).toHaveCount(0);
  expect(new URL(urls[urls.length - 1]!).searchParams.get("q")).toBe("nine");
});

test.describe("a person outside the server's time zone", () => {
  test.use({ timezoneId: "America/Bogota" });

  test("gets the first page asked again once, with their own today, so overdue and due today are theirs", async ({ mount, page }) => {
    const urls: string[] = [];
    await page.route("https://api.test/v1/me/tasks**", (route) => {
      if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
      urls.push(route.request().url());
      return route.fulfill({ json: { userId: "u1", boards: [], tasks: [row(1)], nextCursor: null, counts: { ...counts, overdue: 3 } }, headers: cors });
    });
    await mount(<MyTasksStory count={1} total={1} />);
    await expect(page.getByText("3 overdue")).toBeAttached();
    expect(urls).toHaveLength(1);
    const params = new URL(urls[0]!).searchParams;
    expect(new Date(params.get("dayStart")!).getUTCHours()).toBe(5);
    expect(new Date(params.get("dayEnd")!).getTime() - new Date(params.get("dayStart")!).getTime()).toBe(24 * 60 * 60 * 1000);
  });
});
