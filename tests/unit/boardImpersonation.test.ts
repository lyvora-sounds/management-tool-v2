import { afterEach, describe, expect, it, vi } from "vitest";
import {
  AUDIT_LIMIT_DEFAULT,
  AUDIT_LIMIT_MAX,
  BOARD_IMPERSONATION_HEADER,
  BOARD_IMPERSONATION_STORAGE_KEY,
  auditQueryString,
  boardImpersonationFailure,
  clampAuditLimit,
  clearBoardImpersonation,
  getBoardImpersonationSnapshot,
  getBoardImpersonationToken,
  impersonationAuditDetail,
  impersonationAuditTarget,
  notifyBoardImpersonationEnded,
  resetBoardImpersonationStateForTests,
  saveBoardImpersonation,
  scopedBoardViewRequest,
  setBoardImpersonationRevokedHandler,
  shouldAttachBoardImpersonationHeader,
  type BoardImpersonationSession,
} from "@/lib/boardImpersonation";

const session: BoardImpersonationSession = {
  sessionToken: "secret-token",
  expiresAt: "2099-01-01T00:00:00.000Z",
  board: { id: "board_1", title: "Roadmap", organizationId: "org_1" },
  target: { id: "user_2", email: "bob@example.com", name: "Bob" },
};

function installStorage() {
  const bags = { session: new Map<string, string>(), local: new Map<string, string>() };
  const make = (bag: Map<string, string>) => ({
    getItem: (key: string) => bag.get(key) ?? null,
    setItem: (key: string, value: string) => bag.set(key, value),
    removeItem: (key: string) => bag.delete(key),
  });
  vi.stubGlobal("sessionStorage", make(bags.session));
  vi.stubGlobal("localStorage", make(bags.local));
  return bags;
}

describe("board impersonation session storage", () => {
  afterEach(() => {
    resetBoardImpersonationStateForTests();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("keeps the token in sessionStorage and memory, never localStorage", () => {
    const bags = installStorage();
    saveBoardImpersonation(session);
    expect(getBoardImpersonationToken()).toBe("secret-token");
    expect(bags.session.get(BOARD_IMPERSONATION_STORAGE_KEY)).toContain("secret-token");
    expect(bags.local.size).toBe(0);
    clearBoardImpersonation();
    expect(getBoardImpersonationSnapshot()).toBeNull();
    expect(bags.session.has(BOARD_IMPERSONATION_STORAGE_KEY)).toBe(false);
  });

  it("keeps a live session's token after expiresAt until it is cleared", () => {
    installStorage();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-11T12:00:00.000Z"));
    saveBoardImpersonation({ ...session, expiresAt: "2026-12-11T12:00:30.000Z" });
    vi.setSystemTime(new Date("2026-12-11T12:01:00.000Z"));
    expect(getBoardImpersonationSnapshot()?.sessionToken).toBe("secret-token");
    expect(getBoardImpersonationToken()).toBe("secret-token");
    expect(Date.parse(getBoardImpersonationSnapshot()!.expiresAt)).toBeLessThanOrEqual(Date.now());
    clearBoardImpersonation();
    expect(getBoardImpersonationToken()).toBeNull();
    vi.useRealTimers();
  });

  it("drops an expired or malformed stored session", () => {
    const bags = installStorage();
    bags.session.set(
      BOARD_IMPERSONATION_STORAGE_KEY,
      JSON.stringify({ ...session, expiresAt: "2000-01-01T00:00:00.000Z" }),
    );
    expect(getBoardImpersonationSnapshot()).toBeNull();
    expect(bags.session.has(BOARD_IMPERSONATION_STORAGE_KEY)).toBe(false);

    resetBoardImpersonationStateForTests();
    bags.session.set(BOARD_IMPERSONATION_STORAGE_KEY, "{");
    expect(getBoardImpersonationSnapshot()).toBeNull();
  });

  it("notifies and clears on revocation", () => {
    installStorage();
    saveBoardImpersonation(session);
    const heard: string[] = [];
    setBoardImpersonationRevokedHandler((reason) => heard.push(reason));
    notifyBoardImpersonationEnded("revoked");
    expect(heard).toEqual(["revoked"]);
    expect(getBoardImpersonationToken()).toBeNull();
  });
});

describe("board impersonation header and audit query", () => {
  it("asks for the board view with cache no-store", () => {
    expect(scopedBoardViewRequest("board_1")).toEqual({
      path: "/api/boards/board_1/view",
      init: { cache: "no-store" },
    });
  });

  it("omits the header only on POST start", () => {
    expect(BOARD_IMPERSONATION_HEADER).toBe("X-Kiki-Board-Impersonation");
    expect(shouldAttachBoardImpersonationHeader("POST", "/api/board-impersonation")).toBe(false);
    expect(shouldAttachBoardImpersonationHeader("POST", "/api/board-impersonation?x=1")).toBe(false);
    expect(shouldAttachBoardImpersonationHeader("POST", "/api/board-impersonation/end")).toBe(true);
    expect(shouldAttachBoardImpersonationHeader("GET", "/api/boards/board_1/view")).toBe(true);
    expect(shouldAttachBoardImpersonationHeader("GET", "/api/admin/impersonation/audit")).toBe(true);
  });

  it("treats 401 as invalid and only the revocation message as revoked", () => {
    expect(boardImpersonationFailure(401, "nope")).toBe("invalid");
    expect(
      boardImpersonationFailure(403, "Board impersonation ended because board admin access or membership changed"),
    ).toBe("revoked");
    expect(
      boardImpersonationFailure(403, "This action is outside the board of this impersonation session"),
    ).toBeNull();
    expect(boardImpersonationFailure(404, "not found")).toBeNull();
  });

  it("builds the audit query the API accepts and caps the limit", () => {
    expect(clampAuditLimit(undefined)).toBe(AUDIT_LIMIT_DEFAULT);
    expect(clampAuditLimit(900)).toBe(AUDIT_LIMIT_MAX);
    expect(auditQueryString({ action: "IMPERSONATION_STARTED", actorId: " user_1 ", startDate: "2026-12-01", limit: 50 })).toBe(
      "?action=IMPERSONATION_STARTED&actorId=user_1&startDate=2026-12-01&limit=50",
    );
  });

  it("reads the member and the end reason from audit payloads", () => {
    const row = {
      id: "log_1",
      action: "IMPERSONATION_ENDED",
      actorEmail: "ada@example.com",
      actorId: "user_1",
      entityId: "user_2",
      ipAddress: "203.0.113.4",
      createdAt: "2026-12-11T12:00:00.000Z",
      beforeState: { endReason: "ended", targetEmail: "bob@example.com" },
      afterState: null,
    };
    expect(impersonationAuditTarget(row)).toBe("bob@example.com");
    expect(impersonationAuditDetail(row)).toBe("ended");
    expect(
      impersonationAuditDetail({
        ...row,
        action: "IMPERSONATION_STARTED",
        beforeState: null,
        afterState: { mode: "board", targetEmail: "bob@example.com" },
      }),
    ).toBe("board");
  });
});
