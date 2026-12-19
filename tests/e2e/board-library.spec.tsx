import { expect, test, type Page } from "@playwright/experimental-ct-react";
import { BoardLibraryStory } from "./stories";

const FIRST_CALL = { timeout: 10_000 };
const cors = { "access-control-allow-origin": "*", "access-control-allow-methods": "*", "access-control-allow-headers": "*" };
const board = (id: string, title: string, over = {}) => ({ id, title, description: null, color: null, key: "KI", accessMode: "organization", organization: { id: "o1", name: "Acme" }, isOwner: true, canManage: true, favorite: false, lastOpenedAt: null, ...over });

/** The API behind the page; `calls` records each request. */
async function api(page: Page, calls: string[], { favoriteFails = false, libraryFails = false } = {}) {
  const boards = [board("b1", "Website"), board("b2", "Roadmap", { accessMode: "restricted", organization: { id: "o2", name: "Beta" } })];
  const starred = new Set<string>();
  await page.route("https://api.test/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    calls.push(`${request.method()} ${url.pathname}${url.search}`);
    const json = (body: unknown, status = 200) => route.fulfill({ status, json: body, headers: cors });
    if (url.pathname === "/v1/boards/library") {
      if (libraryFails) return json({ error: "boom" }, 500);
      const tab = url.searchParams.get("tab");
      const q = url.searchParams.get("q")?.toLowerCase();
      let list = boards.map((row) => ({ ...row, favorite: starred.has(row.id) }));
      if (tab === "favorites") list = list.filter((row) => row.favorite);
      if (tab === "private") list = list.filter((row) => row.accessMode === "restricted");
      if (tab === "recent" || tab === "shared") list = [];
      if (q) list = list.filter((row) => row.title.toLowerCase().includes(q));
      return json(list);
    }
    const id = url.pathname.split("/")[3]!;
    if (favoriteFails) return json({ error: "boom" }, 500);
    if (request.method() === "PUT") starred.add(id);
    else starred.delete(id);
    return json({ favorite: starred.has(id) });
  });
}

test("Collections groups the boards by organization and marks the private one", async ({ mount, page }) => {
  await api(page, []);
  await mount(<BoardLibraryStory />);
  await expect(page.getByRole("heading", { name: "Acme" })).toBeVisible(FIRST_CALL);
  await expect(page.getByRole("heading", { name: "Beta" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Private board" })).toHaveCount(1);
  await expect(page.getByText("1/4 completed").first()).toBeVisible();
});

test("starring shows the board in Favorites, and unstarring there removes it", async ({ mount, page }) => {
  const calls: string[] = [];
  await api(page, calls);
  await mount(<BoardLibraryStory />);
  await page.getByRole("button", { name: "Add Website to favorites" }).click(FIRST_CALL);
  await expect(page.getByRole("button", { name: "Remove Website from favorites" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("tab", { name: "Favorites" }).click();
  await expect(page.getByRole("heading", { name: "Website" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Roadmap" })).toHaveCount(0);
  await page.getByRole("button", { name: "Remove Website from favorites" }).click();
  await expect(page.getByText("Star a board to keep it here.")).toBeVisible();
  expect(calls).toContain("PUT /v1/boards/b1/favorite");
  expect(calls).toContain("DELETE /v1/boards/b1/favorite");
});

test("the star goes back when the API refuses", async ({ mount, page }) => {
  await api(page, [], { favoriteFails: true });
  await mount(<BoardLibraryStory />);
  await page.getByRole("button", { name: "Add Website to favorites" }).click(FIRST_CALL);
  await expect(page.getByRole("button", { name: "Add Website to favorites" })).toHaveAttribute("aria-pressed", "false");
});

test("the search asks the API, and says when nothing matches; arrows move between tabs", async ({ mount, page }) => {
  const calls: string[] = [];
  await api(page, calls);
  await mount(<BoardLibraryStory />);
  await expect(page.getByRole("heading", { name: "Website" })).toBeVisible(FIRST_CALL);
  await page.getByRole("searchbox", { name: "Search boards" }).fill("road");
  await expect(page.getByRole("heading", { name: "Website" })).toHaveCount(0);
  expect(calls).toContain("GET /v1/boards/library?tab=collections&q=road");
  await page.getByRole("searchbox", { name: "Search boards" }).fill("zzz");
  await expect(page.getByText('No board matches "zzz" here.')).toBeVisible();
  await page.getByRole("tab", { name: "Collections" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Recent" })).toHaveAttribute("aria-selected", "true");
});

test("when the Library cannot be read the boards stay reachable", async ({ mount, page }) => {
  await api(page, [], { libraryFails: true });
  await mount(<BoardLibraryStory />);
  await expect(page.getByRole("alert")).toContainText("could not be loaded", FIRST_CALL);
  await expect(page.getByRole("heading", { name: "b1" })).toBeVisible();
});
