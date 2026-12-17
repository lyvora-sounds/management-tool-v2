import { expect, test, type Page } from "@playwright/experimental-ct-react";
import { GoogleCalendarSettingsStory } from "./stories";

// apiFetch waits up to 3 s for Clerk's browser SDK, which the harness does not load, before its first call.
const FIRST_CALL = { timeout: 10_000 };

const cors = { "access-control-allow-origin": "*", "access-control-allow-methods": "*", "access-control-allow-headers": "*" };

type State = { configured: boolean; connected: boolean; needsReconnect: boolean; email: string | null; readEvents?: boolean };
const CHOICES = [
  { id: "me@gmail.com", name: "Ana", primary: true, selected: true },
  { id: "work", name: "Work", primary: false, selected: false },
];

/** The API behind the card. `calls` records what the person's clicks sent. */
async function api(page: Page, state: State, calls: string[] = [], extra: { connectUrl?: string; syncStatus?: number } = {}) {
  await page.route("https://api.test/v1/**", (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    calls.push(`${request.method()} ${path}${new URL(request.url()).search}`);
    if (path === "/v1/integrations/google-calendar" && request.method() === "GET") return route.fulfill({ json: state, headers: cors });
    if (path === "/v1/integrations/google-calendar" && request.method() === "DELETE") {
      state.connected = false;
      state.needsReconnect = false;
      state.email = null;
      return route.fulfill({ json: { connected: false }, headers: cors });
    }
    if (path === "/v1/integrations/google-calendar/read-events") {
      state.readEvents = false;
      return route.fulfill({ json: { readEvents: false }, headers: cors });
    }
    if (path === "/v1/integrations/google-calendar/calendars") {
      if (request.method() === "PUT") {
        const ids = (request.postDataJSON() as { calendarIds: string[] }).calendarIds;
        calls.push(`ids ${ids.join(",")}`);
        return route.fulfill({ json: CHOICES.map((c) => ({ ...c, selected: ids.includes(c.id) })), headers: cors });
      }
      return route.fulfill({ json: CHOICES, headers: cors });
    }
    if (path === "/v1/integrations/google-calendar/connect") return route.fulfill({ json: { url: extra.connectUrl ?? "https://accounts.example.test/auth" }, headers: cors });
    if (path === "/v1/integrations/google-calendar/sync") return route.fulfill({ status: extra.syncStatus ?? 202, json: extra.syncStatus === 409 ? { error: "conflict", message: "x" } : { started: true }, headers: cors });
    return route.fulfill({ status: 404, json: {}, headers: cors });
  });
}

test("not connected: says what is shared and offers to connect", async ({ mount, page }) => {
  await api(page, { configured: true, connected: false, needsReconnect: false, email: null });
  await mount(<GoogleCalendarSettingsStory />);
  await expect(page.getByRole("heading", { name: "Google Calendar" })).toBeVisible(FIRST_CALL);
  await expect(page.getByTestId("google-calendar")).toContainText("never the description or the comments");
  await expect(page.getByRole("button", { name: "Connect Google Calendar" })).toBeEnabled();
  await expect(page.getByTestId("google-calendar-connected")).toHaveCount(0);
});

test("connecting asks the API for the Google address and leaves for it", async ({ mount, page }) => {
  const calls: string[] = [];
  await api(page, { configured: true, connected: false, needsReconnect: false, email: null }, calls, { connectUrl: "https://example.test/google-consent" });
  await mount(<GoogleCalendarSettingsStory />);
  await expect(page.getByRole("button", { name: "Connect Google Calendar" })).toBeVisible(FIRST_CALL);
  const navigation = page.waitForURL("https://example.test/google-consent", { timeout: 10_000 }).catch(() => null);
  await page.route("https://example.test/**", (route) => route.fulfill({ body: "ok", contentType: "text/html" }));
  await page.getByRole("button", { name: "Connect Google Calendar" }).click();
  await navigation;
  expect(calls).toContain("POST /v1/integrations/google-calendar/connect");
});

test("connected: shows the account and lets the person sync now", async ({ mount, page }) => {
  const calls: string[] = [];
  await api(page, { configured: true, connected: true, needsReconnect: false, email: "ana@gmail.com" }, calls);
  await mount(<GoogleCalendarSettingsStory />);
  await expect(page.getByTestId("google-calendar-connected")).toContainText("ana@gmail.com", FIRST_CALL);
  await page.getByRole("button", { name: "Sync now" }).click();
  await expect(page.getByText("Syncing your tickets with Google Calendar.")).toBeVisible();
  expect(calls).toContain("POST /v1/integrations/google-calendar/sync");
});

test("disconnecting asks first, says what stays in Google, and then shows the connect button again", async ({ mount, page }) => {
  const calls: string[] = [];
  await api(page, { configured: true, connected: true, needsReconnect: false, email: "ana@gmail.com" }, calls);
  await mount(<GoogleCalendarSettingsStory />);
  await expect(page.getByTestId("google-calendar-connected")).toBeVisible(FIRST_CALL);
  await page.getByRole("button", { name: "Disconnect" }).click();
  await expect(page.getByTestId("confirm-dialog")).toContainText("stay until you delete them in Google");
  expect(calls).not.toContain("DELETE /v1/integrations/google-calendar");
  // Focus starts on Cancel; the next button is the confirmation.
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Connect Google Calendar" })).toBeVisible();
  expect(calls).toContain("DELETE /v1/integrations/google-calendar");
});

test("cancelling the confirmation keeps the connection", async ({ mount, page }) => {
  const calls: string[] = [];
  await api(page, { configured: true, connected: true, needsReconnect: false, email: "ana@gmail.com" }, calls);
  await mount(<GoogleCalendarSettingsStory />);
  await expect(page.getByTestId("google-calendar-connected")).toBeVisible(FIRST_CALL);
  await page.getByRole("button", { name: "Disconnect" }).click();
  await expect(page.getByTestId("confirm-dialog")).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("confirm-dialog")).toHaveCount(0);
  await expect(page.getByTestId("google-calendar-connected")).toBeVisible();
  expect(calls).not.toContain("DELETE /v1/integrations/google-calendar");
});

test("needs reconnecting: warns and offers to connect again", async ({ mount, page }) => {
  await api(page, { configured: true, connected: false, needsReconnect: true, email: "ana@gmail.com" });
  await mount(<GoogleCalendarSettingsStory />);
  await expect(page.getByTestId("google-calendar-reconnect")).toContainText("no longer accepts the connection", FIRST_CALL);
  await expect(page.getByRole("button", { name: "Connect again" })).toBeEnabled();
  await expect(page.getByTestId("google-calendar-connected")).toHaveCount(0);
});

test("a sync on a connection Google dropped re-reads the state instead of claiming success", async ({ mount, page }) => {
  const state = { configured: true, connected: true, needsReconnect: false, email: "ana@gmail.com" };
  await api(page, state, [], { syncStatus: 409 });
  await mount(<GoogleCalendarSettingsStory />);
  await expect(page.getByTestId("google-calendar-connected")).toBeVisible(FIRST_CALL);
  state.connected = false;
  state.needsReconnect = true;
  await page.getByRole("button", { name: "Sync now" }).click();
  await expect(page.getByTestId("google-calendar-reconnect")).toBeVisible();
  await expect(page.getByText("Syncing your tickets with Google Calendar.")).toHaveCount(0);
});

test("is not shown when the deployment has no Google client", async ({ mount, page }) => {
  const calls: string[] = [];
  await api(page, { configured: false, connected: false, needsReconnect: false, email: null }, calls);
  await mount(<GoogleCalendarSettingsStory />);
  await expect.poll(() => calls.length, FIRST_CALL).toBeGreaterThan(0);
  await expect(page.getByTestId("google-calendar")).toHaveCount(0);
});

test("impersonating: the buttons that change the connection are off", async ({ mount, page }) => {
  await api(page, { configured: true, connected: false, needsReconnect: false, email: null });
  await mount(<GoogleCalendarSettingsStory locked />);
  await expect(page.getByRole("button", { name: "Connect Google Calendar" })).toBeDisabled(FIRST_CALL);
});

for (const [outcome, text] of [
  ["connected", "Google Calendar connected. Your tickets are being added."],
  ["denied", "You did not allow access, so nothing was connected."],
  ["permission", "Google did not give Kikiboard access to your calendars. Connect again and keep the calendar permission ticked."],
  ["invalid", "That link is no longer valid. Try connecting again."],
  ["failed", "Google could not finish connecting. Try again in a moment."],
] as const) {
  test(`coming back from Google with "${outcome}" says so once`, async ({ mount, page }) => {
    await api(page, { configured: true, connected: outcome === "connected", needsReconnect: false, email: outcome === "connected" ? "ana@gmail.com" : null });
    await mount(<GoogleCalendarSettingsStory outcome={outcome} />);
    await expect(page.getByText(text)).toBeVisible(FIRST_CALL);
  });
}

test("showing my Google events is off by default and turning it on asks Google for the read permission", async ({ mount, page }) => {
  const calls: string[] = [];
  await api(page, { configured: true, connected: true, needsReconnect: false, email: "ana@gmail.com", readEvents: false }, calls, { connectUrl: "https://example.test/google-consent" });
  await mount(<GoogleCalendarSettingsStory />);
  const toggle = page.getByRole("switch", { name: "Show my Google Calendar in Kikiboard" });
  await expect(toggle).toHaveAttribute("aria-checked", "false", FIRST_CALL);
  await expect(page.getByTestId("google-calendar-choices")).toHaveCount(0);
  const navigation = page.waitForURL("https://example.test/google-consent", { timeout: 10_000 }).catch(() => null);
  await page.route("https://example.test/**", (route) => route.fulfill({ body: "ok", contentType: "text/html" }));
  await toggle.click();
  await navigation;
  expect(calls).toContain("POST /v1/integrations/google-calendar/connect?readEvents=true");
});

test("with it on: the calendars to show are listed, a choice is saved, and turning it off says Google keeps the permission", async ({ mount, page }) => {
  const calls: string[] = [];
  await api(page, { configured: true, connected: true, needsReconnect: false, email: "ana@gmail.com", readEvents: true }, calls);
  await mount(<GoogleCalendarSettingsStory />);
  const choices = page.getByTestId("google-calendar-choices");
  await expect(choices).toContainText("Ana", FIRST_CALL);
  await expect(page.getByTestId("google-calendar-read-events")).toContainText("Google keeps the permission until you disconnect");
  await choices.getByText("Work").click();
  await expect.poll(() => calls.includes("ids me@gmail.com,work")).toBe(true);
  await page.getByRole("switch", { name: "Show my Google Calendar in Kikiboard" }).click();
  await expect(page.getByText("Your Google events are no longer shown.")).toBeVisible();
  expect(calls).toContain("DELETE /v1/integrations/google-calendar/read-events");
  await expect(page.getByTestId("google-calendar-choices")).toHaveCount(0);
});

test("impersonating: the switch for Google events is off", async ({ mount, page }) => {
  await api(page, { configured: true, connected: true, needsReconnect: false, email: "ana@gmail.com", readEvents: false });
  await mount(<GoogleCalendarSettingsStory locked />);
  await expect(page.getByRole("switch", { name: "Show my Google Calendar in Kikiboard" })).toBeDisabled(FIRST_CALL);
});
