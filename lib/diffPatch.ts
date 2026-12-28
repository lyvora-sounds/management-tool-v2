export type DiffLine = {
  type: "add" | "del" | "context" | "note";
  /** Line number in the old file; null for an added line. */
  oldNumber: number | null;
  /** Line number in the new file; null for a removed line. */
  newNumber: number | null;
  text: string;
};
export type DiffHunk = { header: string; lines: DiffLine[] };

const HUNK = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/;

/**
 * Reads the unified diff GitHub gives for a file (what follows the `---`/`+++` lines) into hunks of lines with their numbers
 * in the old and the new file. Lines before the first hunk header are ignored.
 */
export function parseUnifiedPatch(patch: string): DiffHunk[] {
  const hunks: DiffHunk[] = [];
  let current: DiffHunk | null = null;
  let oldNumber = 0;
  let newNumber = 0;
  for (const raw of patch.split("\n")) {
    const header = HUNK.exec(raw);
    if (header) {
      oldNumber = Number(header[1]);
      newNumber = Number(header[2]);
      current = { header: raw, lines: [] };
      hunks.push(current);
      continue;
    }
    if (!current) continue;
    if (raw.startsWith("\\")) {
      current.lines.push({ type: "note", oldNumber: null, newNumber: null, text: raw.slice(1).trim() });
    } else if (raw.startsWith("+")) {
      current.lines.push({ type: "add", oldNumber: null, newNumber: newNumber++, text: raw.slice(1) });
    } else if (raw.startsWith("-")) {
      current.lines.push({ type: "del", oldNumber: oldNumber++, newNumber: null, text: raw.slice(1) });
    } else if (raw === "") {
      // A blank context line is " " in a patch; a truly empty piece is only what the final newline leaves.
      continue;
    } else {
      current.lines.push({ type: "context", oldNumber: oldNumber++, newNumber: newNumber++, text: raw.slice(1) });
    }
  }
  return hunks;
}
