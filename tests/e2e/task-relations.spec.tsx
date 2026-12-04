import { expect, test, type Page } from "@playwright/experimental-ct-react";
import { BoardRelationsStory, TaskRelationsStory } from "./stories";

const cors = { "access-control-allow-origin": "*" };

const rel = (id: string, type: string, direction: string, task: Record<string, unknown> = {}) => ({
  id,
  type,
  direction,
  createdAt: "2026-12-01T10:00:00.000Z",
  task: { id: `task-${id}`, key: `KI-0000${id}`, title: `Ticket ${id}`, completed: false, archived: false, ...task },
});

const candidates = [
  { id: "c1", key: "KI-00011", title: "Fix the login", completed: false },
  { id: "c2", key: "KI-00012", title: "Checkout page", completed: true },
  { id: "c3", key: "KI-00013", title: "Emails", completed: false },
];

type Calls = { posts: { type: string; taskId: string }[]; deletes: string[] };

/** The relations API: GET answers the list; POST and DELETE are recorded and answered as told. */
async function mockApi(page: Page, initial: unknown[], opts: { post?: { status: number; body: unknown } } = {}) {
  const calls: Calls = { posts: [], deletes: [] };
  let current = [...initial];
  await page.route("https://api.test/v1/tasks/t1/relations", async (route) => {
    const request = route.request();
    if (request.method() === "POST") {
      calls.posts.push(request.postDataJSON());
      const answer = opts.post ?? { status: 201, body: rel("9", "blocks", "outgoing", { id: "c1", key: "KI-00011", title: "Fix the login" }) };
      if (answer.status === 201) current = [...current, answer.body];
      return route.fulfill({ status: answer.status, json: answer.body, headers: cors });
    }
    return route.fulfill({ json: { relations: current }, headers: cors });
  });
  await page.route("https://api.test/v1/tasks/t1/relations/*", (route) => {
    calls.deletes.push(route.request().url().split("/").pop()!);
    current = current.filter((entry) => (entry as { id: string }).id !== calls.deletes.at(-1));
    return route.fulfill({ json: { success: true }, headers: cors });
  });
  await page.route("https://api.test/v1/boards/b1/relations", (route) => route.fulfill({ json: { relations: [] }, headers: cors }));
  return calls;
}

test("groups the relations by how they read from the ticket, each chip with its key, title and state", async ({ mount, page }) => {
  await mockApi(page, [
    rel("1", "blocks", "outgoing", { completed: true }),
    rel("2", "blocks", "incoming"),
    rel("3", "relates_to", "outgoing"),
    rel("4", "duplicates", "incoming", { archived: true }),
  ]);
  await mount(<TaskRelationsStory />);
  const region = page.getByRole("region", { name: "Relations of this ticket" });
  await expect(region.getByRole("group", { name: "Blocks" })).toContainText("KI-00001");
  await expect(region.getByRole("group", { name: "Blocked by" })).toContainText("Ticket 2");
  await expect(region.getByRole("group", { name: "Related" })).toContainText("Ticket 3");
  await expect(region.getByRole("group", { name: "Duplicates" })).toContainText("(Archived)");
  // The state is a colour, so it is also said in words.
  await expect(region.getByRole("button", { name: "Open KI-00001 Ticket 1" })).toContainText("Done");
  await expect(region.getByRole("button", { name: "Open KI-00002 Ticket 2" })).toContainText("Not done");
});

test("says the ticket is blocked while a ticket that blocks it is not done", async ({ mount, page }) => {
  await mockApi(page, [rel("2", "blocks", "incoming"), rel("3", "blocks", "incoming", { completed: true })]);
  await mount(<TaskRelationsStory />);
  await expect(page.getByTitle("Waiting for 1 ticket to be done")).toBeVisible();
});

test("does not say it is blocked once the tickets that block it are done, or when it only blocks others", async ({ mount, page }) => {
  await mockApi(page, [rel("2", "blocks", "incoming", { completed: true }), rel("3", "blocks", "outgoing")]);
  await mount(<TaskRelationsStory />);
  await expect(page.getByRole("button", { name: "Open KI-00002 Ticket 2" })).toBeVisible();
  await expect(page.getByTitle(/^Waiting for/)).toHaveCount(0);
});

test("clicking a chip opens that ticket", async ({ mount, page }) => {
  await mockApi(page, [rel("2", "relates_to", "outgoing")]);
  const opened: string[] = [];
  await mount(<TaskRelationsStory onOpen={(id) => opened.push(id)} />);
  await page.getByRole("button", { name: "Open KI-00002 Ticket 2" }).click();
  expect(opened).toEqual(["task-2"]);
});

test("someone who can only read sees the chips and no controls", async ({ mount, page }) => {
  await mockApi(page, [rel("2", "blocks", "incoming")]);
  await mount(<TaskRelationsStory canEdit={false} candidates={candidates} />);
  await expect(page.getByRole("button", { name: "Open KI-00002 Ticket 2" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add relation" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Remove relation/ })).toHaveCount(0);
});

test("nothing is drawn for a ticket with no relations until Relations is added from the menu", async ({ mount, page }) => {
  await mockApi(page, []);
  await mount(<TaskRelationsStory />);
  await expect(page.getByRole("region", { name: "Relations of this ticket" })).toHaveCount(0);
});

test("once added from the menu, an empty Relations shows the way to add one", async ({ mount, page }) => {
  await mockApi(page, []);
  await mount(<TaskRelationsStory revealed />);
  await expect(page.getByRole("button", { name: "Add relation" })).toBeVisible();
});

test("a viewer never sees an empty Relations", async ({ mount, page }) => {
  await mockApi(page, []);
  await mount(<TaskRelationsStory revealed canEdit={false} />);
  await expect(page.getByRole("region", { name: "Relations of this ticket" })).toHaveCount(0);
});

test("adds a relation: choose the type, search the board's tickets by key or title, pick one", async ({ mount, page }) => {
  const calls = await mockApi(page, [rel("2", "relates_to", "outgoing")]);
  let changed = 0;
  const counts: number[] = [];
  await mount(<TaskRelationsStory candidates={candidates} onChanged={() => changed++} onCount={(n) => counts.push(n)} />);
  await page.getByRole("button", { name: "Add relation" }).click();

  const types = page.getByRole("radiogroup", { name: "Type of relation" });
  await expect(types.getByRole("radio")).toHaveText(["Blocks", "Depends on", "Relates to", "Duplicates"]);
  await expect(types.getByRole("radio", { name: "Blocks" })).toHaveAttribute("aria-checked", "true");
  await types.getByRole("radio", { name: "Depends on" }).click();

  const search = page.getByRole("textbox", { name: "Search tickets by key or title" });
  await search.fill("check");
  await expect(page.getByRole("button", { name: /KI-00012/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /KI-00011/ })).toHaveCount(0);
  await search.fill("KI-00011");
  await page.getByRole("button", { name: /KI-00011 Fix the login/ }).click();

  await expect(page.getByRole("group", { name: "Blocks" })).toContainText("Fix the login");
  expect(calls.posts).toEqual([{ type: "depends_on", taskId: "c1" }]);
  expect(changed).toBe(1);
  expect(counts.at(-1)).toBe(2);
});

test("Enter in the search picks the first match", async ({ mount, page }) => {
  const calls = await mockApi(page, []);
  await mount(<TaskRelationsStory revealed candidates={candidates} />);
  await page.getByRole("button", { name: "Add relation" }).click();
  await page.getByRole("textbox", { name: "Search tickets by key or title" }).fill("emails");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: /^Open/ })).toHaveCount(1);
  expect(calls.posts).toEqual([{ type: "blocks", taskId: "c3" }]);
});

test("a loop or a duplicate shows the API's message and changes nothing", async ({ mount, page }) => {
  const message = "That would make the tickets block each other in a loop";
  const calls = await mockApi(page, [rel("2", "relates_to", "outgoing")], { post: { status: 409, body: { error: "relation_loop", message } } });
  let changed = 0;
  await mount(<TaskRelationsStory candidates={candidates} onChanged={() => changed++} />);
  await page.getByRole("button", { name: "Add relation" }).click();
  await page.getByRole("button", { name: /KI-00011/ }).click();
  await expect(page.getByText(message)).toBeVisible();
  expect(calls.posts).toHaveLength(1);
  expect(changed).toBe(0);
  // The picker stays open so the person can choose again, and no chip was added.
  await expect(page.getByRole("radiogroup", { name: "Type of relation" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Open/ })).toHaveCount(1);
});

test("removes a relation with its X", async ({ mount, page }) => {
  const calls = await mockApi(page, [rel("2", "blocks", "incoming"), rel("3", "relates_to", "outgoing")]);
  let changed = 0;
  await mount(<TaskRelationsStory onChanged={() => changed++} />);
  await page.getByRole("button", { name: "Remove relation with KI-00002 Ticket 2" }).click();
  await expect(page.getByRole("button", { name: "Open KI-00002 Ticket 2" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Open KI-00003 Ticket 3" })).toBeVisible();
  expect(calls.deletes).toEqual(["2"]);
  expect(changed).toBe(1);
});

test("the board marks the tickets that are waiting, and frees them when the blocker is done", async ({ mount, page }) => {
  await page.route("https://api.test/v1/boards/b1/relations", (route) =>
    route.fulfill({
      json: {
        relations: [
          { id: "r1", type: "blocks", fromTaskId: "a", toTaskId: "b" },
          { id: "r2", type: "blocks", fromTaskId: "b", toTaskId: "c" },
        ],
      },
      headers: cors,
    }),
  );
  await mount(<BoardRelationsStory />);
  await expect(page.getByTestId("blocked")).toHaveText("b,c");
  await page.getByRole("button", { name: "complete a" }).click();
  await expect(page.getByTestId("blocked")).toHaveText("c");
});

test("removing a relation does not ask first: it is done, and Undo puts it back", async ({ mount, page }) => {
  const calls = await mockApi(page, [rel("1", "blocks", "outgoing"), rel("2", "blocks", "incoming")]);
  await mount(<TaskRelationsStory />);
  await page.getByRole("button", { name: "Remove relation with KI-00001 Ticket 1" }).click();
  await expect(page.getByRole("button", { name: "Open KI-00001 Ticket 1" })).toHaveCount(0);
  await expect(page.getByText("Relation removed")).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("Relation restored")).toBeVisible();
  expect(calls.posts).toEqual([{ type: "blocks", taskId: "task-1" }]);
});
