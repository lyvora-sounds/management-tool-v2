import { expect, test, type Page } from "@playwright/experimental-ct-react";
import { AccountSettingsStory } from "./stories";

const calls = (page: Page) => page.evaluate(() => window.__clerkCalls);
const verified = [
  { id: "e1", emailAddress: "ana@example.com", verified: true },
  { id: "e2", emailAddress: "work@example.com", verified: true },
];

test("adding an address sends the code, a wrong code is explained, and the right one verifies it", async ({ mount, page }) => {
  await mount(<AccountSettingsStory />);
  await page.getByRole("button", { name: "Add an email address" }).click();
  await page.getByLabel("New email address").fill("new@example.com");
  await page.getByRole("button", { name: "Send code" }).click();

  await expect(page.getByTestId("account-email-code")).toBeAttached();
  expect(await calls(page)).toContainEqual(["prepareVerification", "e2", { strategy: "email_code" }]);

  await page.getByTestId("account-email-code").fill("000000");
  await page.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByTestId("account-error")).toHaveText("That code is not right. Check it and try again.");

  await page.getByTestId("account-email-code").fill("123456");
  await page.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByTestId("account-email-code")).toHaveCount(0);
  await expect(page.getByText("Not verified")).toHaveCount(0);
});

test("an address another account uses is refused in the app's own words", async ({ mount, page }) => {
  await mount(<AccountSettingsStory fail={{ createEmailAddress: "form_identifier_exists" }} />);
  await page.getByRole("button", { name: "Add an email address" }).click();
  await page.getByLabel("New email address").fill("taken@example.com");
  await page.getByRole("button", { name: "Send code" }).click();
  await expect(page.getByTestId("account-error")).toHaveText("That email address is already used by another account.");
});

test("the primary address cannot be removed, and another one can be made primary", async ({ mount, page }) => {
  await mount(<AccountSettingsStory emails={verified} />);
  const [primary, other] = [page.getByTestId("account-email").nth(0), page.getByTestId("account-email").nth(1)];
  await expect(primary).toContainText("Primary");
  await expect(primary.getByRole("button", { name: "Remove" })).toHaveCount(0);

  await other.getByRole("button", { name: "Make primary" }).click();
  await expect(page.getByTestId("account-email").nth(1)).toContainText("Primary");
  expect(await calls(page)).toContainEqual(["update", { primaryEmailAddressId: "e2" }]);
});

test("removing an address asks first and removes it only after the confirmation", async ({ mount, page }) => {
  await mount(<AccountSettingsStory emails={verified} />);
  await page.getByTestId("account-email").nth(1).getByRole("button", { name: "Remove" }).click();
  await expect(page.getByText("Remove work@example.com?")).toBeAttached();
  expect(await calls(page)).not.toContainEqual(["destroyEmail", "e2"]);

  // Focus starts on Cancel; the next button is the confirmation.
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("account-email")).toHaveCount(1);
  expect(await calls(page)).toContainEqual(["destroyEmail", "e2"]);
});

test("disconnecting the only way to sign in is explained, and the account stays", async ({ mount, page }) => {
  await mount(
    <AccountSettingsStory accounts={[{ id: "g1", provider: "google", emailAddress: "ana@gmail.com" }]} fail={{ destroyAccount: "form_identification_not_found" }} />,
  );
  await expect(page.getByTestId("account-connected")).toContainText("Google");
  await page.getByTestId("account-connected").getByRole("button", { name: "Disconnect" }).click();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("account-error")).toHaveText("That is your only way to sign in. Add another one before removing it.");
  await expect(page.getByTestId("account-connected")).toHaveCount(1);
});

test("connecting an account that is missing asks Clerk for it; the one already connected is not offered", async ({ mount, page }) => {
  await mount(<AccountSettingsStory accounts={[{ id: "g1", provider: "google", emailAddress: "ana@gmail.com" }]} />);
  await expect(page.getByRole("button", { name: "Connect Google" })).toHaveCount(0);
  await page.getByRole("button", { name: "Connect GitHub" }).click();
  expect((await calls(page))!.some((call) => call[0] === "createExternalAccount" && (call[1] as { strategy: string }).strategy === "oauth_github")).toBe(true);
});

test("while signed in as someone else, every control is disabled", async ({ mount, page }) => {
  await mount(<AccountSettingsStory emails={verified} accounts={[{ id: "g1", provider: "google", emailAddress: "ana@gmail.com" }]} locked />);
  for (const name of ["Add an email address", "Make primary", "Disconnect", "Connect GitHub", "Change photo", "Save"]) {
    await expect(page.getByRole("button", { name }).first()).toBeDisabled();
  }
});

test("the name is saved with Clerk and the button waits for a change", async ({ mount, page }) => {
  await mount(<AccountSettingsStory />);
  const save = page.getByRole("button", { name: "Save" });
  await expect(save).toBeDisabled();
  await page.getByLabel("First name").fill("Anita");
  await save.click();
  expect(await calls(page)).toContainEqual(["update", { firstName: "Anita", lastName: "Torres" }]);
  await expect(save).toBeDisabled();
});
