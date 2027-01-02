import { expect, test } from "@playwright/experimental-ct-react";
import { ImportTicketsStory } from "./stories";

const cors = { "access-control-allow-origin": "*", "access-control-allow-methods": "*", "access-control-allow-headers": "*" };

test("a CSV from another tool is matched, previewed and sent", async ({ mount, page }) => {
  let sent: { items: unknown[]; defaultDueDate: string } | undefined;
  await page.route("https://api.test/v1/**", (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    sent = route.request().postDataJSON();
    return route.fulfill({ json: { created: 1, listsCreated: 0, labelsCreated: 0, unmatchedAssignees: [], assignedToImporter: 0 }, headers: cors });
  });
  await mount(<ImportTicketsStory />);
  await page.getByLabel("CSV file").setInputFiles({ name: "asana.csv", mimeType: "text/csv", buffer: Buffer.from("Name,Section/Column,Due Date\nFix the login,To do,2027-03-01\n") });
  await expect(page.getByRole("listitem")).toContainText("Fix the login");
  // The component harness has no CSS, so the dialog backdrop overlaps: the button is pressed from the keyboard.
  await page.getByRole("button", { name: "Import 1 ticket" }).press("Enter");
  await expect(page.getByText("1 ticket imported")).toBeVisible({ timeout: 10_000 });
  expect(sent?.items).toEqual([{ title: "Fix the login", list: "To do", dueDate: "2027-03-01" }]);
});
