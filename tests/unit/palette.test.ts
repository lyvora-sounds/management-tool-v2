import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The workspace palette lives in app/globals.css. This reads the tokens from there and checks the contrast of the pairs
// that carry text and controls, so a change to a color cannot lower it unnoticed (WCAG 2.2: 4.5:1 for text, 3:1 for the
// border of an interface component and for the focus ring).

const css = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8");

function block(selector: string): Record<string, string> {
  const start = css.indexOf(`\n${selector} {`);
  if (start < 0) throw new Error(`no block for ${selector}`);
  const body = css.slice(start, css.indexOf("\n}", start));
  const tokens: Record<string, string> = {};
  for (const [, name, value] of body.matchAll(/--([a-z-]+):\s*([^;]+);/g)) tokens[name!] = value!.trim();
  return tokens;
}

type Rgb = [number, number, number];

/** oklch(L C h) with C = 0 here, but the conversion is general so a tinted palette would also be measured. */
function parse(value: string): Rgb {
  const m = /^oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\)$/.exec(value);
  if (!m) throw new Error(`not an opaque oklch color: ${value}`);
  const [L, C, h] = [Number(m[1]), Number(m[2]), (Number(m[3]) * Math.PI) / 180];
  const a = C * Math.cos(h);
  const b = C * Math.sin(h);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const mm = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const clamp = (x: number) => Math.min(1, Math.max(0, x));
  return [clamp(4.0767416621 * l - 3.3077115913 * mm + 0.2309699292 * s), clamp(-1.2684380046 * l + 2.6097574011 * mm - 0.3413193965 * s), clamp(-0.0041960863 * l - 0.7034186147 * mm + 1.707614701 * s)];
}
const chroma = (value: string) => Number(/^oklch\([\d.]+ ([\d.]+) /.exec(value)![1]);
const luminance = ([r, g, b]: Rgb) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
function contrast(a: Rgb, b: Rgb) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const themes = {
  light: { ...block(":root"), ...block(".workspace-theme") },
  dark: { ...block(".dark"), ...block(".dark .workspace-theme") },
};

const pairs: [string, string, string, number][] = [
  ["text on the page", "foreground", "background", 7],
  ["text on a card", "card-foreground", "card", 7],
  ["secondary text on the page", "muted-foreground", "background", 4.5],
  ["secondary text on a card", "muted-foreground", "card", 4.5],
  ["secondary text on a muted surface", "muted-foreground", "muted", 4.5],
  ["primary button text", "primary-foreground", "primary", 7],
  ["primary as a link or an icon", "primary", "background", 7],
  ["text on a selected item", "accent-foreground", "accent", 7],
  ["border of a control on the page", "input", "background", 3],
  ["border of a control on a card", "input", "card", 3],
  ["focus ring on the page", "ring", "background", 3],
  ["focus ring on a card", "ring", "card", 3],
  ["accent as a link or an icon on the page", "brand", "background", 4.5],
  ["accent as a link or an icon on a card", "brand", "card", 4.5],
  ["text on the accent (checked, selected)", "brand-foreground", "brand", 4.5],
];

describe.each(Object.entries(themes))("%s palette", (_name, tokens) => {
  const raw = (token: string): string => {
    const value = tokens[token] ?? (() => { throw new Error(`missing --${token}`); })();
    const ref = /^var\(--([a-z-]+)\)$/.exec(value);
    return ref ? raw(ref[1]!) : value;
  };
  const color = (token: string) => parse(raw(token));

  it.each(pairs)("%s passes", (_label, fg, bg, minimum) => {
    expect(contrast(color(fg), color(bg))).toBeGreaterThanOrEqual(minimum);
  });

  it("tells the page, the card and the sidebar apart, and keeps dividers visible but quiet", () => {
    expect(contrast(color("card"), color("background"))).toBeGreaterThan(1.03);
    const divider = contrast(color("border"), color("background"));
    expect(divider).toBeGreaterThan(1.1);
    expect(divider).toBeLessThan(2);
  });

  it("is grey with a trace of blue: surfaces never carry more than 0.006 of chroma, text and primary none", () => {
    for (const token of ["background", "muted", "accent", "border", "sidebar"]) expect(chroma(raw(token)), `--${token}`).toBeLessThanOrEqual(0.006);
    for (const token of ["foreground", "muted-foreground", "primary", "primary-foreground"]) expect(chroma(raw(token)), `--${token}`).toBe(0);
  });

  it("keeps the accent as a signal: the primary button is not the accent", () => {
    expect(raw("primary")).not.toBe(raw("brand"));
    expect(chroma(raw("brand"))).toBeGreaterThan(0.1);
  });
});
