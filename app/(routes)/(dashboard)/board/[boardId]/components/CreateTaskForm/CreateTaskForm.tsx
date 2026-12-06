"use client";

import { useState, useRef } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { apiFetch } from "@/lib/apiClient";
import type { ApiCreatedTask } from "@/lib/api/types";
import { taskFromApi } from "@/lib/api/tasks";
import { useBoardStore } from "../../store/useBoardStore";
import { CreateTaskFormProps } from "./CreateTaskForm.types";
import { ChoiceSelect } from "@/components/ui/choice-select";
import {
  formatQuarterOptionLabel,
  toQuarterRanges,
} from "@/lib/boardQuarters";
import { hasMandatoryTimeline, resolveEoqDeadline } from "@/lib/calendar/eoq";
import type { CalendarCreateTaskBody, DeadlineKind } from "@/lib/calendar/stubs";

function viewerTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export function CreateTaskForm({ listId, boardQuarters = [] }: CreateTaskFormProps) {
  const t = useTranslations("task");
  const tCommon = useTranslations("common");
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [deadlineKind, setDeadlineKind] = useState<DeadlineKind>("date");
  const [dueDate, setDueDate] = useState("");
  const [eoqQuarter, setEoqQuarter] = useState("");
  const [loading, setLoading] = useState(false);
  const addTask = useBoardStore((s) => s.addTask);
  const inputRef = useRef<HTMLInputElement>(null);
  const quarterRanges = toQuarterRanges(boardQuarters);

  const handleOpen = () => {
    setOpen(true);
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  const handleClose = () => {
    setOpen(false);
    setTitle("");
    setDeadlineKind("date");
    setDueDate("");
    setEoqQuarter("");
  };

  const handleSubmit = async () => {
    if (!title.trim()) return;

    const plannedDue =
      deadlineKind === "date" && dueDate
        ? new Date(`${dueDate}T23:59:59.999`)
        : null;
    const timelineOk = hasMandatoryTimeline({
      dueDate: plannedDue,
      quarter: eoqQuarter,
      deadlineKind,
    });
    if (!timelineOk) {
      toast.error(t("timelineRequired"));
      return;
    }

    const body: CalendarCreateTaskBody = {
      title: title.trim(),
      listId,
      deadlineKind,
    };

    if (deadlineKind === "eoq") {
      const range = quarterRanges.find((entry) => entry.key === eoqQuarter);
      if (!range) {
        toast.error(t("unknownQuarter"));
        return;
      }
      body.quarter = eoqQuarter;
      body.timeZone = viewerTimeZone();
      body.dueDate = resolveEoqDeadline(range).toISOString();
    } else {
      body.dueDate = plannedDue!.toISOString();
    }

    setLoading(true);
    try {
      const res = await apiFetch("/api/tasks/createTask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (res.ok) {
        const task = taskFromApi((await res.json()) as ApiCreatedTask);
        addTask(listId, {
          ...task,
          labels: [],
          collaborators: [],
          assignee: null,
          qa: null,
          reporter: null,
        });
        handleClose();
        return;
      }

      // Until create accepts timeline fields, create then PATCH (legacy API).
      if (res.status === 400) {
        const legacy = await apiFetch("/api/tasks/createTask", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: title.trim(), listId }),
        });
        if (!legacy.ok) {
          toast.error(t("createError"));
          return;
        }
        const created = taskFromApi((await legacy.json()) as ApiCreatedTask);
        const patch = await apiFetch(`/api/tasks/updateTask/${created.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            dueDate: body.dueDate,
            quarter: body.quarter ?? null,
            deadlineKind: body.deadlineKind,
            timeZone: body.timeZone,
          }),
        });
        if (!patch.ok) {
          toast.error(t("timelineRequired"));
        }
        const patched = {
          ...created,
          dueDate: body.dueDate ? new Date(body.dueDate) : created.dueDate,
          quarter: body.quarter ?? created.quarter,
          deadlineKind: body.deadlineKind ?? "date",
        };
        addTask(listId, {
          ...patched,
          labels: [],
          collaborators: [],
          assignee: null,
          qa: null,
          reporter: null,
        });
        handleClose();
        return;
      }

      toast.error(t("createError"));
    } catch {
      toast.error(t("createError"));
    } finally {
      setLoading(false);
    }
  };

  if (!open) {
    return (
      <button
        data-tour="create-task"
        data-guide="create-task"
        onClick={handleOpen}
        className="flex items-center gap-1.5 w-full text-muted-foreground hover:text-foreground hover:bg-background/60 rounded-lg px-2 py-1.5 text-xs transition-colors"
      >
        <Plus className="h-3.5 w-3.5" />
        {t("addTicket")}
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <Input
        ref={inputRef}
        placeholder={t("titlePlaceholder")}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") void handleSubmit();
          if (e.key === "Escape") handleClose();
        }}
        className="text-sm"
      />
      <div className="flex gap-1">
        <button
          type="button"
          onClick={() => setDeadlineKind("date")}
          className={`text-xs px-2 py-1 rounded-md ${deadlineKind === "date" ? "bg-background font-medium" : "text-muted-foreground"}`}
        >
          {t("deadlineKindDate")}
        </button>
        <button
          type="button"
          onClick={() => setDeadlineKind("eoq")}
          className={`text-xs px-2 py-1 rounded-md ${deadlineKind === "eoq" ? "bg-background font-medium" : "text-muted-foreground"}`}
        >
          {t("deadlineKindEoq")}
        </button>
      </div>
      {deadlineKind === "date" ? (
        <Input
          type="date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          aria-label={t("dueDate")}
          className="text-sm"
        />
      ) : (
        <ChoiceSelect
          aria-label={t("eoqQuarterLabel")}
          value={eoqQuarter}
          onChange={(e) => setEoqQuarter(e.target.value)}
          className="h-8 w-full px-2 text-sm"
        >
          <option value="">{t("noQuarter")}</option>
          {boardQuarters.map((q) => (
            <option key={q.key} value={q.key}>
              {q.startDate ? formatQuarterOptionLabel(q) : q.key}
            </option>
          ))}
        </ChoiceSelect>
      )}
      <div className="flex items-center gap-1">
        <Button
          size="sm"
          onClick={() => void handleSubmit()}
          disabled={!title.trim() || loading}
        >
          {loading ? tCommon("adding") : tCommon("add")}
        </Button>
        <Button size="icon" variant="ghost" onClick={handleClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
