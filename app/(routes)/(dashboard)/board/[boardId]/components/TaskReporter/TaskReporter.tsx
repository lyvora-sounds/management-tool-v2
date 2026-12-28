"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Props } from "./TaskReporter.types";
import type { BoardUser } from "../TaskCard/TaskCard.types";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { PeopleValue, PROPERTY_VALUE } from "../TaskModal/PropertyRow";
import { apiFetch } from "@/lib/apiClient";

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

export function TaskReporter({
  taskId,
  boardUsers,
  reporter,
  canManage,
  memberCanAssign,
  onReporterChange,
}: Props) {
  const t = useTranslations("task");
  const tCommon = useTranslations("common");
  const [open, setOpen] = useState(false);

  const selectUser = async (user: BoardUser | null) => {
    const nextUser = reporter?.id === user?.id ? null : user;
    onReporterChange(nextUser);
    setOpen(false);

    await apiFetch(`/api/tasks/${taskId}/reporter`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reporterId: nextUser ? nextUser.id : null }),
    });
  };

  if (!canManage && !memberCanAssign) {
    if (!reporter) return null;
    return <div className="flex h-8 items-center px-2 text-sm"><PeopleValue people={reporter ? [reporter] : []} empty={t("noValue")} /></div>;
  }

  return (
    <div className="flex min-w-0 items-center">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button variant="ghost" size="sm" aria-label={`${t("reporterLabel")}: ${reporter ? (reporter.name ?? reporter.email) : t("noValue")}`} className={PROPERTY_VALUE}>
              <PeopleValue people={reporter ? [reporter] : []} empty={t("noValue")} />
            </Button>
          }
        />
        <PopoverContent className="w-60 flex flex-col gap-1 p-2" align="start">
          <div className="flex items-center justify-between gap-2 px-1 pb-1.5 border-b mb-1">
            <p className="text-xs font-semibold text-muted-foreground">
              {t("reporterTitle")}
            </p>
            {reporter && (
              <button
                onClick={() => selectUser(null)}
                className="text-xs text-muted-foreground hover:text-destructive flex items-center gap-0.5 cursor-pointer shrink-0"
              >
                <X size={12} />
                {tCommon("remove")}
              </button>
            )}
          </div>

          {boardUsers.length === 0 && (
            <p className="text-xs text-muted-foreground px-1 py-2">
              {t("noMembers")}
            </p>
          )}

          <div className="flex flex-col gap-0.5 max-h-56 overflow-y-auto">
            {boardUsers.map((user) => {
              const isSelected = reporter?.id === user.id;
              return (
                <button
                  key={user.id}
                  onClick={() => selectUser(user)}
                  className={cn(
                    "flex items-center justify-between rounded-md px-2 py-1.5 hover:bg-muted transition-colors w-full text-left cursor-pointer",
                    isSelected &&
                      "bg-sky-50 text-sky-700 dark:bg-sky-950/30 dark:text-sky-300 font-medium",
                  )}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-6 h-6 rounded-full bg-sky-600/20 text-sky-600 text-xs font-semibold flex items-center justify-center shrink-0">
                      {getInitials(user.name, user.email)}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs truncate">
                        {user.name ?? user.email}
                      </p>
                      {user.name && (
                        <p className="text-xs text-muted-foreground truncate">
                          {user.email}
                        </p>
                      )}
                    </div>
                  </div>

                  {isSelected && (
                    <Check size={14} className="shrink-0 text-sky-600" />
                  )}
                </button>
              );
            })}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
