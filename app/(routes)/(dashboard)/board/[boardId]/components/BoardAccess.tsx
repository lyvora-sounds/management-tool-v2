"use client";

import { createContext, useContext } from "react";

type BoardAccessValue = {
  canEdit: boolean;
  /** The board's key (`KI`), so a ticket's number can be written as the key people use (`KI-00057`). */
  boardKey?: string;
};

const BoardAccessContext = createContext<BoardAccessValue>({ canEdit: false });

export function BoardAccessProvider({
  canEdit,
  boardKey,
  children,
}: BoardAccessValue & { children: React.ReactNode }) {
  return <BoardAccessContext.Provider value={{ canEdit, boardKey }}>{children}</BoardAccessContext.Provider>;
}

export function useBoardAccess() {
  return useContext(BoardAccessContext);
}
