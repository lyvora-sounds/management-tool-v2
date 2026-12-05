import { describe, expect, it } from "vitest";
import { apiPathFor } from "@/lib/apiRoutes";

describe("apiPathFor legal export", () => {
  it("maps GET /api/legal/export to /v1/legal/export", () => {
    expect(apiPathFor("GET", "/api/legal/export")).toBe("/v1/legal/export");
  });

  it("does not map POST /api/legal/export", () => {
    expect(apiPathFor("POST", "/api/legal/export")).toBeNull();
  });
});