import { expect, test, type Page } from "@playwright/experimental-ct-react";
import { McpSettingsStory } from "./stories";

// apiFetch waits up to 3 s for Clerk's browser SDK, which the harness does not load, before its first call.
const FIRST_CALL = { timeout: 10_000 };
const cors = { "access-control-allow-origin": "*", "access-control-allow-methods": "*", "access-control-allow-headers": "*" };

type Mock = { created: Array<Record<string, unknown>>; usedAt: string | null };

/** The API the MCP section reads: one organization with one board, the tokens (the one made here shows once it exists). */
async function api(page: Page): Promise<Mock> {
  const mock: Mock = { created: [], usedAt: null };
  await page.route("https://api.test/v1/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    if (path === "/v1/organizations") return route.fulfill({ json: [{ id: "o1", name: "Acme", role: "owner", boards: [{ id: "b1", title: "Main", canIssueToken: true }] }], headers: cors });
    if (path === "/v1/boards") return route.fulfill({ json: [{ id: "b1", title: "Main" }], headers: cors });
    if (path === "/v1/settings/mcp/tokens") {
      if (request.method() === "POST") {
        mock.created.push(request.postDataJSON());
        return route.fulfill({ json: { id: "t1", name: "Grok Build", tokenPrefix: "kiki_secr", token: "kiki_secret123", scopes: ["tickets:read"], fullAccess: true, organization: null, board: null, lastUsedAt: null, createdAt: "2026-12-13T10:00:00Z" }, headers: cors });
      }
      return route.fulfill({
        json: mock.created.length ? [{ id: "t1", name: "Grok Build", tokenPrefix: "kiki_secr", scopes: ["tickets:read"], fullAccess: true, organization: null, board: null, lastUsedAt: mock.usedAt, createdAt: "2026-12-13T10:00:00Z" }] : [],
        headers: cors,
      });
    }
    return route.fulfill({ json: [], headers: cors });
  });
  return mock;
}

test("offers ChatGPT, Claude, Grok Build and Other, with the scopes and write access folded under Advanced", async ({ mount, page }) => {
  await api(page);
  await mount(<McpSettingsStory />);
  for (const name of ["ChatGPT", "Claude", "Grok Build", "Other"]) {
    await expect(page.getByRole("button", { name, exact: true })).toBeVisible(FIRST_CALL);
  }
  await expect(page.getByTestId("mcp-advanced")).not.toHaveAttribute("open", "");
  // Cursor is no longer offered separately, and Grok / Gemini CLI remain examples under Other.
  await expect(page.getByRole("button", { name: "Cursor", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Grok", exact: true })).toHaveCount(0);
});

test("Grok Build: a personal read-only token named after the app goes into the configuration, and the first call shows as connected", async ({ mount, page }) => {
  const mock = await api(page);
  await mount(<McpSettingsStory />);
  await page.getByRole("button", { name: "Grok Build", exact: true }).dispatchEvent("click");
  // Before the token, the snippet keeps its placeholder.
  await expect(page.getByTestId("mcp-snippet")).toContainText("kiki_YOUR_TOKEN", FIRST_CALL);
  // ...and it cannot be copied: an agent that got the placeholder would be refused with a 401.
  await expect(page.getByTestId("mcp-needs-token")).toBeVisible();
  await expect(page.getByTestId("mcp-snippet").locator("xpath=..").getByRole("button", { name: "Copy" })).toBeDisabled();
  await page.getByRole("button", { name: "Create token" }).dispatchEvent("click");
  await expect(page.getByTestId("mcp-snippet")).toContainText("Bearer kiki_secret123", FIRST_CALL);
  await expect(page.getByTestId("mcp-needs-token")).toHaveCount(0);
  await expect(page.getByTestId("mcp-snippet").locator("xpath=..").getByRole("button", { name: "Copy" })).toBeEnabled();
  expect(mock.created).toEqual([{ name: "Grok Build", access: "read" }]);
  await expect(page.getByTestId("mcp-connection-status")).toHaveText("Waiting for your app’s first call…");
  mock.usedAt = "2026-12-13T10:05:00Z";
  await expect(page.getByTestId("mcp-connection-status")).toContainText("Connected. Last used", { timeout: 12_000 });
});
