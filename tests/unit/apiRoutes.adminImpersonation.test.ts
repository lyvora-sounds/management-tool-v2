import { describe, expect, it } from "vitest";
import { apiPathFor } from "@/lib/apiRoutes";

describe("apiPathFor admin impersonation", () => {
  it("maps platform admin impersonation routes to /v1/admin/*", () => {
    expect(apiPathFor("GET", "/api/admin/me")).toBe("/v1/admin/me");
    expect(apiPathFor("GET", "/api/admin/users")).toBe("/v1/admin/users");
    expect(apiPathFor("POST", "/api/admin/impersonation")).toBe("/v1/admin/impersonation");
    expect(apiPathFor("POST", "/api/admin/impersonation/end")).toBe("/v1/admin/impersonation/end");
    expect(apiPathFor("GET", "/api/admin/impersonation/audit")).toBe("/v1/admin/impersonation/audit");
  });

  it("maps board impersonation routes, including the board audit log and view", () => {
    expect(apiPathFor("GET", "/api/board-impersonation/boards")).toBe("/v1/board-impersonation/boards");
    expect(apiPathFor("POST", "/api/board-impersonation")).toBe("/v1/board-impersonation");
    expect(apiPathFor("POST", "/api/board-impersonation/end")).toBe("/v1/board-impersonation/end");
    expect(apiPathFor("GET", "/api/boards/board_1/impersonation/audit")).toBe(
      "/v1/boards/board_1/impersonation/audit",
    );
    expect(apiPathFor("GET", "/api/boards/board_1/view")).toBe("/v1/boards/board_1/view");
  });

  it("does not map unrelated admin paths", () => {
    expect(apiPathFor("DELETE", "/api/admin/me")).toBeNull();
    expect(apiPathFor("POST", "/api/admin/users")).toBeNull();
  });
});
