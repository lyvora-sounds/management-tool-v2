import { describe, expect, it } from "vitest";
import { apiPathFor } from "@/lib/apiRoutes";

describe("apiPathFor codeReviewer", () => {
  it("maps POST /api/tasks/:id/codeReviewer to /v1/tasks/:id/codeReviewer", () => {
    expect(apiPathFor("POST", "/api/tasks/t1/codeReviewer")).toBe("/v1/tasks/t1/codeReviewer");
  });
});
