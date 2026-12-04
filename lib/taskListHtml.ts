const TASK_ITEM = /<li\b[^>]*\bdata-type=(["'])taskItem\1[^>]*>/gi;

/**
 * Flips the checkbox of the nth task item of a description (in document order) and returns the new HTML, or null when
 * there is no such item. It edits the stored HTML in place, so everything else in the description stays as it was.
 */
export function toggleTaskItem(html: string, index: number): string | null {
  let seen = -1;
  for (const match of html.matchAll(TASK_ITEM)) {
    if (++seen !== index) continue;
    const open = match[0];
    const checked = !/\bdata-checked=(["'])true\1/i.test(open);
    const nextOpen = /\bdata-checked=(["'])(?:true|false)\1/i.test(open)
      ? open.replace(/\bdata-checked=(["'])(?:true|false)\1/i, `data-checked="${checked}"`)
      : open.replace(/>$/, ` data-checked="${checked}">`);

    // Keep the checkbox that follows in step with the item, as the editor writes it.
    const afterOpen = match.index + open.length;
    const rest = html.slice(afterOpen);
    const nextItem = rest.search(/<li\b/i);
    const scope = nextItem === -1 ? rest : rest.slice(0, nextItem);
    const input = /<input\b[^>]*>/i.exec(scope);
    let fixed = rest;
    if (input) {
      const bare = input[0].replace(/\s+checked(?:=(["'])[^"']*\1)?/gi, "");
      const next = checked ? bare.replace(/\s*\/?>$/, (end) => ` checked="checked"${end}`) : bare;
      fixed = rest.slice(0, input.index) + next + rest.slice(input.index + input[0].length);
    }
    return html.slice(0, match.index) + nextOpen + fixed;
  }
  return null;
}
