import { describe, expect, it } from "vitest";
import { descriptionExcerpt } from "@/lib/ticketPeek";

describe("descriptionExcerpt", () => {
  it("is empty when there is no description", () => {
    expect(descriptionExcerpt(null)).toBe("");
    expect(descriptionExcerpt(undefined)).toBe("");
    expect(descriptionExcerpt("")).toBe("");
  });

  it("drops the tags and keeps blocks and list items apart", () => {
    expect(descriptionExcerpt("<h3>Summary</h3><p>Do the <strong>thing</strong>.</p><ul><li>one</li><li>two</li></ul>")).toBe(
      "Summary Do the thing. one two",
    );
  });

  it("decodes the common entities and collapses whitespace", () => {
    expect(descriptionExcerpt("<p>a &amp; b&nbsp;&lt;c&gt;\n\n  d</p>")).toBe("a & b <c> d");
  });

  it("never lets a script or style through", () => {
    expect(descriptionExcerpt("<p>ok</p><script>alert(1)</script><style>p{}</style>")).toBe("ok");
  });

  it("cuts a long text at a word and adds an ellipsis", () => {
    const out = descriptionExcerpt(`<p>${"word ".repeat(100)}</p>`, 50);
    expect(out.endsWith("…")).toBe(true);
    expect(out.length).toBeLessThanOrEqual(51);
    expect(out).not.toMatch(/wor…$/);
  });

  it("keeps a text that fits as it is", () => {
    expect(descriptionExcerpt("<p>short</p>", 50)).toBe("short");
  });
});
