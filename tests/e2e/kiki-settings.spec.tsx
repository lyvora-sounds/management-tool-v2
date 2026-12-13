import { expect, test, type Page } from "@playwright/experimental-ct-react";
import { KikiSettingsStory } from "./stories";

// apiFetch waits up to 3 s for Clerk's browser SDK, which the harness does not load, before its first call.
const FIRST_CALL = { timeout: 10_000 };

const cors = { "access-control-allow-origin": "*", "access-control-allow-methods": "*", "access-control-allow-headers": "*" };

/** The API the Kiki tab talks to: the key settings, this month's use, and the empty lists the MCP section asks for. */
async function api(page: Page, settings: { provider: string; hasApiKey: boolean; maskedApiKey?: string }, usage: { tokensIn: number; tokensOut: number } | null) {
  await page.route("https://api.test/v1/**", (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    if (path === "/v1/settings/ai/usage") return usage ? route.fulfill({ json: { month: "2026-12", byFeature: [], ...usage }, headers: cors }) : route.fulfill({ status: 500, json: {}, headers: cors });
    if (path === "/v1/settings/ai") return route.fulfill({ json: { maskedApiKey: "", model: "", baseUrl: "", voiceLanguage: "es-ES", ...settings }, headers: cors });
    return route.fulfill({ json: [], headers: cors });
  });
}

test("with a key: says Kiki is ready, the provider and this month's tokens, and keeps the options folded", async ({ mount, page }) => {
  await api(page, { provider: "claude", hasApiKey: true, maskedApiKey: "sk-a••••3456" }, { tokensIn: 9000, tokensOut: 3400 });
  await mount(<KikiSettingsStory />);
  await expect(page.getByTestId("kiki-status-title")).toHaveText("Kiki is ready", FIRST_CALL);
  await expect(page.getByTestId("kiki-status")).toContainText("12k tokens this month");
  await expect(page.getByRole("button", { name: "Turn on Kiki" })).toHaveCount(0);
  await expect(page.getByTestId("kiki-advanced")).not.toHaveAttribute("open", "");
  await expect(page.getByRole("heading", { name: "Use Kiki from other apps" })).toBeAttached();
});

test("without a key: says it is not on and offers to turn it on, in place", async ({ mount, page }) => {
  await api(page, { provider: "openai", hasApiKey: false }, { tokensIn: 0, tokensOut: 0 });
  await mount(<KikiSettingsStory />);
  await expect(page.getByTestId("kiki-status-title")).toHaveText("Kiki is not on yet", FIRST_CALL);
  await page.getByRole("button", { name: "Turn on Kiki" }).click();
  await expect(page.getByTestId("activate-kiki")).toBeAttached();
});

test("the status still shows when the usage figure cannot be read", async ({ mount, page }) => {
  await api(page, { provider: "gemini", hasApiKey: true }, null);
  await mount(<KikiSettingsStory />);
  await expect(page.getByTestId("kiki-status-title")).toHaveText("Kiki is ready", FIRST_CALL);
  await expect(page.getByTestId("kiki-status")).not.toContainText("tokens this month");
});
