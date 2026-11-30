const ENTITIES: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&nbsp;": " " };

/**
 * The text of a ticket description (stored as HTML) for a quick look: tags dropped, blocks and list items separated
 * by a space, entities decoded, and cut at a word with an ellipsis when it is longer than `max`.
 */
export function descriptionExcerpt(html: string | null | undefined, max = 320): string {
  if (!html) return "";
  const text = html
    .replace(/<(?:script|style)\b[\s\S]*?<\/(?:script|style)>/gi, " ")
    .replace(/<\/(?:p|h[1-6]|li|ul|ol|blockquote|pre|div|tr)>|<br\s*\/?>|<hr\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/&(?:amp|lt|gt|quot|nbsp|#39);/g, (entity) => ENTITIES[entity] ?? entity)
    .replace(/\s+/g, " ")
    .trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}
