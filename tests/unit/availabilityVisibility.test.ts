import { describe, expect, it } from "vitest";
import { canViewAvailability } from "@/lib/availability/visibility";
import type { AvailabilitySettings } from "@/lib/availability/types";

const base: Pick<
  AvailabilitySettings,
  "visibility" | "organizationId" | "allowUserIds" | "blockUserIds"
> = {
  visibility: "private",
  organizationId: null,
  allowUserIds: [],
  blockUserIds: [],
};

describe("canViewAvailability", () => {
  it("always allows the owner", () => {
    expect(
      canViewAvailability(base, {
        userId: "u1",
        isOwner: true,
        organizationIds: [],
        viaShareToken: false,
      }),
    ).toBe(true);
  });

  it("denies blocked users even with a share token", () => {
    expect(
      canViewAvailability(
        { ...base, visibility: "link", blockUserIds: ["blocked"] },
        {
          userId: "blocked",
          isOwner: false,
          organizationIds: [],
          viaShareToken: true,
        },
      ),
    ).toBe(false);
  });

  it("allows organization members when visibility is organization", () => {
    expect(
      canViewAvailability(
        { ...base, visibility: "organization", organizationId: "org1" },
        {
          userId: "u2",
          isOwner: false,
          organizationIds: ["org1"],
          viaShareToken: false,
        },
      ),
    ).toBe(true);
    expect(
      canViewAvailability(
        { ...base, visibility: "organization", organizationId: "org1" },
        {
          userId: "u2",
          isOwner: false,
          organizationIds: ["other"],
          viaShareToken: false,
        },
      ),
    ).toBe(false);
  });

  it("allows share-token viewers for link visibility", () => {
    expect(
      canViewAvailability(
        { ...base, visibility: "link" },
        {
          userId: null,
          isOwner: false,
          organizationIds: [],
          viaShareToken: true,
        },
      ),
    ).toBe(true);
  });

  it("requires allowlist membership for allowlist visibility", () => {
    expect(
      canViewAvailability(
        { ...base, visibility: "allowlist", allowUserIds: ["friend"] },
        {
          userId: "friend",
          isOwner: false,
          organizationIds: [],
          viaShareToken: false,
        },
      ),
    ).toBe(true);
    expect(
      canViewAvailability(
        { ...base, visibility: "allowlist", allowUserIds: ["friend"] },
        {
          userId: "stranger",
          isOwner: false,
          organizationIds: [],
          viaShareToken: true,
        },
      ),
    ).toBe(false);
  });
});
