import { describe, expect, it } from "vitest";
import { isPageChangeClick } from "@/lib/routeProgress";

const click = { button: 0, defaultPrevented: false, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false };
const link = { href: "/board/abc", target: "", download: false };
const here = { origin: "https://app.test", pathname: "/dashboard", search: "" };

describe("isPageChangeClick", () => {
  it("starts for an internal link to another page", () => {
    expect(isPageChangeClick(click, link, here)).toBe(true);
    expect(isPageChangeClick(click, { ...link, href: "https://app.test/board/abc" }, here)).toBe(true);
  });
  it("starts when only the query changes", () => {
    expect(isPageChangeClick(click, { ...link, href: "/dashboard?tab=2" }, here)).toBe(true);
  });
  it("ignores the current page, hash jumps and external links", () => {
    expect(isPageChangeClick(click, { ...link, href: "/dashboard" }, here)).toBe(false);
    expect(isPageChangeClick(click, { ...link, href: "/dashboard#top" }, here)).toBe(false);
    expect(isPageChangeClick(click, { ...link, href: "https://other.test/x" }, here)).toBe(false);
  });
  it("ignores new-tab clicks, modified clicks, downloads and prevented clicks", () => {
    expect(isPageChangeClick({ ...click, metaKey: true }, link, here)).toBe(false);
    expect(isPageChangeClick({ ...click, button: 1 }, link, here)).toBe(false);
    expect(isPageChangeClick({ ...click, defaultPrevented: true }, link, here)).toBe(false);
    expect(isPageChangeClick(click, { ...link, target: "_blank" }, here)).toBe(false);
    expect(isPageChangeClick(click, { ...link, download: true }, here)).toBe(false);
  });
});
