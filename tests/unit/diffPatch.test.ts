import { describe, expect, it } from "vitest";
import { parseUnifiedPatch } from "@/lib/diffPatch";

const patch = ["@@ -1,4 +1,5 @@", " # Title", "-old line", "+new line", "+another", " ", " tail", "@@ -20,2 +21,2 @@ function x() {", "-a", "+b", "\\ No newline at end of file", ""].join("\n");

describe("parseUnifiedPatch", () => {
  it("reads hunks with the line numbers of the old and the new file", () => {
    const hunks = parseUnifiedPatch(patch);
    expect(hunks).toHaveLength(2);
    expect(hunks[0]!.header).toBe("@@ -1,4 +1,5 @@");
    expect(hunks[0]!.lines.map((l) => [l.type, l.oldNumber, l.newNumber, l.text])).toEqual([
      ["context", 1, 1, "# Title"],
      ["del", 2, null, "old line"],
      ["add", null, 2, "new line"],
      ["add", null, 3, "another"],
      ["context", 3, 4, ""],
      ["context", 4, 5, "tail"],
    ]);
  });

  it("starts numbering again at each hunk, and keeps the no-newline note out of the numbers", () => {
    const second = parseUnifiedPatch(patch)[1]!;
    expect(second.lines.map((l) => [l.type, l.oldNumber, l.newNumber])).toEqual([["del", 20, null], ["add", null, 21], ["note", null, null]]);
    expect(second.lines[2]!.text).toBe("No newline at end of file");
  });

  it("gives nothing for an empty patch or text before any hunk", () => {
    expect(parseUnifiedPatch("")).toEqual([]);
    expect(parseUnifiedPatch("diff --git a/x b/x\n--- a/x\n+++ b/x")).toEqual([]);
  });
});
