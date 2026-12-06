import { describe, expect, it } from "vitest";
import { apiPathFor } from "@/lib/apiRoutes";

describe("apiPathFor admin impersonation", () => {
  it("maps platform admin impersonation routes to /v1/admin/*", () => {
    expect(apiPathFor("GET", "/api/admin/me")).toBe("/v1/admin/me");
    expect(apiPathFor("GET", "/api/admin/users")).toBe("/v1/admin/users");
    expect(apiPathFor("POST", "/api/admin/impersonation")).toBe("/v1/admin/impersonation");
    expect(apiPathFor("POST", "/api/admin/impersonation/end")).toBe("/v1/admin/impersonation/end");
  });

  it("does not map unrelated admin paths", () => {
    expect(apiPathFor("DELETE", "/api/admin/me")).toBeNull();
    expect(apiPathFor("POST", "/api/admin/users")).toBeNull();
  });
});
