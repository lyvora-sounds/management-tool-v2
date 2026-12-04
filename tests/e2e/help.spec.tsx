import { expect, test } from "@playwright/experimental-ct-react";
import { HelpSearchStory } from "./stories";

test("lists the guides and links each one", async ({ mount, page }) => {
  await mount(<HelpSearchStory />);
  await expect(page.getByRole("link", { name: /Work with Kiki/ })).toHaveAttribute("href", "/help/kiki");
  await expect(page.getByRole("link", { name: /Write and organize tickets/ })).toHaveAttribute("href", "/help/tickets");
  await expect(page.getByText("5 steps")).toHaveCount(2);
});

test("filters as you type over the whole text of a guide, and says when nothing matches", async ({ mount, page }) => {
  await mount(<HelpSearchStory />);
  const search = page.getByRole("searchbox", { name: "Search the help center" });
  await search.fill("dependencies");
  await expect(page.getByRole("link", { name: /Work with Kiki/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Write and organize tickets/ })).toHaveCount(0);
  await search.fill("slash menu");
  await expect(page.getByRole("link", { name: /Write and organize tickets/ })).toBeVisible();
  await search.fill("zzzz");
  await expect(page.getByText("No guide matches your search.").first()).toBeVisible();
});
