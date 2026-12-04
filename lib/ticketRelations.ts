import type { components } from "@/lib/api/schema";

export type TicketRelation = components["schemas"]["TicketRelation"];
export type BoardRelation = components["schemas"]["BoardTicketRelation"];
/** A dependency Kiki proposes: `from` would block `to`. Nothing exists until someone accepts it. */
export type RelationSuggestion = components["schemas"]["RelationSuggestions"]["suggestions"][number];
/** What a person can ask for: `depends_on` is `blocks` from the other ticket to this one. */
export type RelationRequest = "blocks" | "depends_on" | "relates_to" | "duplicates";

export const RELATION_REQUESTS: readonly RelationRequest[] = ["blocks", "depends_on", "relates_to", "duplicates"];

export type RelationGroups = {
  blocks: TicketRelation[];
  blockedBy: TicketRelation[];
  related: TicketRelation[];
  duplicates: TicketRelation[];
};

/** The relations of one ticket by how they read from it: it blocks, it is blocked by, related, duplicates. */
export function groupRelations(relations: readonly TicketRelation[]): RelationGroups {
  const groups: RelationGroups = { blocks: [], blockedBy: [], related: [], duplicates: [] };
  for (const relation of relations) {
    if (relation.type === "blocks") (relation.direction === "outgoing" ? groups.blocks : groups.blockedBy).push(relation);
    else if (relation.type === "duplicates") groups.duplicates.push(relation);
    else groups.related.push(relation);
  }
  return groups;
}

/** How many tickets that block this one are still not done. An archived ticket has left the board and does not hold anyone. */
export function openBlockers(relations: readonly TicketRelation[]): number {
  return relations.filter((r) => r.type === "blocks" && r.direction === "incoming" && !r.task.completed && !r.task.archived).length;
}

/**
 * The tickets of a board that are waiting for another one: a ticket that is not done and has a blocker that is not
 * done. `tasks` is what the board shows now, so ticking a blocker frees the tickets it held without asking the API;
 * a blocker that is not on the board (archived) holds nobody.
 */
export function blockedTaskIds(
  relations: readonly BoardRelation[],
  tasks: ReadonlyMap<string, { completed: boolean }>,
): Set<string> {
  const blocked = new Set<string>();
  for (const relation of relations) {
    if (relation.type !== "blocks") continue;
    const blocker = tasks.get(relation.fromTaskId);
    const waiting = tasks.get(relation.toTaskId);
    if (blocker && waiting && !blocker.completed && !waiting.completed) blocked.add(relation.toTaskId);
  }
  return blocked;
}
