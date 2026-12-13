import { afterEach, describe, expect, it, vi } from "vitest";
import {
  canonicalInvestorsOrigin,
  investorsOrigins,
  isInvestorsHost,
  isInvestorsOrigin,
  primaryAppUrl,
  resolveRequestHost,
  shouldRewriteInvestorsPath,
} from "@/lib/investorsHost";

describe("investorsHost", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("recognizes investors.kikiboard.xyz and rejects crafted host injection strings", () => {
    expect(isInvestorsHost("investors.kikiboard.xyz")).toBe(true);
    expect(isInvestorsHost("INVESTORS.KIKIBOARD.XYZ:443")).toBe(true);
    expect(isInvestorsHost("kikiboard.xyz")).toBe(false);
    expect(isInvestorsHost(null)).toBe(false);
    expect(isInvestorsHost("investors.kikiboard.xyz:443/injected?x=1")).toBe(
      false,
    );
    expect(isInvestorsHost("investors.kikiboard.xyz:pass@evil.example")).toBe(
      false,
    );
    expect(isInvestorsHost("investors.kikiboard.xyz:8443")).toBe(false);
  });

  it("matches exact port when NEXT_PUBLIC_INVESTORS_URL specifies one", () => {
    vi.stubEnv("NEXT_PUBLIC_INVESTORS_URL", "http://localhost:3100");
    expect(isInvestorsHost("localhost:3100")).toBe(true);
    expect(isInvestorsHost("localhost:3000")).toBe(false);
    expect(isInvestorsHost("localhost")).toBe(false);
    expect(canonicalInvestorsOrigin("localhost:3100")).toBe(
      "http://localhost:3100",
    );
    expect(canonicalInvestorsOrigin("localhost:3000")).toBeNull();
    expect(isInvestorsOrigin("http://localhost:3100")).toBe(true);
    expect(investorsOrigins()).toContain("https://investors.kikiboard.xyz");
    expect(investorsOrigins()).toContain("http://localhost:3100");

    vi.stubEnv("NEXT_PUBLIC_INVESTORS_URL", "");
    vi.stubEnv("NEXT_PUBLIC_COST_URL", "https://staging-investors.kikiboard.xyz");
    expect(isInvestorsHost("staging-investors.kikiboard.xyz")).toBe(true);
    expect(canonicalInvestorsOrigin("staging-investors.kikiboard.xyz")).toBe(
      "https://staging-investors.kikiboard.xyz",
    );
  });

  it("prefers host over x-forwarded-host and uses rightmost forwarded entry if host is absent", () => {
    const withBoth = new Headers({
      host: "kikiboard.xyz",
      "x-forwarded-host": "investors.kikiboard.xyz",
    });
    expect(resolveRequestHost(withBoth)).toBe("kikiboard.xyz");
    expect(isInvestorsHost(resolveRequestHost(withBoth))).toBe(false);

    const forwardedOnly = new Headers({
      "x-forwarded-host": "evil.example, investors.kikiboard.xyz",
    });
    expect(resolveRequestHost(forwardedOnly)).toBe("investors.kikiboard.xyz");
  });

  it("only rewrites root path / to /investors", () => {
    expect(shouldRewriteInvestorsPath("/")).toBe(true);
    expect(shouldRewriteInvestorsPath("/investors")).toBe(false);
    expect(shouldRewriteInvestorsPath("/api/health")).toBe(false);
  });

  it("falls back to production primary app URL when env is invalid", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "not-a-url");
    expect(primaryAppUrl()).toBe("https://kikiboard.xyz");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "javascript:alert(1)");
    expect(primaryAppUrl()).toBe("https://kikiboard.xyz");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://staging.kikiboard.xyz/");
    expect(primaryAppUrl()).toBe("https://staging.kikiboard.xyz");
  });
});
