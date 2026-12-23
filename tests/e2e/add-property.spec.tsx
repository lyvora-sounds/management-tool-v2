import { expect, test } from "@playwright/experimental-ct-react";
import { AddPropertyStory, CustomFieldsMenuStory } from "./stories";

test("the menu lists what the ticket lacks and reports the chosen property", async ({ mount, page }) => {
  const chosen: string[] = [];
  await mount(<AddPropertyStory onSelect={(key) => chosen.push(key)} />);

  await page.getByRole("button", { name: "Add property" }).click();
  await expect(page.getByRole("menuitem", { name: "Labels" })).toBeVisible();
  await expect(page.getByText("Custom fields")).toBeVisible();

  await page.getByRole("menuitem", { name: "Story points" }).click();
  expect(chosen).toEqual(["cf:1"]);
});

test("nothing is drawn when there is nothing to add (a viewer, or a full ticket)", async ({ mount, page }) => {
  await mount(<AddPropertyStory items={false} />);
  await expect(page.getByRole("button", { name: "Add property" })).toHaveCount(0);
});

test("a custom field is added from the menu, can be taken off again, and is offered again", async ({ mount, page }) => {
  const saved: unknown[] = [];
  await page.route("https://api.test/v1/tasks/task-1/custom-values", (route) => {
    const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    if (route.request().method() === "PATCH") {
      saved.push(route.request().postDataJSON());
      return route.fulfill({ json: {}, headers });
    }
    return route.fulfill({
      json: {
        fields: [
          { id: "f1", name: "Customer", type: "TEXT", options: null, defaultKey: "customer" },
          { id: "f2", name: "Notes", type: "TEXT", options: null, defaultKey: null },
        ],
        values: [{ id: "v1", taskId: "task-1", customFieldId: "f2", value: "keep me" }],
      },
      headers,
    });
  });
  await mount(<CustomFieldsMenuStory />);

  // the field with a value is drawn; the empty one waits in the menu
  await expect(page.getByText("Notes", { exact: true })).toBeVisible();
  await expect(page.getByText("Customer", { exact: true })).toHaveCount(0);

  await page.getByRole("button", { name: "Add property" }).click();
  await page.getByRole("menuitem", { name: "Customer" }).click();
  await expect(page.getByText("Customer", { exact: true })).toBeVisible();
  // the field stays and is ready to be filled in: it is its input that gets the focus, not its remove button
  await expect(page.locator('[data-custom-field="f1"] input')).toBeFocused();
  await expect(page.getByText("Customer", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Remove Customer" }).click();
  await expect(page.getByText("Customer", { exact: true })).toHaveCount(0);

  // taking off a field that has a value clears it on the server
  await page.getByRole("button", { name: "Remove Notes" }).click();
  await expect(page.getByText("Notes", { exact: true })).toHaveCount(0);
  expect(saved).toContainEqual({ customFieldId: "f2", value: "" });

  await page.getByRole("button", { name: "Add property" }).click();
  await expect(page.getByRole("menuitem", { name: "Customer" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Notes" })).toBeVisible();
});
