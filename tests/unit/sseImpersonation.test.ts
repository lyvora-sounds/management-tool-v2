import { afterEach, describe, expect, it, vi } from "vitest";
import {
  BOARD_IMPERSONATION_HEADER,
  clearBoardImpersonation,
  getBoardImpersonationToken,
  resetBoardImpersonationStateForTests,
  saveBoardImpersonation,
  setBoardImpersonationRevokedHandler,
  type BoardImpersonationSession,
} from "@/lib/boardImpersonation";
import { openBoardEventStream } from "@/lib/local-first/sse";

const session: BoardImpersonationSession = {
  sessionToken: "secret-token",
  expiresAt: "2099-01-01T00:00:00.000Z",
  board: { id: "board_1", title: "Roadmap", organizationId: "org_1" },
  target: { id: "user_2", email: "bob@example.com", name: "Bob" },
};

function installStorage() {
  const bag = new Map<string, string>();
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => bag.get(key) ?? null,
    setItem: (key: string, value: string) => bag.set(key, value),
    removeItem: (key: string) => bag.delete(key),
  });
}

describe("openBoardEventStream board impersonation", () => {
  afterEach(() => {
    resetBoardImpersonationStateForTests();
    vi.unstubAllGlobals();
  });

  it("sends the board header and ends the session on 401", async () => {
    installStorage();
    saveBoardImpersonation(session);
    const ended: string[] = [];
    setBoardImpersonationRevokedHandler((reason) => ended.push(reason));
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ message: "expired" }), { status: 401 }));
    const result = await openBoardEventStream(
      "board_1",
      { onDomain: () => undefined },
      new AbortController().signal,
      { baseUrl: "https://api.example.com", getToken: async () => "clerk", fetchImpl: fetchImpl as typeof fetch },
    );
    expect(result).toBe("forbidden");
    const headers = new Headers((fetchImpl.mock.calls[0]?.[1] as RequestInit).headers);
    expect(headers.get("Authorization")).toBe("Bearer clerk");
    expect(headers.get(BOARD_IMPERSONATION_HEADER)).toBe("secret-token");
    expect(ended).toEqual(["invalid"]);
    expect(getBoardImpersonationToken()).toBeNull();
  });

  it("ends the session on the revocation 403 and leaves it for any other 403", async () => {
    installStorage();
    saveBoardImpersonation(session);
    const ended: string[] = [];
    setBoardImpersonationRevokedHandler((reason) => ended.push(reason));
    const revoked = vi.fn(async () =>
      new Response(
        JSON.stringify({ message: "Board impersonation ended because board admin access or membership changed" }),
        { status: 403 },
      ),
    );
    await openBoardEventStream("board_1", { onDomain: () => undefined }, new AbortController().signal, {
      baseUrl: "https://api.example.com",
      getToken: async () => "clerk",
      fetchImpl: revoked as typeof fetch,
    });
    expect(ended).toEqual(["revoked"]);

    clearBoardImpersonation();
    ended.length = 0;
    saveBoardImpersonation(session);
    const outside = vi.fn(async () =>
      new Response(JSON.stringify({ message: "This action is outside the board of this impersonation session" }), {
        status: 403,
      }),
    );
    await openBoardEventStream("board_1", { onDomain: () => undefined }, new AbortController().signal, {
      baseUrl: "https://api.example.com",
      getToken: async () => "clerk",
      fetchImpl: outside as typeof fetch,
    });
    expect(ended).toEqual([]);
    expect(getBoardImpersonationToken()).toBe("secret-token");
  });
});
