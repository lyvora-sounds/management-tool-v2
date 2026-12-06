import { describe, expect, it } from "vitest";
import { ADMIN_USER_SEARCH_MIN_QUERY, isImpersonatingSession } from "@/lib/impersonation";

describe("isImpersonatingSession", () => {
  it("is false without an actor", () => {
    expect(isImpersonatingSession(undefined)).toBe(false);
    expect(isImpersonatingSession(null)).toBe(false);
    expect(isImpersonatingSession({})).toBe(false);
    expect(isImpersonatingSession({ sub: "" })).toBe(false);
    expect(isImpersonatingSession({ sub: "   " })).toBe(false);
  });

  it("is true when actor.sub is a non-empty string", () => {
    expect(isImpersonatingSession({ sub: "user_admin" })).toBe(true);
  });
});

describe("ADMIN_USER_SEARCH_MIN_QUERY", () => {
  it("requires at least three characters", () => {
    expect(ADMIN_USER_SEARCH_MIN_QUERY).toBe(3);
  });
});
