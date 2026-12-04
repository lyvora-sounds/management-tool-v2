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
});
