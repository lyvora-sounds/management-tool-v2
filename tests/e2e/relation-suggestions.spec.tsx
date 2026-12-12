import { expect, test, type Page } from "@playwright/experimental-ct-react";
import { RoadmapStory, TaskSuggestionsStory } from "./stories";

const cors = { "access-control-allow-origin": "*", "access-control-allow-methods": "*", "access-control-allow-headers": "*" };

const ref = (id: string, n: number) => ({ id, key: `KI-0000${n}`, title: `Ticket ${id}` });
const suggestion = (from: string, fromN: number, to: string, toN: number, reason = "It needs the endpoint.") => ({ from: ref(from, fromN), to: ref(to, toN), reason });

type Calls = { asked: number; accepted: { url: string; body: unknown }[]; dismissed: unknown[] };

/** The API behind the roadmap: the board's relations, Kiki's suggestions, and what is sent when one is accepted or dismissed. */
async function mockApi(page: Page, opts: { answer?: { status?: number; body: unknown }; accept?: { status: number; body: unknown }; dismiss?: { status: number } } = {}) {
  const calls: Calls = { asked: 0, accepted: [], dismissed: [] };
  let relations: unknown[] = [];
  const answer = opts.answer ?? { body: { suggestions: [suggestion("a", 1, "c", 3)], generatedAt: "2026-12-04T10:00:00.000Z" } };
  await page.route("https://api.test/v1/boards/b1/relations", (route) => route.fulfill({ json: { relations }, headers: cors }));
  await page.route("https://api.test/v1/boards/b1/relation-suggestions", (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    calls.asked++;
    return route.fulfill({ status: answer.status ?? 200, json: answer.body, headers: cors });
  });
  await page.route("https://api.test/v1/boards/b1/relation-suggestions/dismiss", (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    calls.dismissed.push(route.request().postDataJSON());
    const status = opts.dismiss?.status ?? 200;
    return route.fulfill({ status, json: status === 200 ? { success: true } : { error: "boom" }, headers: cors });
  });
  await page.route("https://api.test/v1/tasks/*/relations", (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    calls.accepted.push({ url: request.url(), body: request.postDataJSON() });
    const reply = opts.accept ?? { status: 201, body: { id: "r9", type: "blocks", direction: "outgoing", createdAt: "2026-12-04T10:00:00.000Z", task: { id: "c", key: "KI-00003", title: "Ticket c", completed: false, archived: false } } };
    if (reply.status === 201) relations = [{ id: "r9", type: "blocks", fromTaskId: "a", toTaskId: "c" }];
    return route.fulfill({ status: reply.status, json: reply.body, headers: cors });
  });
  return calls;
}

test("asks only when the button is pressed, and lists what Kiki proposes with its reason and a dotted line", async ({ mount, page }) => {
  const calls = await mockApi(page);
  await mount(<RoadmapStory />);
  await page.waitForTimeout(300);
  expect(calls.asked).toBe(0);
  await expect(page.getByTestId("roadmap-suggestions")).toHaveCount(0);

  await page.getByTestId("roadmap-suggest").click();
  const panel = page.getByTestId("roadmap-suggestions");
  await expect(panel).toContainText("1 dependency suggested by Kiki");
  await expect(panel).toContainText("KI-00001");
  await expect(panel).toContainText("KI-00003");
  await expect(panel).toContainText("It needs the endpoint.");
  await expect(page.getByTestId("roadmap-suggested-edge")).toHaveCount(1);
  // A suggestion is not a relation: no real line, no conflict, nothing created.
  await expect(page.getByTestId("roadmap-edge")).toHaveCount(0);
  expect(calls.asked).toBe(1);
  expect(calls.accepted).toEqual([]);
});

test("accepting turns it into a real relation through the ordinary relations route, and the dotted line becomes a line", async ({ mount, page }) => {
  const calls = await mockApi(page);
  await mount(<RoadmapStory />);
  await page.getByTestId("roadmap-suggest").click();
  await page.getByRole("button", { name: "Accept: KI-00001 blocks KI-00003" }).click();
  await expect(page.getByTestId("roadmap-suggestions")).toHaveCount(0);
  await expect(page.getByTestId("roadmap-suggested-edge")).toHaveCount(0);
  await expect(page.getByTestId("roadmap-edge")).toHaveCount(1);
  expect(calls.accepted).toEqual([{ url: "https://api.test/v1/tasks/a/relations", body: { type: "blocks", taskId: "c" } }]);
});

test("dismissing removes it and tells the API which pair, in which direction", async ({ mount, page }) => {
  const calls = await mockApi(page);
  await mount(<RoadmapStory />);
  await page.getByTestId("roadmap-suggest").click();
  await page.getByRole("button", { name: "Dismiss: KI-00001 blocks KI-00003" }).click();
  await expect(page.getByTestId("roadmap-suggestions")).toHaveCount(0);
  await expect(page.getByTestId("roadmap-suggested-edge")).toHaveCount(0);
  expect(calls.dismissed).toEqual([{ fromTaskId: "a", toTaskId: "c" }]);
  expect(calls.accepted).toEqual([]);
});

test("a dismissal that failed brings the suggestion back and says so", async ({ mount, page }) => {
  await mockApi(page, { dismiss: { status: 500 } });
  await mount(<RoadmapStory />);
  await page.getByTestId("roadmap-suggest").click();
  await page.getByRole("button", { name: "Dismiss: KI-00001 blocks KI-00003" }).click();
  await expect(page.getByText("The suggestion could not be dismissed")).toBeVisible();
  await expect(page.getByTestId("roadmap-suggestions")).toContainText("KI-00003");
});

test("a suggestion the API refuses (a loop or a relation made meanwhile) shows its message and is dropped", async ({ mount, page }) => {
  await mockApi(page, { accept: { status: 409, body: { error: "relation_loop", message: "That would make the tickets block each other in a loop" } } });
  await mount(<RoadmapStory />);
  await page.getByTestId("roadmap-suggest").click();
  await page.getByRole("button", { name: "Accept: KI-00001 blocks KI-00003" }).click();
  await expect(page.getByText("That would make the tickets block each other in a loop")).toBeVisible();
  await expect(page.getByTestId("roadmap-suggestions")).toHaveCount(0);
});

test("says why there is nothing: no key, nothing new, too many requests, or an error", async ({ mount, page }) => {
  for (const [answer, message] of [
    [{ body: { suggestions: [], generatedAt: null, reason: "no_key" } }, "Kiki needs an AI key to suggest dependencies."],
    [{ body: { suggestions: [], generatedAt: "2026-12-04T10:00:00.000Z" } }, "Kiki found no new dependencies."],
    [{ body: { suggestions: [], generatedAt: null, reason: "unavailable" } }, "Kiki could not answer. Try again in a moment."],
    [{ status: 429, body: { error: "rate_limited" } }, "Too many requests in a row. Try again in a minute."],
    [{ status: 500, body: { error: "boom" } }, "The suggestions could not be loaded."],
  ] as const) {
    await page.unroute("**/*");
    await mockApi(page, { answer });
    const component = await mount(<RoadmapStory />);
    await page.getByTestId("roadmap-suggest").click();
    await expect(page.getByTestId("roadmap-suggest-status")).toHaveText(message);
    await expect(page.getByTestId("roadmap-suggestions")).toHaveCount(0);
    await component.unmount();
  }
});

test("someone who cannot edit the board has no button to ask", async ({ mount, page }) => {
  await mockApi(page);
  await mount(<RoadmapStory canEdit={false} />);
  await expect(page.getByTestId("roadmap-bar").first()).toBeVisible();
  await expect(page.getByTestId("roadmap-suggest")).toHaveCount(0);
});

test("the ticket shows the suggestions that involve it, and accepting adds the relation to its list", async ({ mount, page }) => {
  const calls = await mockApi(page, {
    answer: { body: { suggestions: [suggestion("t1", 1, "x", 7, "The page needs the endpoint."), suggestion("y", 8, "z", 9)], generatedAt: "2026-12-04T10:00:00.000Z" } },
    accept: { status: 201, body: { id: "r5", type: "blocks", direction: "outgoing", createdAt: "2026-12-04T10:00:00.000Z", task: { id: "x", key: "KI-00007", title: "Ticket x", completed: false, archived: false } } },
  });
  await page.route("https://api.test/v1/tasks/t1/relations", async (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    if (request.method() === "POST") {
      calls.accepted.push({ url: request.url(), body: request.postDataJSON() });
      return route.fulfill({ status: 201, json: { id: "r5", type: "blocks", direction: "outgoing", createdAt: "2026-12-04T10:00:00.000Z", task: { id: "x", key: "KI-00007", title: "Ticket x", completed: false, archived: false } }, headers: cors });
    }
    return route.fulfill({ json: { relations: [] }, headers: cors });
  });
  await mount(<TaskSuggestionsStory />);
  await expect(page.getByTestId("task-relation-suggestions")).toHaveCount(0);

  await page.getByRole("button", { name: "ask kiki" }).click();
  const box = page.getByTestId("task-relation-suggestions");
  await expect(box).toContainText("Would block");
  await expect(box).toContainText("KI-00007");
  await expect(box).toContainText("The page needs the endpoint.");
  // The other proposal does not involve this ticket.
  await expect(page.getByTestId("relation-suggestion")).toHaveCount(1);

  await box.getByRole("button", { name: /^Accept/ }).click();
  await expect(box).toHaveCount(0);
  await expect(page.getByRole("group", { name: "Blocks" })).toContainText("KI-00007");
  expect(calls.accepted).toEqual([{ url: "https://api.test/v1/tasks/t1/relations", body: { type: "blocks", taskId: "x" } }]);
});

test("in the ticket that would be blocked, accepting asks for depends_on from its own side", async ({ mount, page }) => {
  const calls = await mockApi(page, { answer: { body: { suggestions: [suggestion("x", 7, "t1", 1)], generatedAt: "2026-12-04T10:00:00.000Z" } } });
  await page.route("https://api.test/v1/tasks/t1/relations", async (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    if (request.method() === "POST") {
      calls.accepted.push({ url: request.url(), body: request.postDataJSON() });
      return route.fulfill({ status: 201, json: { id: "r6", type: "blocks", direction: "incoming", createdAt: "2026-12-04T10:00:00.000Z", task: { id: "x", key: "KI-00007", title: "Ticket x", completed: false, archived: false } }, headers: cors });
    }
    return route.fulfill({ json: { relations: [] }, headers: cors });
  });
  await mount(<TaskSuggestionsStory />);
  await page.getByRole("button", { name: "ask kiki" }).click();
  await expect(page.getByTestId("task-relation-suggestions")).toContainText("Would be blocked by");
  await page.getByTestId("task-relation-suggestions").getByRole("button", { name: /^Accept/ }).click();
  await expect(page.getByRole("group", { name: "Blocked by" })).toContainText("KI-00007");
  expect(calls.accepted).toEqual([{ url: "https://api.test/v1/tasks/t1/relations", body: { type: "depends_on", taskId: "x" } }]);
});
