import { describe, expect, it } from "vitest";
import { filterSlashItems, slashMatch } from "@/lib/slashMenu";

describe("slashMatch", () => {
  it("opens on a slash at the start of the line or after a space, and follows what is typed", () => {
    expect(slashMatch("/")).toEqual({ query: "", length: 1 });
    expect(slashMatch("/head")).toEqual({ query: "head", length: 5 });
    expect(slashMatch("Hello /task")).toEqual({ query: "task", length: 5 });
    expect(slashMatch("Hello /x")).toEqual({ query: "x", length: 2 });
  });

  it("does not open on a slash inside a word, a path or an address", () => {
    expect(slashMatch("a/b")).toBeNull();
    expect(slashMatch("https://example.com")).toBeNull();
    expect(slashMatch("and/or")).toBeNull();
  });

  it("closes once the slash text has a space or a second slash, or the cursor left it", () => {
    expect(slashMatch("/head ")).toBeNull();
    expect(slashMatch("/head er")).toBeNull();
    expect(slashMatch("//")).toBeNull();
    expect(slashMatch("")).toBeNull();
  });
});

describe("filterSlashItems", () => {
  const items = [
    { label: "Heading", keywords: "title h2" },
    { label: "Task list", keywords: "todo checklist" },
    { label: "Divider" },
  ];

  it("keeps everything, in order, when nothing is typed", () => {
    expect(filterSlashItems(items, "").map((i) => i.label)).toEqual(["Heading", "Task list", "Divider"]);
    expect(filterSlashItems(items, "   ")).toHaveLength(3);
  });

  it("matches the label or the keywords, ignoring case, with every word typed", () => {
    expect(filterSlashItems(items, "TASK").map((i) => i.label)).toEqual(["Task list"]);
    expect(filterSlashItems(items, "todo").map((i) => i.label)).toEqual(["Task list"]);
    expect(filterSlashItems(items, "task todo")).toHaveLength(1);
    expect(filterSlashItems(items, "task title")).toHaveLength(0);
  });
});
