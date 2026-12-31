import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApiServerGet } from "@/lib/apiServer";
import {
  forwardedClientIpHeaders,
  forwardedClientIpSecret,
  signForwardedClientIp,
  vercelClientIp,
  withForwardedClientIp,
} from "@/lib/forwardedClientIp";
import { callGithubApi } from "@/lib/integrations/githubRelay";
import { mcpApiDestination } from "@/lib/mcpApiRewrites";

const SECRET = "s".repeat(40);
const expected = (ip: string, seconds: string) =>
  `v1.${seconds}.${createHmac("sha256", SECRET).update(`v1\n${seconds}\n${ip}`).digest("hex")}`;

afterEach(() => vi.unstubAllEnvs());

describe("forwarded client IP", () => {
  it("signs with the protocol kiki-api verifies", async () => {
    expect(await signForwardedClientIp(SECRET, "203.0.113.7", 1_700_000_000_500)).toBe(expected("203.0.113.7", "1700000000"));
  });

  it("is off without a long enough secret", () => {
    expect(forwardedClientIpSecret({})).toBeNull();
    expect(forwardedClientIpSecret({ FORWARDED_CLIENT_IP_SECRET: "short" })).toBeNull();
    expect(forwardedClientIpSecret({ FORWARDED_CLIENT_IP_SECRET: SECRET })).toBe(SECRET);
  });

  it("reads only the headers Vercel sets", () => {
    expect(vercelClientIp(new Headers({ "x-vercel-forwarded-for": "203.0.113.7", "x-real-ip": "198.51.100.1" }))).toBe("203.0.113.7");
    expect(vercelClientIp(new Headers({ "x-real-ip": "2001:db8::1" }))).toBe("2001:db8::1");
    expect(vercelClientIp(new Headers({ "cf-connecting-ip": "203.0.113.7", "x-forwarded-for": "203.0.113.7" }))).toBeNull();
    expect(vercelClientIp(new Headers({ "x-real-ip": "not-an-ip" }))).toBeNull();
  });

  it("replaces any forwarding headers the client sent", async () => {
    const forged = { "x-kiki-client-ip": "1.1.1.1", "x-kiki-client-ip-signature": "v1.1.00", authorization: "Bearer t" };
    const signed = await withForwardedClientIp(new Headers({ ...forged, "x-real-ip": "203.0.113.7" }), SECRET);
    expect(signed.get("x-kiki-client-ip")).toBe("203.0.113.7");
    const signature = signed.get("x-kiki-client-ip-signature")!;
    expect(signature).toBe(expected("203.0.113.7", signature.split(".")[1]!));
    expect(signed.get("authorization")).toBe("Bearer t");

    const stripped = await withForwardedClientIp(new Headers(forged), SECRET);
    expect(stripped.has("x-kiki-client-ip")).toBe(false);
    expect(stripped.has("x-kiki-client-ip-signature")).toBe(false);
    expect(await forwardedClientIpHeaders(new Headers({ "x-real-ip": "203.0.113.7" }), null)).toEqual({});
  });

  it("resolves MCP destinations with their query string", () => {
    const env = { NEXT_PUBLIC_API_URL: "https://api.example.com/" };
    const to = (path: string, search = "") => mcpApiDestination(env, path, search)?.toString() ?? null;
    expect(to("/api/mcp")).toBe("https://api.example.com/v1/mcp");
    expect(to("/api/mcp/board/b1", "?x=1")).toBe("https://api.example.com/v1/mcp/board/b1?x=1");
    expect(to("/.well-known/oauth-protected-resource/api/mcp/board/b1")).toBe("https://api.example.com/.well-known/oauth-protected-resource/api/mcp/board/b1");
    expect(to("/.well-known/oauth-protected-resource")).toBe("https://api.example.com/.well-known/oauth-protected-resource");
    expect(to("/api/mcp/oauth/consent")).toBeNull();
    expect(to("/api/mcp/board/b1/extra")).toBeNull();
    expect(mcpApiDestination({}, "/api/mcp")).toBeNull();
  });

  it("signs the GitHub relay and passes the browser's user agent", async () => {
    vi.stubEnv("FORWARDED_CLIENT_IP_SECRET", SECRET);
    const fetchMock = vi.fn(async () => new Response("{}"));
    await callGithubApi("https://a", "t", "/p", {}, fetchMock as never, new Headers({ "x-real-ip": "203.0.113.7", "user-agent": "Browser/1" }));
    const headers = new Headers((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].headers);
    expect(headers.get("x-kiki-client-ip")).toBe("203.0.113.7");
    expect(headers.get("user-agent")).toBe("Browser/1");
  });

  it("signs server-side reads", async () => {
    vi.stubEnv("FORWARDED_CLIENT_IP_SECRET", SECRET);
    const fetchImpl = vi.fn(async () => new Response("{}"));
    const get = createApiServerGet({
      baseUrl: "https://a",
      getToken: async () => "t",
      fetchImpl,
      getIncomingHeaders: async () => new Headers({ "x-vercel-forwarded-for": "203.0.113.7" }),
    });
    await get("/v1/me");
    const headers = new Headers((fetchImpl.mock.calls[0] as unknown as [string, RequestInit])[1].headers);
    expect(headers.get("x-kiki-client-ip")).toBe("203.0.113.7");
  });
});
