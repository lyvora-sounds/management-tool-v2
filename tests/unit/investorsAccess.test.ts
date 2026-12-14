import { describe, expect, it } from "vitest";
import {
  isInvestorAuthorized,
  parseAllowedInvestorEmails,
} from "@/lib/investorsAccess";

describe("investorsAccess", () => {
  it("parses comma-separated allowlist entries case-insensitively", () => {
    const parsed = parseAllowedInvestorEmails(
      " Founder@kikiboard.xyz , ,INVESTOR@example.com,not-an-email ",
    );
    expect([...parsed]).toEqual([
      "founder@kikiboard.xyz",
      "investor@example.com",
    ]);
  });

  it("allows any signed-in user when INVESTORS_ALLOWED_EMAILS is unset or empty", () => {
    expect(isInvestorAuthorized([], undefined)).toBe(true);
    expect(isInvestorAuthorized([], "   ")).toBe(true);
  });

  it("fails closed when INVESTORS_ALLOWED_EMAILS is non-empty but malformed", () => {
    const verifiedUser = [
      { emailAddress: "founder@kikiboard.xyz", verified: true },
    ];
    expect(isInvestorAuthorized(verifiedUser, ",")).toBe(false);
    expect(isInvestorAuthorized(verifiedUser, " , ")).toBe(false);
    expect(isInvestorAuthorized(verifiedUser, "not-an-email")).toBe(false);
  });

  it("requires a verified matching email when allowlist is configured", () => {
    const allowlist = "founder@kikiboard.xyz, investor@example.com";

    expect(
      isInvestorAuthorized(
        [{ emailAddress: "FOUNDER@kikiboard.xyz", verified: true }],
        allowlist,
      ),
    ).toBe(true);

    expect(
      isInvestorAuthorized(
        [{ emailAddress: "founder@kikiboard.xyz", verified: false }],
        allowlist,
      ),
    ).toBe(false);

    expect(
      isInvestorAuthorized(
        [{ emailAddress: "stranger@example.com", verified: true }],
        allowlist,
      ),
    ).toBe(false);
  });
});
