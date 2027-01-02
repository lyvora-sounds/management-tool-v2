"use client";

import { useRef, useState } from "react";
import {
  Activity,
  MoreHorizontal,
  Trash2,
  Pencil,
  Users,
  ShieldCheck,
  Sparkles,
  ChevronDown,
  GitBranch,
  Layers,
  Archive,
  Webhook,
  Link2,
  CalendarRange,
  Bot,
  Upload,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useBoardsStore } from "@/store/useBoardsStore";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { BoardHeaderProps } from "./BoardHeader.types";
import { BoardMembers } from "../BoardMembers/BoardMembers";
import { BoardActivity } from "../BoardActivity/BoardActivity";
import { BoardLinks } from "../BoardLinks/BoardLinks";
import { BoardPermissions } from "../BoardPermissions/BoardPermissions";
import { BoardEpicsModal } from "../BoardEpicsModal/BoardEpicsModal";
import { ArchiveTasksModal } from "../ArchiveTasksModal/ArchiveTasksModal";
import { ImportTicketsModal } from "../ImportTicketsModal/ImportTicketsModal";
import { BoardIntegrationsModal } from "../BoardIntegrationsModal/BoardIntegrationsModal";
import { BoardQuartersModal } from "../BoardQuartersModal/BoardQuartersModal";
import { BoardClaudeInstructionsModal } from "../BoardClaudeInstructionsModal/BoardClaudeInstructionsModal";
import { ClaudeLogo } from "@/components/Shared/ClaudeLogo";
import { useClaudeAvailability } from "@/hooks/useClaudeAvailability";
import { SUGGEST_DEPENDENCIES_EVENT } from "@/lib/kikiEvents";
import { AiBrainDumpModal } from "../AiBrainDumpModal/AiBrainDumpModal";
import { ConfirmModal } from "@/components/Shared/ModalDeleteConfirmation/ModalDeleteConfirmation";
import { apiFetch } from "@/lib/apiClient";
import { useBoardStore } from "../../store/useBoardStore";

export function BoardHeader({ boardId, title, isOwner, canManage, canEdit, initialLinks, memberCanAssign, boardKey, keyLocked }: BoardHeaderProps) {
  const t = useTranslations("board");
  const tCommon = useTranslations("common");
  const tLinks = useTranslations("links");
  const router = useRouter();
  const renameBoard = useBoardsStore((s) => s.renameBoard);
  const removeBoard = useBoardsStore((s) => s.removeBoard);
  const notifyQuartersChanged = useBoardStore((s) => s.notifyQuartersChanged);

  const [isEditing, setIsEditing] = useState(false);
  const [value, setValue] = useState(title);
  const [savedTitle, setSavedTitle] = useState(title);
  const [keyValue, setKeyValue] = useState(boardKey);
  const [savedKey, setSavedKey] = useState(boardKey);
  const [loading, setLoading] = useState(false);

  const [membersOpen, setMembersOpen] = useState(false);
  const [activityOpen, setActivityOpen] = useState(false);
  const [permissionsOpen, setPermissionsOpen] = useState(false);
  const [epicsOpen, setEpicsOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [integrationsOpen, setIntegrationsOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [quartersOpen, setQuartersOpen] = useState(false);
  const [brainDumpOpen, setBrainDumpOpen] = useState(false);
  const [instructionsOpen, setInstructionsOpen] = useState(false);
  const tClaude = useTranslations("claude.instructions");
  // Board admins the owner lets use Claude: the API refuses anyone else.
  const claude = useClaudeAvailability(canManage ? boardId : undefined);
  const [linksOpen, setLinksOpen] = useState(false);
  const [linksCount, setLinksCount] = useState(initialLinks.length);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);

  const startEditing = () => {
    setIsEditing(true);
    setTimeout(() => inputRef.current?.select(), 0);
  };

  const cancelEditing = () => {
    setValue(savedTitle);
    setIsEditing(false);
  };

  const save = async () => {
    const trimmed = value.trim();
    if (!trimmed || trimmed === savedTitle) {
      cancelEditing();
      return;
    }
    setLoading(true);
    const res = await apiFetch(`/api/boards/updateBoard/${boardId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: trimmed }),
    });
    if (res.ok) {
      renameBoard(boardId, trimmed);
      setSavedTitle(trimmed);
      toast.success(t("renamed"));
      router.refresh();
    } else {
      setValue(savedTitle);
      toast.error(t("renameError"));
    }
    setIsEditing(false);
    setLoading(false);
  };

  const saveKey = async () => {
    const next = keyValue.trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(next) || next === savedKey) {
      setKeyValue(savedKey);
      return;
    }
    setLoading(true);
    const res = await apiFetch(`/api/boards/updateBoard/${boardId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: savedTitle, key: next }),
    });
    const updated = await res.json().catch(() => null);
    if (res.ok && updated?.key === next) {
      setSavedKey(next);
      setKeyValue(next);
      toast.success(t("boardKeySaved"));
      router.refresh();
    } else {
      setKeyValue(savedKey);
      toast.error(updated?.error === "taken" ? t("boardKeyTaken") : t("boardKeyError"));
    }
    setLoading(false);
  };

  const handleDelete = async () => {
    setLoading(true);
    const res = await apiFetch(`/api/boards/deleteBoard/${boardId}`, { method: "DELETE" });
    if (res.ok) {
      removeBoard(boardId);
      router.push("/dashboard/boards");
    } else {
      toast.error(t("deleteError"));
      setLoading(false);
    }
  };

  return (
    <>
      <ConfirmModal
        open={confirmDelete}
        title={t("deleteTitle")}
        description={t("deleteDescription", { title: savedTitle })}
        confirmLabel={tCommon("delete")}
        loading={loading}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
      <BoardMembers
        boardId={boardId}
        open={membersOpen}
        onClose={() => setMembersOpen(false)}
      />
      <BoardActivity
        boardId={boardId}
        open={activityOpen}
        onClose={() => setActivityOpen(false)}
      />
      <BoardEpicsModal
        boardId={boardId}
        canEdit={canEdit}
        open={epicsOpen}
        onClose={() => setEpicsOpen(false)}
        onEpicsChange={() => router.refresh()}
      />
      <ArchiveTasksModal
        boardId={boardId}
        canEdit={canEdit}
        open={archiveOpen}
        onClose={() => setArchiveOpen(false)}
        onRefreshBoard={() => router.refresh()}
      />
      {canEdit && <ImportTicketsModal boardId={boardId} open={importOpen} onClose={() => setImportOpen(false)} />}
      <BoardIntegrationsModal
        boardId={boardId}
        canManage={canManage}
        open={integrationsOpen}
        onClose={() => setIntegrationsOpen(false)}
      />
      <BoardClaudeInstructionsModal
        boardId={boardId}
        open={instructionsOpen}
        onClose={() => setInstructionsOpen(false)}
      />
      <BoardQuartersModal
        boardId={boardId}
        canManage={canManage}
        open={quartersOpen}
        onClose={() => setQuartersOpen(false)}
        onSaved={() => {
          notifyQuartersChanged();
          router.refresh();
        }}
      />
      <AiBrainDumpModal
        boardId={boardId}
        open={brainDumpOpen}
        onClose={() => setBrainDumpOpen(false)}
        onSuccess={() => router.refresh()}
      />
      <BoardLinks
        boardId={boardId}
        isOwner={isOwner}
        initialLinks={initialLinks}
        open={linksOpen}
        onOpenChange={setLinksOpen}
        showTrigger={false}
        onLinksChange={setLinksCount}
      />
      {/* Los permisos del tablero los toca quien lo gestiona, no solo el
          propietario: es lo que ya aceptaba PATCH /permissions. */}
      {canManage && (
        <BoardPermissions
          boardId={boardId}
          open={permissionsOpen}
          onClose={() => setPermissionsOpen(false)}
          initialMemberCanAssign={memberCanAssign}
        />
      )}

      <div className="flex items-center justify-between gap-2 min-w-0">
      <div className="flex items-center gap-2 min-w-0">
        {isEditing ? (
          <Input
            ref={inputRef}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onBlur={save}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                save();
              }
              if (e.key === "Escape") cancelEditing();
            }}
            disabled={loading}
            className="text-xl sm:text-2xl font-bold w-auto rounded-xl"
            autoFocus
          />
        ) : (
          <h1
            className={`text-xl sm:text-2xl font-bold truncate ${isOwner ? "cursor-pointer hover:opacity-75 transition-opacity" : ""}`}
            onClick={() => {
              if (isOwner) startEditing();
            }}
          >
            {value}
          </h1>
        )}
        {isOwner && !keyLocked ? (
          <Input
            value={keyValue}
            aria-label={t("boardKey")}
            title={t("boardKeyHint")}
            maxLength={2}
            disabled={loading}
            onChange={(event) => setKeyValue(event.target.value.toUpperCase())}
            onBlur={saveKey}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                if (event.nativeEvent.isComposing || event.keyCode === 229) return;
                event.currentTarget.blur();
              }
              if (event.key === "Escape") setKeyValue(savedKey);
            }}
            className="h-7 w-12 shrink-0 px-1.5 text-center font-mono text-xs uppercase"
          />
        ) : (
          <span title={t("boardKeyHint")} className="shrink-0 rounded-md border px-1.5 py-0.5 font-mono text-xs text-muted-foreground">
            {savedKey}
          </span>
        )}
      </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {canEdit && (
            <DropdownMenu>
              <DropdownMenuTrigger
                data-tour="board-ai"
                data-testid="kiki-board-menu"
                className="workspace-ai-button inline-flex items-center justify-center gap-1.5 h-8 px-3 text-xs rounded-md font-medium bg-gradient-to-r from-primary to-primary/75 hover:from-primary/90 hover:to-primary/65 text-primary-foreground shadow-sm cursor-pointer"
              >
                <Sparkles size={13} aria-hidden />
                <span className="hidden sm:inline">{t("kikiButton")}</span>
                <span className="sr-only sm:hidden">{t("kikiButton")}</span>
                <ChevronDown size={12} aria-hidden />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-52">
                <DropdownMenuItem onClick={() => setBrainDumpOpen(true)} className="cursor-pointer">
                  <Sparkles size={14} />
                  {t("aiBrainDump")}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => window.dispatchEvent(new CustomEvent(SUGGEST_DEPENDENCIES_EVENT))} className="cursor-pointer">
                  <GitBranch size={14} />
                  {t("kikiSuggestDependencies")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger
              disabled={loading}
              data-tour="board-menu"
              className="inline-flex items-center justify-center gap-1.5 h-8 px-3 text-xs rounded-md border border-input bg-background hover:bg-accent hover:text-accent-foreground transition-colors cursor-pointer disabled:opacity-50"
            >
              <MoreHorizontal size={14} />
              <span className="hidden sm:inline">{t("boardMenu")}</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-44">
              <DropdownMenuItem onClick={() => setEpicsOpen(true)} className="cursor-pointer">
                <Layers size={14} />
                {t("epics")}
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  // Close the menu first so the links popover is not trapped under it.
                  setTimeout(() => setLinksOpen(true), 0);
                }}
                className="cursor-pointer"
              >
                <Link2 size={14} />
                <span className="flex-1">{tLinks("title")}</span>
                {linksCount > 0 && (
                  <span className="ml-2 size-5 rounded-full bg-primary text-primary-foreground text-[10px] flex items-center justify-center font-medium">
                    {linksCount}
                  </span>
                )}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setActivityOpen(true)} className="cursor-pointer">
                <Activity size={14} />
                {t("activity")}
              </DropdownMenuItem>
              <DropdownMenuItem
                data-tour="board-members"
                data-guide="board-members"
                onClick={() => setMembersOpen(true)}
                className="cursor-pointer"
              >
                <Users size={14} />
                {t("members")}
              </DropdownMenuItem>
              {canEdit && (
                <DropdownMenuItem onClick={() => setImportOpen(true)} className="cursor-pointer">
                  <Upload size={14} />
                  {t("importTickets")}
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={() => setArchiveOpen(true)} className="cursor-pointer">
                <Archive size={14} />
                {t("archive")}
              </DropdownMenuItem>

              {(isOwner || canManage) && <DropdownMenuSeparator />}
              {isOwner && (
                <DropdownMenuItem onClick={startEditing} className="cursor-pointer">
                  <Pencil size={14} />
                  {t("renameBoard")}
                </DropdownMenuItem>
              )}
              {canManage && (
                <DropdownMenuItem onClick={() => setIntegrationsOpen(true)} className="cursor-pointer">
                  <Webhook size={14} />
                  {t("integrations")}
                </DropdownMenuItem>
              )}
              {canManage && (
                <DropdownMenuItem onClick={() => setQuartersOpen(true)} className="cursor-pointer">
                  <CalendarRange size={14} />
                  {t("quarters")}
                </DropdownMenuItem>
              )}
              {canManage && claude?.available && (
                <DropdownMenuItem onClick={() => setInstructionsOpen(true)} className="cursor-pointer">
                  <ClaudeLogo size={14} />
                  {tClaude("menu")}
                </DropdownMenuItem>
              )}
              {canManage && (
                <DropdownMenuItem onClick={() => setPermissionsOpen(true)} className="cursor-pointer">
                  <ShieldCheck size={14} />
                  {t("permissions")}
                </DropdownMenuItem>
              )}
              {isOwner && <DropdownMenuSeparator />}
              {isOwner && (
                <DropdownMenuItem
                  variant="destructive"
                  onClick={() => setConfirmDelete(true)}
                  disabled={loading}
                >
                  <Trash2 size={14} />
                  {t("deleteBoard")}
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </>
  );
}
