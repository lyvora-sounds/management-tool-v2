import { describe, expect, it } from "vitest";
import {
  calendarNavShortcutFor,
  isTypingTarget,
  ticketShortcutFor,
  TICKET_SHORTCUT_KEYS,
} from "@/lib/shortcuts";

/** The unit tests run without a DOM: a target is whatever answers `closest` and `isContentEditable`. */
const target = (opts: { matches?: boolean; editable?: boolean; combobox?: "open" | "closed" } = {}) =>
  ({
    isContentEditable: opts.editable ?? false,
    closest: (selector: string) =>
      selector === '[role="combobox"]'
        ? opts.combobox
          ? { getAttribute: () => (opts.combobox === "open" ? "true" : "false") }
          : null
        : opts.matches
          ? {}
          : null,
  }) as unknown as EventTarget;

const press = (key: string, extra: Partial<Parameters<typeof ticketShortcutFor>[0]> = {}) =>
  ticketShortcutFor({
    key,
    metaKey: false,
    ctrlKey: false,
    altKey: false,
    shiftKey: false,
    repeat: false,
    isComposing: false,
    target: target(),
    ...extra,
  });

describe("ticketShortcutFor", () => {
  it("maps each plain letter to its action", () => {
    expect(press("a")).toBe("assign");
    expect(press("p")).toBe("priority");
    expect(press("s")).toBe("state");
    expect(press("l")).toBe("label");
    expect(press("d")).toBe("dueDate");
    expect(press("c")).toBe("comments");
    expect(press("z")).toBe("focus");
    expect(press("?", { shiftKey: true })).toBe("help");
  });

  it("covers every action once", () => {
    expect(new Set(Object.values(TICKET_SHORTCUT_KEYS)).size).toBe(Object.keys(TICKET_SHORTCUT_KEYS).length);
  });

  it("accepts a capital typed with Caps Lock, but not Shift+letter", () => {
    expect(press("A")).toBe("assign");
    expect(press("A", { shiftKey: true })).toBeNull();
  });

  it("types the help key the same on layouts where it is Shift+/ and where it is its own key", () => {
    expect(press("?", { shiftKey: false })).toBe("help");
    expect(press("?", { shiftKey: true })).toBe("help");
  });

  it("leaves browser and palette combinations alone", () => {
    expect(press("a", { metaKey: true })).toBeNull();
    expect(press("a", { ctrlKey: true })).toBeNull();
    expect(press("a", { altKey: true })).toBeNull();
    expect(press("k", { metaKey: true })).toBeNull();
  });

  it("ignores a held key and text being composed by an input method", () => {
    expect(press("a", { repeat: true })).toBeNull();
    expect(press("a", { isComposing: true })).toBeNull();
  });

  it("ignores keys that are not shortcuts, including layouts that type something else", () => {
    expect(press("x")).toBeNull();
    expect(press("Escape")).toBeNull();
    expect(press("ArrowLeft")).toBeNull();
    // A Cyrillic or Greek layout types other characters: no shortcut, and nothing breaks.
    expect(press("ф")).toBeNull();
    expect(press("α")).toBeNull();
  });

  it("does nothing while a text field, editor or menu has the key", () => {
    expect(press("a", { target: target({ matches: true }) })).toBeNull();
    expect(press("a", { target: target({ editable: true }) })).toBeNull();
  });

  it("works from a select that is closed, but not while it is open", () => {
    expect(press("p", { target: target({ combobox: "closed" }) })).toBe("priority");
    expect(press("p", { target: target({ combobox: "open" }) })).toBeNull();
  });
});

describe("isTypingTarget", () => {
  it("is false for no target and for something that cannot be asked", () => {
    expect(isTypingTarget(null)).toBe(false);
    expect(isTypingTarget({} as EventTarget)).toBe(false);
  });

  it("asks the element and its ancestors", () => {
    expect(isTypingTarget(target({ matches: true }))).toBe(true);
    expect(isTypingTarget(target())).toBe(false);
    expect(isTypingTarget(target({ editable: true }))).toBe(true);
  });
});

describe("calendarNavShortcutFor", () => {
  const calPress = (
    key: string,
    extra: Partial<Parameters<typeof calendarNavShortcutFor>[0]> = {},
    opts: Parameters<typeof calendarNavShortcutFor>[1] = {},
  ) =>
    calendarNavShortcutFor(
      {
        key,
        metaKey: false,
        ctrlKey: false,
        altKey: false,
        shiftKey: false,
        repeat: false,
        isComposing: false,
        target: target(),
        ...extra,
      },
      opts,
    );

  it("maps t, ArrowLeft, and ArrowRight when no input or overlay owns the key", () => {
    expect(calPress("t")).toBe("today");
    expect(calPress("T")).toBe("today");
    expect(calPress("ArrowLeft")).toBe("prev");
    expect(calPress("ArrowRight")).toBe("next");
  });

  it("ignores modifiers, held keys, typing targets, and open dialogs or popovers", () => {
    expect(calPress("T", { shiftKey: true })).toBeNull();
    expect(calPress("t", { metaKey: true })).toBeNull();
    expect(calPress("ArrowLeft", { altKey: true })).toBeNull();
    expect(calPress("ArrowRight", { repeat: true })).toBeNull();
    expect(calPress("t", { target: target({ matches: true }) })).toBeNull();
    expect(calPress("ArrowLeft", { target: target({ editable: true }) })).toBeNull();
    expect(calPress("t", {}, { hasOpenOverlay: true })).toBeNull();
    expect(calPress("ArrowRight", {}, { hasOpenOverlay: true })).toBeNull();
  });
});
