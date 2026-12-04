"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { apiFetch } from "@/lib/apiClient";
import { blockedTaskIds, type BoardRelation, type RelationSuggestion, type TicketRelation } from "@/lib/ticketRelations";
import { useBoardStore } from "../store/useBoardStore";

/** Where asking Kiki for dependencies stands. `done` means the answer is in `suggestions`, which may be empty. */
export type SuggestStatus = "idle" | "loading" | "done" | "no_key" | "unavailable" | "too_few" | "rate_limited" | "error";

type BoardRelationsValue = {
  /** Tickets that are waiting for another one that is not done yet. */
  blockedIds: ReadonlySet<string>;
  /** Every relation of the board, for the roadmap's lines. */
  relations: readonly BoardRelation[];
  /** Reads the board's relations again, after one was added or removed. */
  refresh: () => void;
  /** What Kiki proposed the last time someone asked; nothing exists until it is accepted. */
  suggestions: readonly RelationSuggestion[];
  suggestStatus: SuggestStatus;
  /** Asks Kiki, with the person's own AI key. Only ever called by a button. */
  suggest: () => Promise<void>;
  /**
   * Turns a suggestion into a relation. `viewpoint` is the ticket the person is looking at, so the answer is that
   * ticket's own relation; it returns null when the API refused (the suggestion is dropped: it cannot be accepted).
   */
  accept: (suggestion: RelationSuggestion, viewpoint?: string) => Promise<TicketRelation | null>;
  dismiss: (suggestion: RelationSuggestion) => Promise<void>;
};

const empty: BoardRelationsValue = {
  blockedIds: new Set(),
  relations: [],
  refresh: () => {},
  suggestions: [],
  suggestStatus: "idle",
  suggest: async () => {},
  accept: async () => null,
  dismiss: async () => {},
};
const BoardRelationsContext = createContext<BoardRelationsValue>(empty);

/**
 * The board's relations, for the small "blocked" mark on a card. They are read once the board is drawn and again when a
 * ticket's relations change; which tickets are blocked is worked out from what the board shows now, so completing a
 * blocker frees the tickets it held at once.
 */
export function BoardRelationsProvider({ boardId, children }: { boardId: string; children: React.ReactNode }) {
  const [relations, setRelations] = useState<BoardRelation[]>([]);
  const [version, setVersion] = useState(0);
  const [suggestions, setSuggestions] = useState<RelationSuggestion[]>([]);
  const [suggestStatus, setSuggestStatus] = useState<SuggestStatus>("idle");
  const t = useTranslations("relationSuggestions");
  const lists = useBoardStore((s) => s.lists);

  useEffect(() => {
    let cancelled = false;
    apiFetch(`/api/boards/${boardId}/relations`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { relations?: BoardRelation[] } | null) => {
        if (!cancelled && data?.relations) setRelations(data.relations);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [boardId, version]);

  const refresh = useCallback(() => setVersion((n) => n + 1), []);
  const suggest = useCallback(async () => {
    setSuggestStatus("loading");
    try {
      const response = await apiFetch(`/api/boards/${boardId}/relation-suggestions`, { method: "POST" });
      if (response.status === 429) return setSuggestStatus("rate_limited");
      if (!response.ok) return setSuggestStatus("error");
      const data = (await response.json()) as { suggestions: RelationSuggestion[]; reason?: "no_key" | "unavailable" | "too_few" };
      setSuggestions(data.suggestions);
      setSuggestStatus(data.reason ?? "done");
    } catch {
      setSuggestStatus("error");
    }
  }, [boardId]);

  const accept = useCallback(
    async (suggestion: RelationSuggestion, viewpoint?: string) => {
      const mine = viewpoint ?? suggestion.from.id;
      const blocker = mine === suggestion.from.id;
      const drop = () => setSuggestions((all) => all.filter((s) => s !== suggestion));
      try {
        const response = await apiFetch(`/api/tasks/${mine}/relations`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type: blocker ? "blocks" : "depends_on", taskId: blocker ? suggestion.to.id : suggestion.from.id }),
        });
        if (!response.ok) {
          // Already related or a loop made meanwhile: it cannot be accepted any more, so it is not offered again.
          if (response.status === 400 || response.status === 409) drop();
          const body = (await response.json().catch(() => null)) as { message?: string } | null;
          toast.error(body?.message || t("acceptFailed"));
          return null;
        }
        drop();
        setVersion((n) => n + 1);
        return (await response.json()) as TicketRelation;
      } catch {
        toast.error(t("acceptFailed"));
        return null;
      }
    },
    [t],
  );

  const dismiss = useCallback(
    async (suggestion: RelationSuggestion) => {
      setSuggestions((all) => all.filter((s) => s !== suggestion));
      try {
        const response = await apiFetch(`/api/boards/${boardId}/relation-suggestions/dismiss`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fromTaskId: suggestion.from.id, toTaskId: suggestion.to.id }),
        });
        if (!response.ok) throw new Error(String(response.status));
      } catch {
        setSuggestions((all) => [...all, suggestion]);
        toast.error(t("dismissFailed"));
      }
    },
    [boardId, t],
  );

  const blockedIds = useMemo(
    () => blockedTaskIds(relations, new Map(lists.flatMap((list) => list.tasks.map((task) => [task.id, task] as const)))),
    [relations, lists],
  );
  const value = useMemo(
    () => ({ blockedIds, relations, refresh, suggestions, suggestStatus, suggest, accept, dismiss }),
    [blockedIds, relations, refresh, suggestions, suggestStatus, suggest, accept, dismiss],
  );
  return <BoardRelationsContext.Provider value={value}>{children}</BoardRelationsContext.Provider>;
}

export function useBoardRelations() {
  return useContext(BoardRelationsContext);
}
