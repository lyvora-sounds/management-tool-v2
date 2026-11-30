import { expect, test } from "@playwright/experimental-ct-react";
import { TaskAttachmentsStory } from "./stories";

async function mockAttachments(page: import("@playwright/experimental-ct-react").Page, body: unknown) {
  await page.route("https://api.test/v1/tasks/task-1/attachments", (route) =>
    route.fulfill({ json: body, headers: { "access-control-allow-origin": "*" } }),
  );
}

test("a ticket with no files draws nothing until Attachments is added from the menu", async ({ mount, page }) => {
  await mockAttachments(page, []);
  const component = await mount(<TaskAttachmentsStory />);
  await expect(page.getByText("Attach")).toHaveCount(0);

  await component.update(<TaskAttachmentsStory revealed />);
  await expect(page.getByRole("button", { name: "Attach" })).toBeVisible();
});

test("adding Attachments shows the button; it does not open the file picker by itself", async ({ mount, page }) => {
  await mockAttachments(page, []);
  let chooser = false;
  page.on("filechooser", () => {
    chooser = true;
  });
  await mount(<TaskAttachmentsStory revealed />);
  await expect(page.getByRole("button", { name: "Attach" })).toBeVisible();
  expect(chooser).toBe(false);

  const [fileChooser] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: "Attach" }).click()]);
  expect(fileChooser).toBeTruthy();
});

test("an empty section can be taken off again, a section with files stays", async ({ mount, page }) => {
  await mockAttachments(page, []);
  let dismissed = 0;
  await mount(<TaskAttachmentsStory revealed onDismiss={() => dismissed++} />);
  await page.getByRole("button", { name: "Remove Attach" }).click();
  expect(dismissed).toBe(1);
});

test("with files the section is always there and has no remove button", async ({ mount, page }) => {
  await mockAttachments(page, [{ id: "a1", filename: "spec.pdf", size: 2048 }]);
  await mount(<TaskAttachmentsStory onDismiss={() => {}} />);
  await expect(page.getByText("spec.pdf")).toBeVisible();
  await expect(page.getByRole("button", { name: "Attach" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Remove Attach" })).toHaveCount(0);
});
