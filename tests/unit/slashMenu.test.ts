import { describe, expect, it } from "vitest";
import { filterSlashItems, slashMatch, triggerMatch } from "@/lib/slashMenu";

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

describe("triggerMatch", () => {
  it("tells which menu is asked for, at the start of a line or after a space", () => {
    expect(triggerMatch("/head")).toEqual({ trigger: "/", query: "head", length: 5 });
    expect(triggerMatch("see #KI-5")).toEqual({ trigger: "#", query: "KI-5", length: 5 });
    expect(triggerMatch("ask @An")).toEqual({ trigger: "@", query: "An", length: 3 });
    expect(triggerMatch("#")).toEqual({ trigger: "#", query: "", length: 1 });
  });

  it("does not open inside a word, an address, an e-mail or after a second trigger", () => {
    for (const text of ["C#", "a/b", "me@example.com", "https://x.dev/#top", "##", "@@", "#/", "/#"]) {
      expect(triggerMatch(text)).toBeNull();
    }
  });

  it("closes once there is a space after it", () => {
    expect(triggerMatch("#KI-5 ")).toBeNull();
    expect(triggerMatch("@Ana Lopez")).toBeNull();
  });
});
