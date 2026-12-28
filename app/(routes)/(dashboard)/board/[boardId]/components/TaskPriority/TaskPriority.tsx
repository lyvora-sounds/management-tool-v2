"use client";

import { useState } from "react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { useBoardAccess } from "../BoardAccess";
import {
  PRIORITIES,
  getPriority,
  TaskPriorityProps,
  type Priority,
} from "./TaskPriority.constants";
import { PROPERTY_VALUE } from "../TaskModal/PropertyRow";
import { apiFetch } from "@/lib/apiClient";
import { PriorityBadge } from "@/components/Shared/PriorityBadge/PriorityBadge";

export function TaskPriority({ taskId, priority, onSaved }: TaskPriorityProps) {
  const tPriority = useTranslations("priority");
  const tTask = useTranslations("task");
  const [open, setOpen] = useState(false);
  const { canEdit } = useBoardAccess();
  const current = getPriority(priority);

  const select = async (value: Priority | null) => {
    if (!canEdit) return;
    setOpen(false);
    const prev = priority;
    onSaved(value);
    const res = await apiFetch(`/api/tasks/updateTask/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ priority: value }),
    });
    if (res.ok) {
      toast.success(
        value
          ? tPriority("set", { label: tPriority(value) })
          : tPriority("removed"),
      );
    } else {
      onSaved(prev as Priority | null);
      toast.error(tTask("priorityError"));
    }
  };

  if (!canEdit) {
    return (
      <div className="flex h-8 items-center px-2 text-sm">{current ? <PriorityBadge priority={current.value} label={tPriority(current.value)} className="text-sm font-normal" /> : <span className="text-muted-foreground">{tPriority("none")}</span>}</div>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button variant="ghost" size="sm" aria-label={`${tPriority("label")}: ${current ? tPriority(current.value) : tPriority("none")}`} className={PROPERTY_VALUE}>
            {current ? <PriorityBadge priority={current.value} label={tPriority(current.value)} className="text-sm font-normal" /> : <span className="text-muted-foreground">{tPriority("none")}</span>}
          </Button>
        }
      />
      <PopoverContent className="w-44 p-1 flex flex-col gap-0.5">
        {PRIORITIES.map((p) => (
          <button
            key={p.value}
            onClick={() => select(p.value)}
            className={cn(
              "flex items-center gap-2 px-2 py-1.5 rounded-md text-sm transition-colors hover:bg-muted w-full text-left",
              priority === p.value && "font-medium",
            )}
          >
            <PriorityBadge priority={p.value} label={tPriority(p.value)} className="text-sm font-normal" />
          </button>
        ))}
        {priority && (
          <>
            <div className="h-px bg-border my-0.5" />
            <button
              onClick={() => select(null)}
              className="flex items-center gap-2 px-2 py-1.5 rounded-md text-sm text-muted-foreground hover:bg-muted w-full text-left transition-colors"
            >
              {tPriority("remove")}
            </button>
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}
