/**
 * The one stream of a ticket: its comments and its history, in time order. Pure, so the order, the filters and the
 * paging can be tested without a screen.
 */

import type { ClaudeTurn } from "./claudeAgent";

export type StreamFilter = "all" | "comments" | "history" | "transitions";
export const STREAM_FILTERS: readonly StreamFilter[] = ["all", "comments", "history", "transitions"];

export type StreamComment = { id: string; createdAt: string };
export type StreamHistory = { id: string; createdAt: string };
/** A move of the ticket between lists (`GET /v1/tasks/:id/state-history`). `durationMs` is how long it had been in the list it left. */
export type StreamTransition = { id: string; transitionedAt: string; durationMs: number | null };

export type StreamItem<C extends StreamComment, H extends StreamHistory, T extends StreamTransition = StreamTransition> =
  | { kind: "comment"; key: string; at: number; comment: C }
  | { kind: "history"; key: string; at: number; log: H }
  | { kind: "transition"; key: string; at: number; transition: T }
  | { kind: "claude"; key: string; at: number; turn: ClaudeTurn };

/**
 * Oldest first, as the comments always were. The API gives the history newest first and in pages, so it is sorted
 * here; at the same instant a comment comes before the history entry it caused, and ties keep their input order.
 */
export function buildStream<C extends StreamComment, H extends StreamHistory, T extends StreamTransition = StreamTransition>(
  comments: C[],
  history: H[],
  filter: StreamFilter,
  transitions: T[] = [],
  turns: ClaudeTurn[] = [],
): StreamItem<C, H, T>[] {
  const items: StreamItem<C, H, T>[] = [];
  // The moves are their own view: the history already says "moved from A to B", so All does not repeat them.
  if (filter === "transitions") {
    const seen = new Set<string>();
    for (const transition of transitions) {
      if (seen.has(transition.id)) continue;
      seen.add(transition.id);
      items.push({ kind: "transition", key: `t:${transition.id}`, at: Date.parse(transition.transitionedAt), transition });
    }
    return items.sort((a, b) => a.at - b.at);
  }
  if (filter !== "history") {
    for (const comment of comments) {
      items.push({ kind: "comment", key: `c:${comment.id}`, at: Date.parse(comment.createdAt), comment });
    }
    // What Claude is doing now is always the newest thing; what it finished sits at the time it finished.
    for (const turn of turns) {
      items.push({ kind: "claude", key: `r:${turn.key}`, at: turn.active ? Number.MAX_SAFE_INTEGER : Date.parse(turn.at), turn });
    }
  }
  if (filter !== "comments") {
    const seen = new Set<string>();
    for (const log of history) {
      // The same entry can arrive twice when a page and a refresh overlap.
      if (seen.has(log.id)) continue;
      seen.add(log.id);
      items.push({ kind: "history", key: `h:${log.id}`, at: Date.parse(log.createdAt), log });
    }
  }
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => a.item.at - b.item.at || (a.item.kind === b.item.kind ? 0 : a.item.kind === "comment" ? -1 : 1) || a.index - b.index)
    .map(({ item }) => item);
}

/** An older page of history (the API pages from newest to oldest) joins what is already loaded, without repeating any. */
export function mergeHistoryPage<H extends StreamHistory>(current: H[], older: H[]): H[] {
  const known = new Set(current.map((row) => row.id));
  return [...current, ...older.filter((row) => !known.has(row.id))];
}

/** "3d 4h", "5h 20m", "12m", "under a minute": how long a ticket stayed in a list, in the two largest units. */
export function formatTimeInState(ms: number, labels: { day: string; hour: string; minute: string; underMinute: string }): string {
  if (!Number.isFinite(ms) || ms < 60_000) return labels.underMinute;
  const minutes = Math.floor(ms / 60_000);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  const parts: string[] = [];
  if (days > 0) parts.push(`${days}${labels.day}`);
  if (hours > 0) parts.push(`${hours}${labels.hour}`);
  if (days === 0 && mins > 0) parts.push(`${mins}${labels.minute}`);
  return parts.slice(0, 2).join(" ");
}
