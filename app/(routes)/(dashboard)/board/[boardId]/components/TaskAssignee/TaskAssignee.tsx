"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Props } from "./TaskAssignee.types";
import type { BoardUser } from "../TaskCard/TaskCard.types";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { PeopleValue, PROPERTY_VALUE } from "../TaskModal/PropertyRow";
import { apiFetch } from "@/lib/apiClient";
import { toast } from "sonner";
import { announceClaudeRun, isClaudeBot } from "@/lib/claudeAgent";
import { ClaudeLogo } from "@/components/Shared/ClaudeLogo";
import { useClaudeAvailability } from "@/hooks/useClaudeAvailability";
import {
  isInProgressList,
  readApiError,
  resolveTaskErrorMessage,
} from "@/lib/statusTheme";

function getInitials(name: string | null, email: string) {
  if (name)
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
  return email[0].toUpperCase();
}

export function TaskAssignee({
  taskId,
  boardId,
  listTitle,
  boardUsers,
  assignee,
  canManage,
  memberCanAssign,
  onAssigneeChange,
}: Props) {
  const t = useTranslations("task");
  const tCommon = useTranslations("common");
  const [open, setOpen] = useState(false);
  const tClaude = useTranslations("claude");
  const claude = useClaudeAvailability(boardId)?.claudeUser ?? null;
  // Claude is not a member of the board: it is offered on its own, only when this person could really start it.
  const claudeOption: BoardUser | null = claude ? { id: claude.id, name: claude.name ?? "Claude", email: "claude@agent.kikiboard.local" } : null;

  const selectUser = async (user: BoardUser | null) => {
    // If clicked the already assigned user, unassign
    const nextUser = assignee?.id === user?.id ? null : user;
    if (!nextUser && isInProgressList(listTitle)) {
      setOpen(false);
      toast.error(t("assigneeRequiredToClear"));
      return;
    }

    const previous = assignee ?? null;
    onAssigneeChange(nextUser);
    setOpen(false);

    try {
      const response = await apiFetch(`/api/tasks/${taskId}/assignee`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assigneeId: nextUser ? nextUser.id : null }),
      });
      if (!response.ok) {
        onAssigneeChange(previous);
        const errBody = await readApiError(response);
        toast.error(
          resolveTaskErrorMessage(errBody, {
            assigneeRequired: !nextUser
              ? t("assigneeRequiredToClear")
              : t("assigneeRequiredForInProgress"),
            fallback: isClaudeBot(nextUser)
              ? tClaude("assignError")
              : t("assigneeUpdateError"),
          }),
        );
        return;
      }
      if (isClaudeBot(nextUser)) {
        announceClaudeRun();
      }
    } catch {
      onAssigneeChange(previous);
      toast.error(
        isClaudeBot(nextUser)
          ? tClaude("assignError")
          : t("assigneeUpdateError"),
      );
    }
  };

  if (!canManage && !memberCanAssign) {
    if (!assignee) return null;
    return <div className="flex h-8 items-center px-2 text-sm"><PeopleValue people={assignee ? [assignee] : []} empty={t("noValue")} /></div>;
  }

  return (
    <div className="flex min-w-0 items-center">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button variant="ghost" size="sm" aria-label={`${t("assignee")}: ${assignee ? (assignee.name ?? assignee.email) : t("noValue")}`} className={PROPERTY_VALUE}>
              <PeopleValue people={assignee ? [assignee] : []} empty={t("noValue")} />
            </Button>
          }
        />
        <PopoverContent className="w-60 flex flex-col gap-1 p-2" align="start">
          <div className="flex items-center justify-between px-1 pb-1.5 border-b mb-1">
            <p className="text-xs font-semibold text-muted-foreground">
              {t("assignedOwner")}
            </p>
            {assignee && (
              <button
                onClick={() => selectUser(null)}
                className="text-xs text-muted-foreground hover:text-destructive flex items-center gap-0.5 cursor-pointer"
              >
                <X size={12} />
                {tCommon("remove")}
              </button>
            )}
          </div>

          {boardUsers.length === 0 && !claudeOption && (
            <p className="text-xs text-muted-foreground px-1 py-2">
              {t("noMembers")}
            </p>
          )}

          <div className="flex flex-col gap-0.5 max-h-56 overflow-y-auto">
            {[...(claudeOption ? [claudeOption] : []), ...boardUsers].map((user) => {
              const isSelected = assignee?.id === user.id;
              return (
                <button
                  key={user.id}
                  onClick={() => selectUser(user)}
                  className={cn(
                    "flex items-center justify-between rounded-md px-2 py-1.5 hover:bg-muted transition-colors w-full text-left cursor-pointer",
                    isSelected && "bg-primary/10 text-primary font-medium"
                  )}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div className={cn("w-6 h-6 rounded-full text-xs font-semibold flex items-center justify-center shrink-0", isClaudeBot(user) ? "bg-[#D97757] text-white" : "bg-primary/20 text-primary")}>
                      {isClaudeBot(user) ? <ClaudeLogo size={13} /> : getInitials(user.name, user.email)}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs truncate">{user.name ?? user.email}</p>
                      {isClaudeBot(user) ? (
                        <p className="text-xs text-muted-foreground truncate">{tClaude("assigneeHint")}</p>
                      ) : user.name && (
                        <p className="text-xs text-muted-foreground truncate">
                          {user.email}
                        </p>
                      )}
                    </div>
                  </div>

                  {isSelected && <Check size={14} className="shrink-0 text-primary" />}
                </button>
              );
            })}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
