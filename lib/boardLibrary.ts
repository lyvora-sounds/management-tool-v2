/** The boards Library (`GET /v1/boards/library`): the tabs, and joining each board with the ticket counts its card shows. Pure. */
import type { paths } from "@/lib/api/schema";

export const LIBRARY_TABS = ["collections", "recent", "favorites", "shared", "private"] as const;
export type LibraryTab = (typeof LIBRARY_TABS)[number];
export type LibraryBoard = paths["/v1/boards/library"]["get"]["responses"][200]["content"]["application/json"][number];

/** Sent when a star changes, so the sidebar's favorites follow without a reload. */
export const FAVORITES_CHANGED_EVENT = "kiki:favorites-changed";

export const isLibraryTab = (value: unknown): value is LibraryTab => LIBRARY_TABS.includes(value as LibraryTab);

type Stats = { id: string; updatedAt: string | Date; totalTasks: number; completedTasks: number; totalLists: number };

/**
 * What a card draws: the Library's board with the counts of the same board from `/v1/me/boards`. A board the counts
 * do not know yet (just created elsewhere) shows zeros rather than disappearing: the Library decides what is listed.
 */
export function toCards(boards: LibraryBoard[], stats: Stats[]) {
  const byId = new Map(stats.map((row) => [row.id, row]));
  return boards.map((board) => {
    const row = byId.get(board.id);
    return {
      id: board.id,
      title: board.title,
      color: board.color,
      updatedAt: new Date(row?.updatedAt ?? board.lastOpenedAt ?? Date.now()),
      isOwner: board.isOwner,
      totalTasks: row?.totalTasks ?? 0,
      completedTasks: row?.completedTasks ?? 0,
      totalLists: row?.totalLists ?? 0,
      favorite: board.favorite,
      isPrivate: board.accessMode === "restricted",
      organization: board.organization,
    };
  });
}

export type LibraryCard = ReturnType<typeof toCards>[number];

/** Collections are the boards by organization, keeping the order the API gave them. */
export function groupByOrganization<T extends { organization: { id: string; name: string } }>(cards: T[]) {
  const groups = new Map<string, { id: string; name: string; boards: T[] }>();
  for (const card of cards) {
    const { id, name } = card.organization;
    const group = groups.get(id) ?? { id, name, boards: [] };
    group.boards.push(card);
    groups.set(id, group);
  }
  return [...groups.values()];
}
