import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = new URL("../../", import.meta.url).pathname;
const css = readFileSync(join(root, "app/globals.css"), "utf8");

function sources(dir: string, found: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      if (!["node_modules", ".next", "(home)"].includes(name)) sources(path, found);
    } else if (path.endsWith(".tsx")) found.push(path);
  }
  return found;
}

function openingTags(text: string, tagName: string): { line: number; tag: string }[] {
  const results: { line: number; tag: string }[] = [];
  const pattern = new RegExp(`<${tagName}(?=[\\s/>])`, "g");
  for (const match of text.matchAll(pattern)) {
    const start = match.index ?? 0;
    let i = start + match[0].length;
    let depth = 0;
    let quote: string | null = null;
    while (i < text.length) {
      const ch = text[i];
      if (quote) {
        if (ch === "\\" && quote !== "`") {
          i += 2;
          continue;
        }
        if (ch === quote) quote = null;
      } else if (ch === "\"" || ch === "'" || ch === "`") {
        quote = ch;
      } else if (ch === "{") {
        depth += 1;
      } else if (ch === "}") {
        depth = Math.max(0, depth - 1);
      } else if (ch === ">" && depth === 0) {
        const line = text.slice(0, start).split("\n").length;
        results.push({ line, tag: text.slice(start, i + 1) });
        break;
      }
      i += 1;
    }
  }
  return results;
}

describe("accessibility guards", () => {
  it("honours prefers-reduced-motion for every animation and transition", () => {
    const block = /@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/.exec(css)?.[1] ?? "";
    expect(block).toContain("animation-duration: 0.01ms !important");
    expect(block).toContain("transition-duration: 0.01ms !important");
  });

  it("keeps content text at 12px or more: only the initials of a small avatar circle may be smaller", () => {
    const offenders: string[] = [];
    for (const file of [...sources(join(root, "app")), ...sources(join(root, "components"))]) {
      readFileSync(file, "utf8").split("\n").forEach((line, index) => {
        if (!/text-\[(9|10|11)px\]/.test(line)) return;
        const avatar = /rounded-full/.test(line) && /\b(size-[3-6]|h-[3-6]|w-[3-6])\b/.test(line);
        if (!avatar) offenders.push(`${file.replace(root, "")}:${index + 1}`);
      });
    }
    expect(offenders).toEqual([]);
  });

  it("has no native select or window.confirm left in the app", () => {
    const offenders: string[] = [];
    for (const file of [...sources(join(root, "app")), ...sources(join(root, "components"))]) {
      if (file.includes("components/ui/")) continue;
      const text = readFileSync(file, "utf8");
      if (/<select[\s>]/.test(text)) offenders.push(`${file.replace(root, "")}: <select>`);
      if (/window\.confirm\(|[^.\w]confirm\(\{?[^)]*\)\)\s*return/.test(text) && !/useConfirm/.test(text)) offenders.push(`${file.replace(root, "")}: confirm()`);
    }
    expect(offenders).toEqual([]);
  });

  it("sets nativeButton={false} whenever Button renders a non-<button> element", () => {
    const offenders: string[] = [];
    for (const file of [...sources(join(root, "app")), ...sources(join(root, "components"))]) {
      const text = readFileSync(file, "utf8");
      for (const { line, tag } of openingTags(text, "Button")) {
        if (!/\brender\s*=/.test(tag)) continue;
        if (/\brender\s*=\s*\{\s*<button\b/.test(tag)) continue;
        if (/\bnativeButton\s*=\s*\{\s*false\s*\}/.test(tag)) continue;
        offenders.push(`${file.replace(root, "")}:${line}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
