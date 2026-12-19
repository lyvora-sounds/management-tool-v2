import { describe, expect, it } from "vitest";
import { groupByOrganization, isLibraryTab, toCards, type LibraryBoard } from "@/lib/boardLibrary";

const board = (id: string, over: Partial<LibraryBoard> = {}): LibraryBoard => ({
  id, title: `Board ${id}`, description: null, color: null, key: "KI", accessMode: "organization",
  organization: { id: "o1", name: "Acme" }, isOwner: false, canManage: false, favorite: false, lastOpenedAt: null, ...over,
});

describe("toCards", () => {
  it("joins the counts by board id, and keeps the Library's order and membership", () => {
    const cards = toCards(
      [board("b2", { favorite: true, accessMode: "restricted" }), board("b1")],
      [{ id: "b1", updatedAt: "2026-12-01T00:00:00.000Z", totalTasks: 4, completedTasks: 1, totalLists: 3 }, { id: "gone", updatedAt: "2026-12-01T00:00:00.000Z", totalTasks: 9, completedTasks: 9, totalLists: 9 }],
    );
    expect(cards.map((card) => card.id)).toEqual(["b2", "b1"]);
    expect(cards[0]).toMatchObject({ totalTasks: 0, favorite: true, isPrivate: true });
    expect(cards[1]).toMatchObject({ totalTasks: 4, completedTasks: 1, totalLists: 3, favorite: false, isPrivate: false });
  });
});

describe("groupByOrganization", () => {
  it("groups in the order the boards come", () => {
    const groups = groupByOrganization([
      board("a", { organization: { id: "o2", name: "Beta" } }),
      board("b"),
      board("c", { organization: { id: "o2", name: "Beta" } }),
    ]);
    expect(groups.map((group) => [group.name, group.boards.map((b) => b.id)])).toEqual([["Beta", ["a", "c"]], ["Acme", ["b"]]]);
  });
});

describe("isLibraryTab", () => {
  it("accepts the five tabs only", () => {
    expect(isLibraryTab("private")).toBe(true);
    expect(isLibraryTab("everything")).toBe(false);
    expect(isLibraryTab(null)).toBe(false);
  });
});
