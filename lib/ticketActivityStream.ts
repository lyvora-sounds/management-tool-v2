/**
 * The one stream of a ticket: its comments and its history, in time order. Pure, so the order, the filters and the
 * paging can be tested without a screen.
 */

export type StreamFilter = "all" | "comments" | "history";
export const STREAM_FILTERS: readonly StreamFilter[] = ["all", "comments", "history"];

export type StreamComment = { id: string; createdAt: string };
export type StreamHistory = { id: string; createdAt: string };

export type StreamItem<C extends StreamComment, H extends StreamHistory> =
  | { kind: "comment"; key: string; at: number; comment: C }
  | { kind: "history"; key: string; at: number; log: H };

/**
 * Oldest first, as the comments always were. The API gives the history newest first and in pages, so it is sorted
 * here; at the same instant a comment comes before the history entry it caused, and ties keep their input order.
 */
export function buildStream<C extends StreamComment, H extends StreamHistory>(
  comments: C[],
  history: H[],
  filter: StreamFilter,
): StreamItem<C, H>[] {
  const items: StreamItem<C, H>[] = [];
  if (filter !== "history") {
    for (const comment of comments) {
      items.push({ kind: "comment", key: `c:${comment.id}`, at: Date.parse(comment.createdAt), comment });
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
