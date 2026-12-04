import { describe, expect, it } from "vitest";
import { blockedTaskIds, groupRelations, openBlockers, type BoardRelation, type TicketRelation } from "@/lib/ticketRelations";

const rel = (id: string, type: TicketRelation["type"], direction: TicketRelation["direction"], over: Partial<TicketRelation["task"]> = {}): TicketRelation => ({
  id,
  type,
  direction,
  createdAt: "2026-12-01T10:00:00.000Z",
  task: { id: `task-${id}`, key: `KI-0000${id}`, title: `Ticket ${id}`, completed: false, archived: false, ...over },
});

describe("groupRelations", () => {
  it("reads each relation as it appears from this ticket", () => {
    const groups = groupRelations([
      rel("1", "blocks", "outgoing"),
      rel("2", "blocks", "incoming"),
      rel("3", "relates_to", "outgoing"),
      rel("4", "relates_to", "incoming"),
      rel("5", "duplicates", "outgoing"),
    ]);
    expect(groups.blocks.map((r) => r.id)).toEqual(["1"]);
    expect(groups.blockedBy.map((r) => r.id)).toEqual(["2"]);
    expect(groups.related.map((r) => r.id)).toEqual(["3", "4"]);
    expect(groups.duplicates.map((r) => r.id)).toEqual(["5"]);
  });
});

describe("openBlockers", () => {
  it("counts the tickets that block this one and are not done", () => {
    expect(openBlockers([rel("1", "blocks", "incoming"), rel("2", "blocks", "incoming")])).toBe(2);
  });

  it("ignores blockers that are done or archived, tickets this one blocks and other kinds of link", () => {
    expect(
      openBlockers([
        rel("1", "blocks", "incoming", { completed: true }),
        rel("2", "blocks", "incoming", { archived: true }),
        rel("3", "blocks", "outgoing"),
        rel("4", "relates_to", "incoming"),
        rel("5", "duplicates", "incoming"),
      ]),
    ).toBe(0);
  });
});

describe("blockedTaskIds", () => {
  const edge = (id: string, fromTaskId: string, toTaskId: string, type: BoardRelation["type"] = "blocks"): BoardRelation => ({ id, type, fromTaskId, toTaskId });
  const board = (done: string[] = []) => new Map(["a", "b", "c"].map((id) => [id, { completed: done.includes(id) }]));

  it("marks a ticket while a ticket that blocks it is not done", () => {
    expect([...blockedTaskIds([edge("1", "a", "b"), edge("2", "b", "c")], board())].sort()).toEqual(["b", "c"]);
  });

  it("frees the ticket as soon as its blocker is done, and keeps it blocked while any other blocker is open", () => {
    expect([...blockedTaskIds([edge("1", "a", "b"), edge("2", "b", "c")], board(["a"]))]).toEqual(["c"]);
    expect([...blockedTaskIds([edge("1", "a", "c"), edge("2", "b", "c")], board(["a"]))]).toEqual(["c"]);
    expect(blockedTaskIds([edge("1", "a", "c"), edge("2", "b", "c")], board(["a", "b"])).size).toBe(0);
  });

  it("does not mark a ticket that is done itself", () => {
    expect(blockedTaskIds([edge("1", "a", "b")], board(["b"])).size).toBe(0);
  });

  it("is not held by a ticket that is not on the board (archived), or by a link that does not block", () => {
    expect(blockedTaskIds([edge("1", "gone", "b")], board()).size).toBe(0);
    expect(blockedTaskIds([edge("1", "a", "b", "relates_to"), edge("2", "a", "c", "duplicates")], board()).size).toBe(0);
  });
});
