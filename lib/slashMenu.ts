/** What the person has typed after a `/` that opens the block menu, or null when there is no menu to show. */
export type SlashMatch = { query: string; length: number };

/**
 * The slash menu opens on `/` at the start of a line or after a space, and follows what is typed after it. `before` is
 * the text of the line up to the cursor. A `/` inside a word or a path (`a/b`, `https://x`) is just a character.
 */
export function slashMatch(before: string): SlashMatch | null {
  const match = /(?:^|\s)\/([^\s/]*)$/.exec(before);
  return match ? { query: match[1]!, length: match[1]!.length + 1 } : null;
}

/** Items whose label or keywords contain every word typed. An empty query keeps them all, in order. */
export function filterSlashItems<T extends { label: string; keywords?: string }>(items: readonly T[], query: string): T[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [...items];
  return items.filter((item) => {
    const haystack = `${item.label} ${item.keywords ?? ""}`.toLowerCase();
    return words.every((word) => haystack.includes(word));
  });
}

export type Trigger = "/" | "#" | "@";
export type TriggerMatch = SlashMatch & { trigger: Trigger };

/**
 * The menu the text before the cursor asks for: `/` lists blocks, `#` lists tickets and `@` lists people. Each opens
 * at the start of a line or after a space, so `a/b`, `C#`, an address or an e-mail never opens one.
 */
export function triggerMatch(before: string): TriggerMatch | null {
  const match = /(?:^|\s)([/#@])([^\s/#@]*)$/.exec(before);
  return match ? { trigger: match[1] as Trigger, query: match[2]!, length: match[2]!.length + 1 } : null;
}
