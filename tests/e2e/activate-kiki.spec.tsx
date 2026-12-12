import { expect, test, type Locator, type Page } from "@playwright/experimental-ct-react";
import { ActivateKikiStory } from "./stories";

const cors = { "access-control-allow-origin": "*", "access-control-allow-methods": "*", "access-control-allow-headers": "*" };

/** Answers the API the dialog uses; `test` is what POST /v1/settings/ai/test says. Records what was saved. */
async function api(page: Page, testAnswer: { status?: number; json: object }) {
  const calls = { tested: [] as Record<string, unknown>[], saved: [] as Record<string, unknown>[] };
  await page.route("https://api.test/v1/settings/ai**", (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    if (path.endsWith("/test")) {
      calls.tested.push(request.postDataJSON());
      return route.fulfill({ status: testAnswer.status ?? 200, json: testAnswer.json, headers: cors });
    }
    if (request.method() === "PUT") {
      calls.saved.push(request.postDataJSON());
      return route.fulfill({ json: { success: true, hasApiKey: true }, headers: cors });
    }
    return route.fulfill({ json: { provider: "openai", hasApiKey: false, maskedApiKey: "", model: "", baseUrl: "", voiceLanguage: "tl-PH" }, headers: cors });
  });
  return calls;
}

// The harness has no Tailwind, so the dialog is not laid out where a pointer could reach it: click through the DOM.
const press = (locator: Locator) => locator.dispatchEvent("click");

const open = async (page: Page) => {
  await page.getByRole("button", { name: "Turn on Kiki" }).first().click();
  await expect(page.getByTestId("activate-kiki")).toBeAttached();
};

test("a good key is tried, saved with the voice language Settings already had, and what was interrupted carries on", async ({ mount, page }) => {
  const calls = await api(page, { json: { ok: true } });
  await mount(<ActivateKikiStory />);
  await open(page);
  await page.getByTestId("activate-kiki-key").fill("sk-ant-good");
  await press(page.getByRole("button", { name: "Test and save" }));

  await expect(page.getByTestId("activate-kiki")).toHaveCount(0);
  await expect(page.getByTestId("activated")).toHaveText("1");
  expect(calls.tested).toEqual([{ provider: "claude", apiKey: "sk-ant-good" }]);
  expect(calls.saved).toEqual([{ provider: "claude", apiKey: "sk-ant-good", model: null, baseUrl: null, voiceLanguage: "tl-PH" }]);
});

test("a key the provider refuses is explained, and nothing is saved", async ({ mount, page }) => {
  const calls = await api(page, { json: { ok: false, reason: "invalid_key" } });
  await mount(<ActivateKikiStory />);
  await open(page);
  await page.getByTestId("activate-kiki-key").fill("nope");
  await press(page.getByRole("button", { name: "Test and save" }));

  await expect(page.getByTestId("activate-kiki-error")).toHaveText("That key was not accepted. Check that you copied all of it.");
  await expect(page.getByRole("button", { name: "Save anyway" })).toHaveCount(0);
  expect(calls.saved).toEqual([]);
  await expect(page.getByTestId("activated")).toHaveText("0");
});

test("when the provider is busy or out of quota the key can be saved anyway, without testing again", async ({ mount, page }) => {
  const calls = await api(page, { json: { ok: false, reason: "quota" } });
  await mount(<ActivateKikiStory />);
  await open(page);
  await page.getByTestId("activate-kiki-key").fill("sk-maybe");
  await press(page.getByRole("button", { name: "Test and save" }));
  await expect(page.getByTestId("activate-kiki-error")).toContainText("out of quota");

  await press(page.getByRole("button", { name: "Save anyway" }));
  await expect(page.getByTestId("activated")).toHaveText("1");
  expect(calls.tested).toHaveLength(1);
  expect(calls.saved).toHaveLength(1);
});

test("choosing another provider sends that provider, and the other providers are one click away", async ({ mount, page }) => {
  const calls = await api(page, { json: { ok: true } });
  await mount(<ActivateKikiStory />);
  await open(page);
  await expect(page.getByRole("radio", { name: "Grok" })).not.toBeVisible();
  await press(page.getByText("More providers"));
  await press(page.getByRole("radio", { name: "Grok" }));
  await expect(page.getByText("Grok key")).toBeAttached();
  await page.getByTestId("activate-kiki-key").fill("xai-1");
  await press(page.getByRole("button", { name: "Test and save" }));
  await expect(page.getByTestId("activated")).toHaveText("1");
  expect(calls.tested[0]).toMatchObject({ provider: "grok" });
});

test("the button waits for a key, and too many tries say to wait", async ({ mount, page }) => {
  await api(page, { status: 429, json: { error: "rate_limited" } });
  await mount(<ActivateKikiStory />);
  await open(page);
  const submit = page.getByRole("button", { name: "Test and save" });
  await expect(submit).toBeDisabled();
  await page.getByTestId("activate-kiki-key").fill("sk-x");
  await press(submit);
  await expect(page.getByTestId("activate-kiki-error")).toHaveText("Too many tries. Wait a minute and try again.");
});
