import { describe, expect, it } from "vitest";
import { buildStream, mergeHistoryPage } from "@/lib/ticketActivityStream";

const comment = (id: string, createdAt: string) => ({ id, createdAt });
const log = (id: string, createdAt: string) => ({ id, createdAt });

const comments = [comment("c1", "2026-11-20T10:00:00.000Z"), comment("c2", "2026-11-20T12:00:00.000Z")];
// The API gives the history newest first.
const history = [log("h3", "2026-11-20T13:00:00.000Z"), log("h2", "2026-11-20T11:00:00.000Z"), log("h1", "2026-11-20T09:00:00.000Z")];

describe("buildStream", () => {
  it("puts comments and history in one stream, oldest first", () => {
    expect(buildStream(comments, history, "all").map((item) => item.key)).toEqual(["h:h1", "c:c1", "h:h2", "c:c2", "h:h3"]);
  });

  it("shows only comments or only history when asked", () => {
    expect(buildStream(comments, history, "comments").map((item) => item.key)).toEqual(["c:c1", "c:c2"]);
    expect(buildStream(comments, history, "history").map((item) => item.key)).toEqual(["h:h1", "h:h2", "h:h3"]);
  });

  it("puts a comment before the history entry written at the same instant", () => {
    const at = "2026-11-20T10:00:00.000Z";
    expect(buildStream([comment("c1", at)], [log("h1", at)], "all").map((item) => item.key)).toEqual(["c:c1", "h:h1"]);
  });

  it("draws a history entry once even if it arrives twice", () => {
    expect(buildStream([], [log("h1", "2026-11-20T09:00:00.000Z"), log("h1", "2026-11-20T09:00:00.000Z")], "all")).toHaveLength(1);
  });

  it("is empty when there is nothing", () => {
    expect(buildStream([], [], "all")).toEqual([]);
  });
});

describe("mergeHistoryPage", () => {
  it("adds an older page without repeating entries already shown", () => {
    const current = [log("h3", "2026-11-20T13:00:00.000Z"), log("h2", "2026-11-20T11:00:00.000Z")];
    const older = [log("h2", "2026-11-20T11:00:00.000Z"), log("h1", "2026-11-20T09:00:00.000Z")];
    expect(mergeHistoryPage(current, older).map((row) => row.id)).toEqual(["h3", "h2", "h1"]);
  });
});
