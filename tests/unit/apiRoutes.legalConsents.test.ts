import { describe, expect, it } from "vitest";
import { apiPathFor } from "@/lib/apiRoutes";

describe("apiPathFor legal consents", () => {
  it("maps POST /api/legal/consents to /v1/legal/consents", () => {
    expect(apiPathFor("POST", "/api/legal/consents")).toBe("/v1/legal/consents");
  });

  it("does not map GET /api/legal/consents (YAGNI until a UI needs it)", () => {
    expect(apiPathFor("GET", "/api/legal/consents")).toBeNull();
  });

  it("does not map PUT /api/legal/consents", () => {
    expect(apiPathFor("PUT", "/api/legal/consents")).toBeNull();
  });
});