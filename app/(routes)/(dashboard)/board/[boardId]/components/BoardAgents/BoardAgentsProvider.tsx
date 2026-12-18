"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/apiClient";
import type { ApiAgent } from "@/lib/agents";

type Value = {
  agents: ApiAgent[];
  /** The ids of the agents' bot users: what an assignee or a mention carries. */
  agentUserIds: Set<string>;
  refresh: () => Promise<void>;
};

const EMPTY: Value = { agents: [], agentUserIds: new Set(), refresh: async () => {} };
const BoardAgentsContext = createContext<Value>(EMPTY);

/**
 * The agents of the board, for whoever needs to tell them from people: the assignee picker, the cards, the mentions
 * and the ticket. Anyone who can read the board can read them; a failure leaves the board as it was without agents.
 */
export function BoardAgentsProvider({ boardId, children }: { boardId: string; children: React.ReactNode }) {
  const [agents, setAgents] = useState<ApiAgent[]>([]);

  const refresh = useCallback(async () => {
    try {
      const res = await apiFetch(`/api/boards/${boardId}/agents`);
      if (!res.ok) return;
      const data = (await res.json()) as unknown;
      if (Array.isArray(data)) setAgents(data as ApiAgent[]);
    } catch {
      // The board works without them.
    }
  }, [boardId]);

  useEffect(() => {
    const timeout = setTimeout(() => void refresh(), 0);
    return () => clearTimeout(timeout);
  }, [refresh]);

  const value = useMemo<Value>(() => ({ agents, agentUserIds: new Set(agents.map((agent) => agent.userId)), refresh }), [agents, refresh]);
  return <BoardAgentsContext.Provider value={value}>{children}</BoardAgentsContext.Provider>;
}

export function useBoardAgents() {
  return useContext(BoardAgentsContext);
}
