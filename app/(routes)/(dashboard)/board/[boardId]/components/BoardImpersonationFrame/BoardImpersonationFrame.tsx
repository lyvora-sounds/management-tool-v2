"use client";

import { useEffect, useMemo, useState, type ComponentProps } from "react";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { apiFetch } from "@/lib/apiClient";
import { listsFromApi } from "@/lib/api/boardView";
import type { ApiBoardLink, ApiBoardView } from "@/lib/api/types";
import {
  boardImpersonationFailure,
  SCOPED_BOARD_VIEW_POLL_MS,
  scopedBoardViewRequest,
  subscribeBoardViewRefresh,
} from "@/lib/boardImpersonation";
import { useBoardImpersonation } from "@/hooks/useBoardImpersonation";
import { Button } from "@/components/ui/button";
import { BoardHeader } from "../BoardHeader/BoardHeader";
import { BoardContent } from "../BoardContent/BoardContent";
import { BoardAgentsProvider, useBoardAgents } from "../BoardAgents/BoardAgentsProvider";
import type { BoardUser, ListWithTasks } from "../TaskCard/TaskCard.types";

/**
 * The board's people include the bot users of its agents. They are not people: they have their own group in the
 * assignee picker, so they are taken out of the list everyone else picks from.
 */
function BoardContentForPeople({ boardUsers, ...props }: ComponentProps<typeof BoardContent>) {
  const { agentUserIds } = useBoardAgents();
  const people = useMemo(() => boardUsers.filter((person) => !agentUserIds.has(person.id)), [boardUsers, agentUserIds]);
  return <BoardContent {...props} boardUsers={people} />;
}

export type BoardFrameView = {
  title: string;
  isOwner: boolean;
  canManage: boolean;
  canEdit: boolean;
  links: ApiBoardLink[];
  /** Board setting, before the viewer's edit right is applied. */
  memberCanAssign: boolean;
  boardKey: string;
  keyLocked: boolean;
  lists: ListWithTasks[];
  people: BoardUser[];
};

function fromApi(data: ApiBoardView): BoardFrameView {
  return {
    title: data.board.title,
    isOwner: data.isOwner,
    canManage: data.canManage,
    canEdit: data.canEdit,
    links: data.board.links ?? [],
    memberCanAssign: data.board.memberCanAssign,
    boardKey: data.board.key,
    keyLocked: data.board.nextTicketNumber > 1,
    lists: listsFromApi(data),
    people: data.people,
  };
}

/**
 * The server render is the signed-in admin (the board token is not a cookie).
 * Once a board session matches this board, refetch the view with the header
 * (and keep polling) so the screen uses the member's role.
 */
export function BoardImpersonationFrame({
  boardId,
  initial,
}: {
  boardId: string;
  initial: BoardFrameView;
}) {
  const t = useTranslations("impersonation");
  const session = useBoardImpersonation();
  const scopedHere = session?.board.id === boardId;
  const [loadedToken, setLoadedToken] = useState<string | null>(null);
  const [view, setView] = useState<BoardFrameView | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const ready = scopedHere && loadedToken === session?.sessionToken && view !== null && !failed;

  useEffect(() => {
    if (!scopedHere || !session) return;
    const token = session.sessionToken;
    let cancelled = false;

    const load = async () => {
      const request = scopedBoardViewRequest(boardId);
      try {
        const res = await apiFetch(request.path, request.init);
        if (cancelled) return;
        if (!res.ok) {
          const body = (await res.json().catch(() => null)) as { message?: string } | null;
          if (boardImpersonationFailure(res.status, body?.message)) return;
          setFailed(true);
          return;
        }
        const data = (await res.json()) as ApiBoardView;
        if (cancelled) return;
        setView(fromApi(data));
        setLoadedToken(token);
        setFailed(false);
      } catch {
        if (!cancelled) setFailed(true);
      }
    };

    void load();
    const poll = window.setInterval(() => void load(), SCOPED_BOARD_VIEW_POLL_MS);
    const unsubscribe = subscribeBoardViewRefresh(() => void load());
    return () => {
      cancelled = true;
      window.clearInterval(poll);
      unsubscribe();
    };
  }, [scopedHere, boardId, session, retry]);

  if (scopedHere && failed) {
    return (
      <div className="flex flex-col items-start gap-3 p-6" data-testid="board-impersonation-error">
        <p className="text-sm text-muted-foreground">{t("boardViewError")}</p>
        <Button type="button" variant="secondary" data-testid="board-impersonation-retry" onClick={() => setRetry((n) => n + 1)}>
          {t("boardViewRetry")}
        </Button>
      </div>
    );
  }

  if (scopedHere && !ready) {
    return (
      <div className="flex items-center gap-2 p-6 text-sm text-muted-foreground" data-testid="board-impersonation-loading">
        <Loader2 className="animate-spin" size={16} aria-hidden />
        {t("boardLoading")}
      </div>
    );
  }

  const shown = ready && view ? view : initial;
  return (
    <BoardAgentsProvider boardId={boardId}>
      <BoardHeader
        boardId={boardId}
        title={shown.title}
        isOwner={shown.isOwner}
        canManage={shown.canManage}
        canEdit={shown.canEdit}
        initialLinks={shown.links}
        memberCanAssign={shown.memberCanAssign}
        boardKey={shown.boardKey}
        keyLocked={shown.keyLocked}
      />
      <BoardContentForPeople
        lists={shown.lists}
        boardId={boardId}
        boardKey={shown.boardKey}
        canManage={shown.canManage}
        canEdit={shown.canEdit}
        boardUsers={shown.people}
        memberCanAssign={shown.canEdit && shown.memberCanAssign}
      />
    </BoardAgentsProvider>
  );
}
