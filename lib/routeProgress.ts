/** Decides whether a click on a link starts a page change worth showing a loading line for. */
export function isPageChangeClick(
  click: {
    button: number;
    defaultPrevented: boolean;
    metaKey: boolean;
    ctrlKey: boolean;
    shiftKey: boolean;
    altKey: boolean;
  },
  link: { href: string; target: string; download: boolean },
  current: { origin: string; pathname: string; search: string },
): boolean {
  if (click.button !== 0 || click.defaultPrevented) return false;
  if (click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return false;
  if (link.download || (link.target && link.target !== "_self")) return false;

  let url: URL;
  try {
    url = new URL(link.href, current.origin);
  } catch {
    return false;
  }
  if (url.origin !== current.origin) return false;
  // Same page (hash jump or the same address): nothing loads.
  return url.pathname !== current.pathname || url.search !== current.search;
}
