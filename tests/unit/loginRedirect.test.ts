import { describe, expect, it } from "vitest";
import {
  DEFAULT_POST_AUTH_REDIRECT,
  resolvePostAuthRedirect,
  sanitizeRedirectUrl,
} from "@/lib/loginRedirect";

describe("sanitizeRedirectUrl", () => {
  it("allows relative app paths with query/hash", () => {
    expect(sanitizeRedirectUrl("/dashboard")).toBe("/dashboard");
    expect(sanitizeRedirectUrl("/invite/abc?x=1#y")).toBe("/invite/abc?x=1#y");
  });

  it("rejects open redirects and non-path values", () => {
    expect(sanitizeRedirectUrl("https://evil.example/phish")).toBeNull();
    expect(sanitizeRedirectUrl("//evil.example")).toBeNull();
    expect(sanitizeRedirectUrl("/\\evil.example")).toBeNull();
    expect(sanitizeRedirectUrl("dashboard")).toBeNull();
    expect(sanitizeRedirectUrl("")).toBeNull();
    expect(sanitizeRedirectUrl(null)).toBeNull();
    expect(sanitizeRedirectUrl(undefined)).toBeNull();
  });

  it("decodes a single level of URI encoding for relative paths", () => {
    expect(sanitizeRedirectUrl("%2Fdashboard%2Fsettings")).toBe(
      "/dashboard/settings",
    );
  });
});

describe("resolvePostAuthRedirect", () => {
  it("defaults to /dashboard", () => {
    expect(resolvePostAuthRedirect({})).toBe(DEFAULT_POST_AUTH_REDIRECT);
  });

  it("prefers redirect_url over returnUrl", () => {
    expect(
      resolvePostAuthRedirect({
        redirect_url: "/invite/t1",
        returnUrl: "/board/b1",
      }),
    ).toBe("/invite/t1");
  });

  it("falls back to returnUrl, then default on unsafe values", () => {
    expect(resolvePostAuthRedirect({ returnUrl: "/board/b1" })).toBe(
      "/board/b1",
    );
    expect(resolvePostAuthRedirect({ redirect_url: "//evil" })).toBe(
      DEFAULT_POST_AUTH_REDIRECT,
    );
  });

  it("uses the first value when searchParams provide arrays", () => {
    expect(
      resolvePostAuthRedirect({ redirect_url: ["/invite/a", "/invite/b"] }),
    ).toBe("/invite/a");
  });
});
