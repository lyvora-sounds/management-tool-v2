"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Loader2, Shield } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/apiClient";
import { saveBoardImpersonation } from "@/lib/boardImpersonation";
import { Button } from "@/components/ui/button";
import { ChoiceSelect } from "@/components/ui/choice-select";
import { Label } from "@/components/ui/label";
import { ImpersonationAuditLog } from "./ImpersonationAuditLog";
import { BOARD_AUDIT_ACTIONS } from "@/lib/boardImpersonation";

type Member = {
  id: string;
  email: string;
  name: string | null;
  role: "owner" | "admin" | "member" | "viewer" | string;
};

type BoardScope = {
  boardId: string;
  title: string;
  organizationId: string;
  organizationName: string;
  role: "owner" | "admin" | string;
  membersTruncated: boolean;
  members: Member[];
};

type Directory = {
  isBoardAdmin: boolean;
  boardsTruncated: boolean;
  boards: BoardScope[];
};

const ROLE_KEY = {
  owner: "roleOwner",
  admin: "roleAdmin",
  member: "roleMember",
  viewer: "roleViewer",
} as const;

export function BoardImpersonationSettings() {
  const t = useTranslations("impersonation");
  const router = useRouter();
  const [directory, setDirectory] = useState<Directory | null>(null);
  const [boardId, setBoardId] = useState("");
  const [memberId, setMemberId] = useState("");
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await apiFetch("/api/board-impersonation/boards");
        if (!res.ok) {
          if (!cancelled) setDirectory({ isBoardAdmin: false, boardsTruncated: false, boards: [] });
          return;
        }
        const data = (await res.json()) as Directory;
        if (cancelled) return;
        setDirectory({
          isBoardAdmin: Boolean(data.isBoardAdmin),
          boardsTruncated: Boolean(data.boardsTruncated),
          boards: Array.isArray(data.boards) ? data.boards : [],
        });
      } catch {
        if (!cancelled) setDirectory({ isBoardAdmin: false, boardsTruncated: false, boards: [] });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const board = directory?.boards.find((item) => item.boardId === boardId) ?? null;

  const roleLabel = (role: string) => {
    const key = ROLE_KEY[role as keyof typeof ROLE_KEY];
    return key ? t(key) : role;
  };

  const start = async () => {
    if (!board || !memberId || starting) return;
    const member = board.members.find((item) => item.id === memberId);
    if (!member) return;
    setStarting(true);
    try {
      const res = await apiFetch("/api/board-impersonation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId: member.id, boardId: board.boardId }),
      });
      const body = (await res.json().catch(() => null)) as {
        message?: string;
        sessionToken?: string;
        expiresAt?: string;
        board?: { id: string; title: string; organizationId: string };
        target?: { id: string; email: string; name: string | null };
      } | null;
      if (!res.ok || !body?.sessionToken || !body.board || !body.target || !body.expiresAt) {
        toast.error(body?.message || t("boardStartFailed"));
        return;
      }
      saveBoardImpersonation({
        sessionToken: body.sessionToken,
        expiresAt: body.expiresAt,
        board: body.board,
        target: body.target,
      });
      toast.success(t("boardStarted", { title: body.board.title, user: body.target.name || body.target.email }));
      router.push(`/board/${body.board.id}`);
      router.refresh();
    } catch {
      toast.error(t("boardStartFailed"));
    } finally {
      setStarting(false);
    }
  };

  if (!directory) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="animate-spin" size={16} aria-hidden />
        {t("loading")}
      </div>
    );
  }

  return (
    <section className="space-y-6" data-testid="board-impersonation">
      <div className="space-y-1">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Shield size={18} aria-hidden />
          {t("boardTitle")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("boardDescription")}</p>
      </div>

      {directory.boards.length === 0 ? (
        <p className="text-sm text-muted-foreground" data-testid="board-impersonation-empty">
          {t("noBoards")}
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="board-impersonation-board">{t("boardLabel")}</Label>
            <ChoiceSelect
              id="board-impersonation-board"
              aria-label={t("boardLabel")}
              value={boardId}
              onChange={(event) => {
                setBoardId(event.target.value);
                setMemberId("");
              }}
            >
              <option value="">{t("pickBoard")}</option>
              {directory.boards.map((item) => (
                <option key={item.boardId} value={item.boardId}>
                  {item.title} · {item.organizationName}
                </option>
              ))}
            </ChoiceSelect>
            {directory.boardsTruncated ? (
              <p className="text-xs text-muted-foreground">{t("boardsTruncated")}</p>
            ) : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="board-impersonation-member">{t("memberLabel")}</Label>
            <ChoiceSelect
              id="board-impersonation-member"
              aria-label={t("memberLabel")}
              value={memberId}
              disabled={!board}
              onChange={(event) => setMemberId(event.target.value)}
            >
              <option value="">{t("pickMember")}</option>
              {board?.members.map((member) => (
                <option key={member.id} value={member.id}>
                  {(member.name || member.email) + ` (${roleLabel(member.role)})`}
                </option>
              ))}
            </ChoiceSelect>
            {board?.membersTruncated ? (
              <p className="text-xs text-muted-foreground">{t("membersTruncated")}</p>
            ) : null}
            {board && board.members.length === 0 ? (
              <p className="text-xs text-muted-foreground">{t("noMembers")}</p>
            ) : null}
          </div>
          <div className="sm:col-span-2">
            <Button
              type="button"
              data-testid="board-impersonation-start"
              disabled={!board || !memberId || starting}
              onClick={() => void start()}
            >
              {starting ? t("boardStarting") : t("boardImpersonate")}
            </Button>
          </div>
        </div>
      )}

      {board ? (
        <ImpersonationAuditLog
          path={`/api/boards/${board.boardId}/impersonation/audit`}
          actions={BOARD_AUDIT_ACTIONS}
          testId="board-impersonation-audit"
          reloadKey={board.boardId}
        />
      ) : (
        <p className="text-sm text-muted-foreground">{t("auditPickBoard")}</p>
      )}
    </section>
  );
}
