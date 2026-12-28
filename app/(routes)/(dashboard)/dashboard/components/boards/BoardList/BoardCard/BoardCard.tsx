"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MoreHorizontal, ExternalLink, Lock, Pencil, Star, Trash2, Users } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import { useBoardsStore } from "@/store/useBoardsStore";
import { formatRelativeTime } from "@/lib/i18nFormat";
import { BoardCardProps } from "./BoardCard.types";
import { ConfirmModal } from "@/components/Shared/ModalDeleteConfirmation/ModalDeleteConfirmation";
import { apiFetch } from "@/lib/apiClient";

export function BoardCard({ board, favorite, isPrivate, onToggleFavorite, onDeleted }: BoardCardProps) {
  const { id, title, color, updatedAt, isOwner, totalTasks, completedTasks, totalLists } = board;
  const t = useTranslations();
  const tBoards = useTranslations("boards");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();
  const renameBoard = useBoardsStore((s) => s.renameBoard);
  const removeBoard = useBoardsStore((s) => s.removeBoard);

  const [isRenaming, setIsRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState(title);
  const [currentTitle, setCurrentTitle] = useState(title);
  const [loading, setLoading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const pct = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);
  const initial = currentTitle.charAt(0).toUpperCase();
  const hasColor = !!color;
  const textColor = hasColor ? "text-white" : "text-foreground";
  const mutedTextColor = hasColor ? "text-white/70" : "text-muted-foreground";

  const saveRename = async () => {
    const trimmed = renameValue.trim();
    if (!trimmed || trimmed === currentTitle) {
      setRenameValue(currentTitle);
      setIsRenaming(false);
      return;
    }
    setLoading(true);
    const res = await apiFetch(`/api/boards/updateBoard/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: trimmed }),
    });
    if (res.ok) {
      renameBoard(id, trimmed);
      setCurrentTitle(trimmed);
      toast.success(tBoards("renamed"));
    } else {
      setRenameValue(currentTitle);
      toast.error(tBoards("renameError"));
    }
    setIsRenaming(false);
    setLoading(false);
  };

  const handleDelete = async () => {
    setLoading(true);
    const res = await apiFetch(`/api/boards/deleteBoard/${id}`, { method: "DELETE" });
    if (res.ok) {
      removeBoard(id);
      onDeleted?.(id);
      router.refresh();
      toast.success(tBoards("deleted"));
    } else {
      toast.error(tBoards("deleteError"));
      setLoading(false);
    }
  };

  return (
    <div
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-foreground/10 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-violet-400/40 hover:shadow-lg"
      style={hasColor ? { backgroundColor: color! } : undefined}
    >
      {/* Header */}
      <div className={`flex items-start justify-between p-5 pb-4 ${!hasColor ? "bg-card" : ""}`}>
        <div
          className={`size-10 rounded-xl flex items-center justify-center text-lg font-bold shrink-0 ${
            hasColor ? "bg-white/20 text-white" : "border border-violet-400/25 bg-violet-500/10 text-violet-700 dark:text-violet-300"
          }`}
        >
          {initial}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isPrivate && (
            <span role="img" aria-label={tBoards("private")} title={tBoards("private")} className={`inline-flex ${mutedTextColor}`}>
              <Lock size={14} aria-hidden />
            </span>
          )}
          {onToggleFavorite && (
            <button
              type="button"
              onClick={() => onToggleFavorite(id, !favorite)}
              aria-pressed={favorite}
              aria-label={favorite ? tBoards("unfavorite", { title: currentTitle }) : tBoards("favorite", { title: currentTitle })}
              title={favorite ? tBoards("unfavoriteShort") : tBoards("favoriteShort")}
              className={`inline-flex size-7 cursor-pointer items-center justify-center rounded-md transition-colors pointer-coarse:size-11 ${
                hasColor ? "text-white/80 hover:bg-white/10 hover:text-white" : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <Star size={15} aria-hidden className={favorite ? (hasColor ? "fill-white" : "fill-amber-400 text-amber-500") : undefined} />
            </button>
          )}
          {!isOwner && (
            <Badge
              variant="secondary"
              className={`text-xs px-1.5 py-0 h-5 ${hasColor ? "bg-white/20 text-white border-0" : ""}`}
            >
              <Users size={9} className="mr-1" />
              {tBoards("member")}
            </Badge>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger
              onClick={(e) => e.stopPropagation()}
              className={`rounded-md p-1 transition-colors opacity-0 group-hover:opacity-100 focus:opacity-100 ${
                hasColor
                  ? "text-white/70 hover:text-white hover:bg-white/10"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}
              disabled={loading}
            >
              <MoreHorizontal size={15} />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
              <DropdownMenuItem onClick={() => router.push(`/board/${id}`)}>
                <ExternalLink size={14} />
                {tBoards("open")}
              </DropdownMenuItem>
              {isOwner && (
                <>
                  <DropdownMenuItem onClick={() => { setRenameValue(currentTitle); setIsRenaming(true); }}>
                    <Pencil size={14} />
                    {tBoards("rename")}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onClick={() => setConfirmDelete(true)} disabled={loading}>
                    <Trash2 size={14} />
                    {tBoards("delete")}
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Title + meta — clickable area */}
      <Link href={`/board/${id}`} className="group flex-1 flex flex-col">
        <div className={`flex flex-col gap-1 px-5 pb-4 ${!hasColor ? "bg-card" : ""}`}>
          {isRenaming ? (
            <Input
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              onBlur={saveRename}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                  saveRename();
                }
                if (e.key === "Escape") { setRenameValue(currentTitle); setIsRenaming(false); }
              }}
              onClick={(e) => e.preventDefault()}
              autoFocus
              disabled={loading}
              className="h-7 text-sm font-semibold px-1 py-0"
            />
          ) : (
            <h3 className={`text-lg font-bold leading-tight tracking-tight line-clamp-2 ${textColor}`}>
              {currentTitle}
            </h3>
          )}
          <p className={`text-xs ${mutedTextColor}`}>
            {tBoards("listTaskMeta", { lists: totalLists, tasks: totalTasks })}
          </p>
        </div>

        {/* Progress bar */}
        <div className={`mt-auto flex flex-col gap-2 px-5 pb-5 ${!hasColor ? "bg-card" : ""}`}>
          <div className={`w-full h-1.5 rounded-full overflow-hidden ${hasColor ? "bg-white/25" : "bg-violet-500/10"}`}>
            <div
              className={`h-full rounded-full transition-all ${hasColor ? "bg-white" : "bg-gradient-to-r from-violet-500 to-fuchsia-500"}`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className={`flex items-center justify-between text-xs ${mutedTextColor}`}>
            <span>{tBoards("completedShort", { done: completedTasks, total: totalTasks })}</span>
            <span>{formatRelativeTime(updatedAt, t, locale)}</span>
          </div>
        </div>
      </Link>
      <ConfirmModal
        open={confirmDelete}
        title={tBoards("deleteTitle")}
        description={tBoards("deleteDescription", { title: currentTitle })}
        confirmLabel={tCommon("delete")}
        loading={loading}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}
