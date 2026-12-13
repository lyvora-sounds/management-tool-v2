import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_POST_AUTH_REDIRECT,
  originFromHostHeaders,
  resolveAllowedRedirectOrigins,
  resolvePostAuthRedirect,
  sanitizeRedirectUrl,
} from "@/lib/loginRedirect";

describe("sanitizeRedirectUrl", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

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

  it("converts absolute same-origin URLs to path+search+hash", () => {
    expect(
      sanitizeRedirectUrl("https://kikiboard.xyz/board/abc?taskId=1#c", {
        allowedOrigins: ["https://kikiboard.xyz"],
      }),
    ).toBe("/board/abc?taskId=1#c");

    expect(
      sanitizeRedirectUrl("https://preview.example/invite/tok", {
        allowedOrigins: ["https://preview.example"],
      }),
    ).toBe("/invite/tok");
  });

  it("rejects absolute URLs outside the allowlist and credentialed URLs", () => {
    expect(
      sanitizeRedirectUrl("https://evil.example/board/1", {
        allowedOrigins: ["https://kikiboard.xyz"],
      }),
    ).toBeNull();

    expect(
      sanitizeRedirectUrl("https://user:pass@kikiboard.xyz/dashboard", {
        allowedOrigins: ["https://kikiboard.xyz"],
      }),
    ).toBeNull();
  });

  it("uses NEXT_PUBLIC_APP_URL when no allowedOrigins override is passed", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://staging.kikiboard.xyz");
    expect(
      sanitizeRedirectUrl("https://staging.kikiboard.xyz/invite/t1"),
    ).toBe("/invite/t1");
    expect(sanitizeRedirectUrl("https://kikiboard.xyz/invite/t1")).toBeNull();
  });

  it("keeps investors.kikiboard.xyz absolute so sign-in can return to the satellite", () => {
    expect(
      sanitizeRedirectUrl("https://investors.kikiboard.xyz/", {
        allowedOrigins: [
          "https://kikiboard.xyz",
          "https://investors.kikiboard.xyz",
        ],
      }),
    ).toBe("https://investors.kikiboard.xyz/");
  });
});

describe("resolveAllowedRedirectOrigins", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("defaults to the production host and merges extras", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "");
    expect(resolveAllowedRedirectOrigins(["https://preview.example"])).toEqual([
      "https://kikiboard.xyz",
      "https://investors.kikiboard.xyz",
      "https://preview.example",
    ]);
  });
});

describe("originFromHostHeaders", () => {
  it("prefers x-forwarded-host/proto over host", () => {
    expect(
      originFromHostHeaders({
        host: "localhost:3000",
        forwardedHost: "preview.example, other.example",
        forwardedProto: "https, http",
      }),
    ).toBe("https://preview.example");
  });

  it("returns undefined when no host is present", () => {
    expect(originFromHostHeaders({})).toBeUndefined();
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

  it("keeps Clerk absolute same-origin deep links", () => {
    expect(
      resolvePostAuthRedirect(
        {
          redirect_url: "https://kikiboard.xyz/board/abc?taskId=t1",
        },
        { allowedOrigins: ["https://kikiboard.xyz"] },
      ),
    ).toBe("/board/abc?taskId=t1");
  });
});
