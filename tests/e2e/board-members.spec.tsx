import { expect, test } from "@playwright/experimental-ct-react";
import { BoardMembersStory } from "./stories";

const cors = { "access-control-allow-origin": "*", "access-control-allow-methods": "*", "access-control-allow-headers": "*" };
const people = {
  owner: { id: "u1", name: "Ana", email: "ana@example.com" },
  members: [],
  inherited: [{ id: "u2", name: "Bea", email: "bea@example.com", role: "member", via: "organization" }],
  invitations: [],
  isOwner: true,
  canManage: true,
  role: "owner",
};

test("people who reach the board through the organization are listed, with nothing to remove", async ({ mount, page }) => {
  await page.route("https://api.test/v1/**", (route) =>
    route.request().method() === "OPTIONS" ? route.fulfill({ status: 204, headers: cors }) : route.fulfill({ json: people, headers: cors }),
  );
  await mount(<BoardMembersStory />);
  const section = page.getByRole("region", { name: "From the organization" });
  await expect(section).toContainText("bea@example.com", { timeout: 10_000 });
  await expect(section.getByRole("button")).toHaveCount(0);
  await expect(page.getByText("No members or invitations yet.")).toHaveCount(0);
});
