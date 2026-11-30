import { create } from "zustand";

/** One thing the command palette can do to the ticket that is open. */
export type TicketCommand = {
  id: string;
  label: string;
  /** Extra words that should also find the command (the palette matches the label and these). */
  keywords?: string;
  run: () => void | Promise<void>;
};

type TicketCommandsState = {
  /** The open ticket's title and a function that returns its commands as they are right now. */
  ticket: { title: string; commands: () => TicketCommand[] } | null;
  provide: (ticket: { title: string; commands: () => TicketCommand[] }) => void;
  /** Drops the ticket only if it is still the one that was provided (a ticket opened next must not be cleared). */
  release: (commands: () => TicketCommand[]) => void;
};

/**
 * The bridge between an open ticket and the command palette: the ticket owns the data and the saving, so it hands the
 * palette a list of commands that call it, and the palette never learns how a ticket is edited.
 */
export const useTicketCommands = create<TicketCommandsState>((set, get) => ({
  ticket: null,
  provide: (ticket) => set({ ticket }),
  release: (commands) => {
    if (get().ticket?.commands === commands) set({ ticket: null });
  },
}));

/** Matches a command against what was typed: every word typed has to appear in the label or the keywords. */
export function commandMatches(command: Pick<TicketCommand, "label" | "keywords">, query: string): boolean {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = `${command.label} ${command.keywords ?? ""}`.toLowerCase();
  return words.every((word) => haystack.includes(word));
}
