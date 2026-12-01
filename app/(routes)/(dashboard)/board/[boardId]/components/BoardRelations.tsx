"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/apiClient";
import { blockedTaskIds, type BoardRelation } from "@/lib/ticketRelations";
import { useBoardStore } from "../store/useBoardStore";

type BoardRelationsValue = {
  /** Tickets that are waiting for another one that is not done yet. */
  blockedIds: ReadonlySet<string>;
  /** Every relation of the board, for the roadmap's lines. */
  relations: readonly BoardRelation[];
  /** Reads the board's relations again, after one was added or removed. */
  refresh: () => void;
};

const empty: BoardRelationsValue = { blockedIds: new Set(), relations: [], refresh: () => {} };
const BoardRelationsContext = createContext<BoardRelationsValue>(empty);

/**
 * The board's relations, for the small "blocked" mark on a card. They are read once the board is drawn and again when a
 * ticket's relations change; which tickets are blocked is worked out from what the board shows now, so completing a
 * blocker frees the tickets it held at once.
 */
export function BoardRelationsProvider({ boardId, children }: { boardId: string; children: React.ReactNode }) {
  const [relations, setRelations] = useState<BoardRelation[]>([]);
  const [version, setVersion] = useState(0);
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
  const blockedIds = useMemo(
    () => blockedTaskIds(relations, new Map(lists.flatMap((list) => list.tasks.map((task) => [task.id, task] as const)))),
    [relations, lists],
  );
  const value = useMemo(() => ({ blockedIds, relations, refresh }), [blockedIds, relations, refresh]);
  return <BoardRelationsContext.Provider value={value}>{children}</BoardRelationsContext.Provider>;
}

export function useBoardRelations() {
  return useContext(BoardRelationsContext);
}
