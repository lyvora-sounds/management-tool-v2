import { describe, expect, it, vi } from "vitest";
import { createApiFetch } from "@/lib/apiClient";
import { apiPathFor } from "@/lib/apiRoutes";
import { BOARD_IMPERSONATION_HEADER } from "@/lib/boardImpersonation";
import { noteFailedRequest, requestIdOf, takeFailedRequestId } from "@/lib/requestId";

function setup(opts: { baseUrl?: string; token?: string | null; respond?: () => Promise<Response> }) {
  const fetchImpl = vi.fn(opts.respond ?? (async () => new Response("{}")));
  const apiFetch = createApiFetch({
    baseUrl: opts.baseUrl,
    getToken: async () => (opts.token === undefined ? "tok" : opts.token),
    fetchImpl,
  });
  return { apiFetch, fetchImpl };
}

describe("apiPathFor", () => {
  it("maps a route to its kiki-api path", () => {
    expect(apiPathFor("GET", "/api/labels/board_1")).toBe("/v1/labels/board_1");
  });

  it("knows no route for another method or another path", () => {
    expect(apiPathFor("PUT", "/api/labels/board_1")).toBeNull();
    expect(apiPathFor("GET", "/api/labels/label/l1")).toBeNull();
    expect(apiPathFor("GET", "/api/boards")).toBeNull();
  });
});

describe("apiFetch", () => {
  const API = "https://api.example.com";

  it("sends the call to the API with the session token", async () => {
    const { apiFetch, fetchImpl } = setup({ baseUrl: `${API}/` });
    await apiFetch("/api/labels/board_1?x=1");
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`${API}/v1/labels/board_1?x=1`);
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer tok");
  });

  it("keeps the method, the body and the query of a write", async () => {
    const { apiFetch, fetchImpl } = setup({ baseUrl: API });
    await apiFetch("/api/lists/updateList/li1", { method: "PATCH", body: "{}" });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`${API}/v1/lists/li1`);
    expect(init.method).toBe("PATCH");
    expect(init.body).toBe("{}");
  });

  it("keeps the query string of a read", async () => {
    const { apiFetch, fetchImpl } = setup({ baseUrl: API });
    await apiFetch("/api/search?q=plan%20b");
    expect((fetchImpl.mock.calls[0] as unknown as [string])[0]).toBe(`${API}/v1/search?q=plan%20b`);
  });

  it("goes without a token when nobody is signed in, and lets the API decide", async () => {
    const { apiFetch, fetchImpl } = setup({ baseUrl: API, token: null });
    await apiFetch("/api/invite/tok_1");
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`${API}/v1/invitations/tok_1`);
    expect(new Headers(init.headers).has("Authorization")).toBe(false);
  });

  it("answers what the API answered and never repeats a call", async () => {
    for (const status of [401, 404, 503]) {
      const { apiFetch, fetchImpl } = setup({ baseUrl: API, respond: async () => new Response("{}", { status }) });
      expect((await apiFetch("/api/labels/board_1")).status).toBe(status);
      expect(fetchImpl).toHaveBeenCalledTimes(1);
    }
    const { apiFetch, fetchImpl } = setup({ baseUrl: API, respond: async () => { throw new TypeError("Failed to fetch"); } });
    await expect(apiFetch("/api/labels/board_1")).rejects.toThrow("Failed to fetch");
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("forwards X-Kiki-Board-Impersonation on calls other than start", async () => {
    const ended = vi.fn();
    const { fetchImpl } = setup({ baseUrl: API });
    const fetchWithHeader = createApiFetch({
      baseUrl: API,
      getToken: async () => "tok",
      fetchImpl,
      getBoardImpersonationToken: () => "secret-token",
      onBoardImpersonationEnded: ended,
    });
    await fetchWithHeader("/api/search?q=plan");
    const headers = new Headers((fetchImpl.mock.calls[0] as unknown as [string, RequestInit])[1].headers);
    expect(headers.get("Authorization")).toBe("Bearer tok");
    expect(headers.get(BOARD_IMPERSONATION_HEADER)).toBe("secret-token");

    await fetchWithHeader("/api/board-impersonation", {
      method: "POST",
      body: "{}",
      headers: { "Content-Type": "application/json", [BOARD_IMPERSONATION_HEADER]: "should-not-send" },
    });
    const startHeaders = new Headers((fetchImpl.mock.calls[1] as unknown as [string, RequestInit])[1].headers);
    expect(startHeaders.get(BOARD_IMPERSONATION_HEADER)).toBeNull();
    expect(ended).not.toHaveBeenCalled();
  });

  it("clears a board session on 401 and on the revocation 403, and keeps it for an out-of-board 403", async () => {
    const ended = vi.fn();
    const respond = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: "expired" }), { status: 401 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ message: "Board impersonation ended because board admin access or membership changed" }),
          { status: 403 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ message: "This action is outside the board of this impersonation session" }),
          { status: 403 },
        ),
      );
    const apiFetch = createApiFetch({
      baseUrl: API,
      getToken: async () => "tok",
      fetchImpl: respond,
      getBoardImpersonationToken: () => "secret-token",
      onBoardImpersonationEnded: ended,
    });
    expect((await apiFetch("/api/search?q=a")).status).toBe(401);
    expect((await apiFetch("/api/search?q=b")).status).toBe(403);
    expect((await apiFetch("/api/search?q=c")).status).toBe(403);
    expect(ended.mock.calls).toEqual([["invalid"], ["revoked"]]);
    expect(await respond.mock.results[2]!.value.then((res: Response) => res.json())).toEqual({
      message: "This action is outside the board of this impersonation session",
    });
  });

  it("throws when the API address is not set, or a path has no route", async () => {
    const unset = setup({ baseUrl: undefined });
    await expect(unset.apiFetch("/api/labels/board_1")).rejects.toThrow("NEXT_PUBLIC_API_URL is not set");
    const { apiFetch, fetchImpl } = setup({ baseUrl: API });
    await expect(apiFetch("/api/boards")).rejects.toThrow("no kiki-api route for GET /api/boards");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("sends a fresh UUID as x-request-id and remembers it", async () => {
    const { apiFetch, fetchImpl } = setup({ baseUrl: API });
    const first = await apiFetch("/api/labels/board_1");
    await apiFetch("/api/labels/board_1");
    const sent = fetchImpl.mock.calls.map((call) => new Headers((call as unknown as [string, RequestInit])[1].headers).get("x-request-id"));
    expect(sent[0]).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(sent[1]).not.toBe(sent[0]);
    expect(requestIdOf(first)).toBe(sent[0]);
  });

  it("notes the request ID of failed calls for the error message", async () => {
    const { apiFetch } = setup({ baseUrl: API, respond: async () => new Response("{}", { status: 500, headers: { "x-request-id": "from-api" } }) });
    expect(requestIdOf(await apiFetch("/api/labels/board_1"))).toBe("from-api");
    expect(takeFailedRequestId()).toBe("from-api");
    expect(takeFailedRequestId()).toBeNull();

    const offline = setup({ baseUrl: API, respond: async () => { throw new TypeError("Failed to fetch"); } });
    const error = await offline.apiFetch("/api/labels/board_1").catch((e: unknown) => e);
    const id = requestIdOf(error);
    expect(id).toBeTruthy();
    expect(takeFailedRequestId()).toBe(id);

    noteFailedRequest("old", 0);
    expect(takeFailedRequestId(10_000)).toBeNull();
  });
});
