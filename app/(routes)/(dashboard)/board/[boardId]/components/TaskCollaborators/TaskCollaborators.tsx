"use client";

import { useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Props } from "./TaskCollaborators.types";
import type { BoardUser, TaskCollaborator } from "../TaskCard/TaskCard.types";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { PeopleValue, PROPERTY_VALUE } from "../TaskModal/PropertyRow";
import { apiFetch } from "@/lib/apiClient";

export function TaskCollaborators({
  taskId,
  boardUsers,
  collaborators,
  canManage,
  memberCanAssign,
  onCollaboratorsChange,
}: Props) {
  const t = useTranslations("task");
  const [open, setOpen] = useState(false);
  const activeIds = new Set(collaborators.map((c) => c.user.id));

  const toggle = async (user: BoardUser) => {
    const nextIds = new Set(activeIds);
    if (nextIds.has(user.id)) {
      nextIds.delete(user.id);
    } else {
      nextIds.add(user.id);
    }

    const nextCollaborators: TaskCollaborator[] = boardUsers
      .filter((u) => nextIds.has(u.id))
      .map((u) => ({ user: u }));

    onCollaboratorsChange(nextCollaborators);

    await apiFetch(`/api/tasks/${taskId}/collaborators`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ collaboratorId: user.id }),
    });
  };

  const assigned = boardUsers.filter((u) => activeIds.has(u.id));

  if (!canManage && !memberCanAssign) {
    if (assigned.length === 0) return null;
    return <div className="flex h-8 items-center px-2 text-sm"><PeopleValue people={assigned} empty={t("noValue")} /></div>;
  }

  return (
    <div className="flex min-w-0 items-center">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button variant="ghost" size="sm" aria-label={`${t("collaborators")}: ${assigned.map((u) => u.name ?? u.email).join(", ") || t("noValue")}`} className={PROPERTY_VALUE}>
              <PeopleValue people={assigned} empty={t("noValue")} />
            </Button>
          }
        />
        <PopoverContent className="w-60 flex flex-col gap-1 p-2" align="start">
          <div className="px-1 pb-1.5 border-b mb-1">
            <p className="text-xs font-semibold text-muted-foreground">
              {t("collaboratorsCount", { count: assigned.length })}
            </p>
          </div>

          {boardUsers.length === 0 && (
            <p className="text-xs text-muted-foreground px-1 py-2">
              {t("noMembers")}
            </p>
          )}

          <div className="flex flex-col gap-0.5 max-h-56 overflow-y-auto">
            {boardUsers.map((user) => {
              const isChecked = activeIds.has(user.id);
              return (
                <button
                  key={user.id}
                  onClick={() => toggle(user)}
                  className={cn(
                    "flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-muted transition-colors w-full text-left cursor-pointer",
                    isChecked && "bg-blue-50/60 dark:bg-blue-950/30"
                  )}
                >
                  <Checkbox
                    checked={isChecked}
                    readOnly
                    className="pointer-events-none shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-xs truncate">{user.name ?? user.email}</p>
                    {user.name && (
                      <p className="text-xs text-muted-foreground truncate">
                        {user.email}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
