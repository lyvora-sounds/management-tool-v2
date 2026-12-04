/** A ticket key as people write it in a description: `#KI-00057` (the board's two letters, a dash, the number). */
const KEY_IN_TEXT = /(^|[^\w&#/-])#([A-Za-z]{2}-\d{1,9})(?![\w-])/g;

/** The visible key of a ticket: the board's key plus its number, `KI-00057`. */
export function formatTicketKey(boardKey: string, number: number): string {
  return `${boardKey.toUpperCase()}-${String(number).padStart(5, "0")}`;
}

/** The same key however it was typed (`ki-57`, `KI-00057`), so the text and the answer of the API meet. */
export function normalizeTicketKey(key: string): string {
  const [board, number] = key.split("-");
  return formatTicketKey(board!, Number(number));
}

/** A piece of the HTML: a tag (`<a>`, `<code>`…) or the text between tags. */
function splitHtml(html: string): { tag: boolean; value: string }[] {
  return html.split(/(<[^>]*>)/).filter(Boolean).map((value) => ({ tag: value.startsWith("<"), value }));
}

/** Calls `visit` for each stretch of text that is not inside a link, a code span or a code block. */
function mapPlainText(html: string, visit: (text: string) => string): string {
  let skip = 0;
  return splitHtml(html)
    .map(({ tag, value }) => {
      if (tag) {
        const name = /^<\/?\s*([a-z0-9]+)/i.exec(value)?.[1]?.toLowerCase();
        if (name === "a" || name === "code" || name === "pre") skip += value.startsWith("</") ? -1 : value.endsWith("/>") ? 0 : 1;
        skip = Math.max(skip, 0);
        return value;
      }
      return skip > 0 ? value : visit(value);
    })
    .join("");
}

/** The ticket keys written as `#KI-00057` in the text of a (sanitized) description, each once, normalized. */
export function extractTicketKeys(html: string): string[] {
  const keys = new Set<string>();
  mapPlainText(html, (text) => {
    for (const match of text.matchAll(KEY_IN_TEXT)) keys.add(normalizeTicketKey(match[2]!));
    return text;
  });
  return [...keys];
}

export type LinkableTicket = { id: string; boardId: string; title: string };

const escape = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/**
 * Turns `#KI-00057` into a chip that links to the ticket, but only for the keys in `tickets` (the ones the API said
 * the person can read). Any other key stays exactly as it was written, so nothing about a ticket that cannot be
 * read shows up. Text inside a link, a code span or a code block is left alone.
 */
export function linkTicketKeys(html: string, tickets: ReadonlyMap<string, LinkableTicket>): string {
  if (tickets.size === 0) return html;
  return mapPlainText(html, (text) =>
    text.replace(KEY_IN_TEXT, (whole, before: string, raw: string) => {
      const key = normalizeTicketKey(raw);
      const ticket = tickets.get(key);
      if (!ticket) return whole;
      return `${before}<a class="kiki-ticket-link" href="/board/${encodeURIComponent(ticket.boardId)}?taskId=${encodeURIComponent(ticket.id)}" data-ticket-id="${escape(ticket.id)}" data-board-id="${escape(ticket.boardId)}" title="${escape(ticket.title)}">${key}</a>`;
    }),
  );
}
