import { isFunctionalStorageAllowed } from "@/lib/cookieConsent";

/** The person's choice about one-letter shortcuts, kept on this device. Absent means on. */
export const SHORTCUTS_KEY = "kiki.shortcuts.off";
export const SHORTCUTS_EVENT = "kiki:shortcuts-changed";

export type TicketShortcut = "assign" | "priority" | "state" | "label" | "dueDate" | "comments" | "focus" | "help";

/** Keys are matched by what they type (`event.key`), not by where they sit, so es and tl layouts work. */
export const TICKET_SHORTCUT_KEYS: Record<TicketShortcut, string> = {
  assign: "a",
  priority: "p",
  state: "s",
  label: "l",
  dueDate: "d",
  comments: "c",
  focus: "z",
  help: "?",
};

const ACTION_BY_KEY = Object.fromEntries(
  Object.entries(TICKET_SHORTCUT_KEYS).map(([action, key]) => [key, action as TicketShortcut]),
) as Record<string, TicketShortcut>;

/** Anything that is itself a place to type or choose: a shortcut pressed there belongs to that control. */
const OWN_KEYS_SELECTOR =
  'input, textarea, select, [contenteditable=""], [contenteditable="true"], [role="textbox"], [role="listbox"], [role="option"], [role="menu"], [role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"], [role="searchbox"], [role="spinbutton"], [role="slider"]';

/** True when a key press is going into a text field, an editor or an open menu, so a shortcut must leave it alone. */
export function isTypingTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || typeof el.closest !== "function") return false;
  if (el.isContentEditable) return true;
  if (el.closest(OWN_KEYS_SELECTOR) !== null) return true;
  // A select that is closed is just a button to the person (a shortcut may follow the picker they closed); one that
  // is open owns the keys.
  return el.closest('[role="combobox"]')?.getAttribute("aria-expanded") === "true";
}

type KeyLike = Pick<KeyboardEvent, "key" | "metaKey" | "ctrlKey" | "altKey" | "shiftKey" | "repeat" | "isComposing" | "target">;

/**
 * Which ticket shortcut a key press is, or null. Plain keys only: Cmd/Ctrl/Alt belong to the browser and the palette,
 * Shift is allowed only where the character needs it (`?`), a held key does not repeat the action, and an IME
 * composing text is never interrupted.
 */
export function ticketShortcutFor(e: KeyLike): TicketShortcut | null {
  if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || e.isComposing) return null;
  if (isTypingTarget(e.target)) return null;
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  const action = ACTION_BY_KEY[key];
  if (!action) return null;
  // `?` is Shift+/ on some layouts and its own key on others; a letter with Shift is a different gesture (Caps Lock
  // types a capital without Shift, so it still counts).
  if (key !== "?" && e.shiftKey) return null;
  return action;
}

export type CalendarNavShortcut = "today" | "prev" | "next";

const CALENDAR_OVERLAY_SELECTOR =
  '[role="dialog"], [role="alertdialog"], [data-slot="popover-content"], [data-slot="dropdown-menu-content"], [data-slot="select-content"], [data-slot="toggle-group"]';

/**
 * Maps plain T / ArrowLeft / ArrowRight key presses on the calendar page when
 * no input, menu, dialog, popover, select, or toggle group owns the key.
 */
export function calendarNavShortcutFor(
  e: KeyLike,
  options: { hasOpenOverlay?: boolean } = {},
): CalendarNavShortcut | null {
  if (options.hasOpenOverlay) return null;
  if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.repeat || e.isComposing) return null;
  if (isTypingTarget(e.target)) return null;
  const el = e.target as HTMLElement | null;
  if (el && typeof el.closest === "function" && el.closest(CALENDAR_OVERLAY_SELECTOR) !== null) {
    return null;
  }
  if (e.key === "ArrowLeft") return "prev";
  if (e.key === "ArrowRight") return "next";
  if (e.key.length === 1 && e.key.toLowerCase() === "t") return "today";
  return null;
}

function readOff(): boolean {
  try {
    return localStorage.getItem(SHORTCUTS_KEY) === "1";
  } catch {
    return false;
  }
}

// Without functional storage the choice lasts until the page is reloaded.
let memoryOff: boolean | null = null;

export function readShortcutsEnabled(): boolean {
  return memoryOff !== null ? !memoryOff : !readOff();
}

export function writeShortcutsEnabled(enabled: boolean): void {
  memoryOff = !enabled;
  try {
    if (isFunctionalStorageAllowed()) {
      if (enabled) localStorage.removeItem(SHORTCUTS_KEY);
      else localStorage.setItem(SHORTCUTS_KEY, "1");
    }
  } catch {
    // No storage: the choice lasts until the page is reloaded.
  }
  window.dispatchEvent(new Event(SHORTCUTS_EVENT));
}

export function subscribeShortcuts(onChange: () => void): () => void {
  window.addEventListener(SHORTCUTS_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(SHORTCUTS_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}
