import { expect, test } from "@playwright/experimental-ct-react";
import { TaskBranchStory } from "./stories";

async function mockDevelopment(page: import("@playwright/experimental-ct-react").Page, body: unknown) {
  await page.route("https://api.test/v1/tasks/task-1/development", (route) =>
    route.fulfill({ json: body, headers: { "access-control-allow-origin": "*" } }),
  );
}

test("the branch is one button with a menu: the command, the linked branches and where to connect a repository", async ({ mount, page }) => {
  await mockDevelopment(page, {
    connected: false,
    ticketKey: "KI-1",
    command: "git checkout -b KI-1-checkout",
    branches: [{ name: "KI-1-checkout", url: "https://github.com/org/repo/tree/KI-1-checkout" }],
  });
  await mount(<TaskBranchStory />);

  await page.getByRole("button", { name: "Branch" }).click();
  await expect(page.getByRole("menuitem", { name: /Copy command/ })).toBeVisible();
  await expect(page.getByText("git checkout -b KI-1-checkout")).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "KI-1-checkout", exact: true })).toHaveAttribute(
    "href",
    "https://github.com/org/repo/tree/KI-1-checkout",
  );
  await expect(page.getByRole("link", { name: "Organizations" })).toBeVisible();
});

test("nothing is drawn while the ticket has no development data", async ({ mount, page }) => {
  await page.route("https://api.test/v1/tasks/task-1/development", (route) =>
    route.fulfill({ status: 404, json: {}, headers: { "access-control-allow-origin": "*" } }),
  );
  await mount(<TaskBranchStory />);
  await expect(page.getByRole("button", { name: "Branch" })).toHaveCount(0);
});

test("the menu copies the branch name on its own, taken from the command", async ({ mount, page }) => {
  await mockDevelopment(page, {
    connected: true,
    ticketKey: "KI-7",
    command: "git checkout -b KI-7-fix-it origin/main",
    branches: [],
  });
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await mount(<TaskBranchStory />);

  await page.getByRole("button", { name: "Branch" }).click();
  await page.getByRole("menuitem", { name: /Copy branch name/ }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("KI-7-fix-it");
});
