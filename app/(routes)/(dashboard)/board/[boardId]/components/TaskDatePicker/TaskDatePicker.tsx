"use client";

import { useState } from "react";
import { CalendarDays } from "lucide-react";
import { format } from "date-fns";
import { es, enUS } from "date-fns/locale";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useBoardStore } from "../../store/useBoardStore";
import { TaskDatePickerProps } from "./TaskDatePicker.types";
import { useBoardAccess } from "../BoardAccess";
import { apiFetch } from "@/lib/apiClient";
import { ChoiceCheckbox } from "@/components/ui/choice-checkbox";
import { ChoiceSelect } from "@/components/ui/choice-select";
import {
  formatQuarterOptionLabel,
  toQuarterRanges,
} from "@/lib/boardQuarters";
import { resolveEoqDeadline } from "@/lib/calendar/eoq";
import type { CalendarTaskPatchBody, DeadlineKind } from "@/lib/calendar/stubs";

function viewerTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export function TaskDatePicker({
  taskId,
  listId,
  startDate,
  dueDate,
  quarter = null,
  deadlineKind: initialKind = "date",
  boardQuarters = [],
  hideTrigger = false,
  requireDeadline = true,
  beforeSave,
  onSaved,
}: TaskDatePickerProps) {
  const t = useTranslations("task");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const dateFnsLocale = locale === "es" ? es : enUS;
  const updateTask = useBoardStore((s) => s.updateTask);
  const { canEdit } = useBoardAccess();

  const [open, setOpen] = useState(false);
  const [deadlineKind, setDeadlineKind] = useState<DeadlineKind>(
    initialKind === "eoq" ? "eoq" : "date",
  );
  const [eoqQuarter, setEoqQuarter] = useState(quarter ?? "");

  const [startEnabled, setStartEnabled] = useState(!!startDate);
  const [start, setStart] = useState<Date | undefined>(startDate ?? undefined);

  const [dueEnabled, setDueEnabled] = useState(!!dueDate || initialKind === "date");
  const [due, setDue] = useState<Date | undefined>(dueDate ?? undefined);
  const [dueHour, setDueHour] = useState(
    dueDate ? String(dueDate.getHours()).padStart(2, "0") : "23",
  );
  const [dueMinute, setDueMinute] = useState(
    dueDate ? String(dueDate.getMinutes()).padStart(2, "0") : "59",
  );

  const [selecting, setSelecting] = useState<"start" | "due">(
    dueDate && !startDate ? "due" : "start",
  );

  const quarterRanges = toQuarterRanges(boardQuarters);

  const buildDueWithTime = (day: Date | undefined) => {
    if (!day) return undefined;
    const d = new Date(day);
    d.setHours(Number(dueHour), Number(dueMinute), 0, 0);
    return d;
  };

  const handleSave = async () => {
    if (!canEdit) return;

    let finalStart: Date | null = startEnabled ? start ?? null : null;
    let finalDue: Date | null = null;
    let finalQuarter: string | null = quarter;
    let finalKind: DeadlineKind = deadlineKind;

    if (deadlineKind === "eoq") {
      if (!eoqQuarter.trim()) {
        toast.error(t("timelineRequired"));
        return;
      }
      const range = quarterRanges.find((entry) => entry.key === eoqQuarter);
      if (!range) {
        toast.error(t("unknownQuarter"));
        return;
      }
      finalDue = resolveEoqDeadline(range);
      finalQuarter = eoqQuarter;
      finalKind = "eoq";
      finalStart = startEnabled ? start ?? null : null;
    } else {
      finalDue = dueEnabled ? buildDueWithTime(due) ?? null : null;
      finalKind = "date";
      if (requireDeadline && !finalDue) {
        toast.error(t("timelineRequired"));
        return;
      }
    }

    if (
      beforeSave &&
      !beforeSave(finalStart, finalDue, {
        deadlineKind: finalKind,
        quarter: finalQuarter,
      })
    ) {
      return;
    }

    const body: CalendarTaskPatchBody = {
      startDate: finalStart?.toISOString() ?? null,
      dueDate: finalDue?.toISOString() ?? null,
      deadlineKind: finalKind,
      quarter: finalQuarter,
    };
    if (finalKind === "eoq") {
      body.timeZone = viewerTimeZone();
    }

    const res = await apiFetch(`/api/tasks/updateTask/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      toast.error(t("titleUpdateError"));
      return;
    }

    updateTask(listId, taskId, {
      startDate: finalStart,
      dueDate: finalDue,
      quarter: finalQuarter,
      deadlineKind: finalKind,
    });
    onSaved?.(finalStart, finalDue, {
      deadlineKind: finalKind,
      quarter: finalQuarter,
    });
    setOpen(false);
  };

  const dateSummary = (
    <span className="flex items-center gap-1.5">
      {deadlineKind === "eoq" && eoqQuarter
        ? t("deadlineEoqSummary", { quarter: eoqQuarter })
        : (
          <>
            {startEnabled && start ? format(start, "d MMM", { locale: dateFnsLocale }) : ""}
            {startEnabled && start && dueEnabled && due ? " → " : ""}
            {dueEnabled && due
              ? format(buildDueWithTime(due)!, "d MMM yyyy HH:mm", { locale: dateFnsLocale })
              : ""}
          </>
        )}
    </span>
  );

  if (!canEdit) {
    if (!startEnabled && !dueEnabled && deadlineKind !== "eoq") return null;
    return <span className="flex items-center gap-1.5 text-sm text-muted-foreground px-1">{dateSummary}</span>;
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      {hideTrigger ? (
        <PopoverTrigger render={
          <button className="flex items-center gap-1.5 text-md text-muted-foreground hover:text-foreground transition-colors px-1 py-0.5 rounded-md hover:bg-muted">
            <CalendarDays size={15} />
            {dateSummary}
          </button>
        } />
      ) : (
        <PopoverTrigger render={
          <Button variant="outline">
            <CalendarDays size={15} />
            <span>{t("dates")}</span>
          </Button>
        } />
      )}

      <PopoverContent className="flex flex-col gap-4 rounded-xl border bg-popover p-4 shadow-md w-fit max-w-[min(100vw,22rem)]">
        <div className="flex gap-2 text-sm">
          <button
            type="button"
            onClick={() => setDeadlineKind("date")}
            className={`px-3 py-1.5 rounded-md transition-colors ${deadlineKind === "date" ? "bg-muted font-medium" : "text-muted-foreground hover:bg-muted"}`}
          >
            {t("deadlineKindDate")}
          </button>
          <button
            type="button"
            onClick={() => setDeadlineKind("eoq")}
            className={`px-3 py-1.5 rounded-md transition-colors ${deadlineKind === "eoq" ? "bg-muted font-medium" : "text-muted-foreground hover:bg-muted"}`}
          >
            {t("deadlineKindEoq")}
          </button>
        </div>

        {deadlineKind === "eoq" ? (
          <div className="flex flex-col gap-2">
            <label className="text-sm text-muted-foreground">{t("eoqQuarterLabel")}</label>
            <ChoiceSelect
              aria-label={t("eoqQuarterLabel")}
              value={eoqQuarter}
              onChange={(e) => setEoqQuarter(e.target.value)}
              className="h-8 w-full px-2"
            >
              <option value="">{t("noQuarter")}</option>
              {boardQuarters.map((q) => (
                <option key={q.key} value={q.key}>
                  {q.startDate ? formatQuarterOptionLabel(q, locale) : q.key}
                </option>
              ))}
            </ChoiceSelect>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <ChoiceCheckbox
                checked={startEnabled}
                onChange={(e) => setStartEnabled(e.target.checked)}
              />
              {t("includeStartDate")}
            </label>
            {startEnabled && (
              <Calendar
                mode="single"
                selected={start}
                onDayClick={(day) => setStart(day)}
                locale={dateFnsLocale}
                initialFocus
              />
            )}
          </div>
        ) : (
          <>
            <div className="flex gap-2 text-sm">
              <button
                type="button"
                onClick={() => setSelecting("start")}
                className={`px-3 py-1.5 rounded-md transition-colors ${selecting === "start" ? "bg-muted font-medium" : "text-muted-foreground hover:bg-muted"}`}
              >
                {t("startDate")}
              </button>
              <button
                type="button"
                onClick={() => setSelecting("due")}
                className={`px-3 py-1.5 rounded-md transition-colors ${selecting === "due" ? "bg-muted font-medium" : "text-muted-foreground hover:bg-muted"}`}
              >
                {t("dueDate")}
              </button>
            </div>

            <Calendar
              mode="single"
              selected={selecting === "start" ? start : due}
              onDayClick={(day) => {
                if (selecting === "start") setStart(day);
                else setDue(day);
              }}
              locale={dateFnsLocale}
              initialFocus
            />

            {selecting === "start" && (
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <ChoiceCheckbox
                  checked={startEnabled}
                  onChange={(e) => setStartEnabled(e.target.checked)}
                />
                {t("includeStartDate")}
                {startEnabled && start && (
                  <span className="text-muted-foreground ml-1">
                    ({format(start, "d MMM yyyy", { locale: dateFnsLocale })})
                  </span>
                )}
              </label>
            )}

            {selecting === "due" && (
              <div className="flex flex-col gap-2">
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <ChoiceCheckbox
                    checked={dueEnabled}
                    onChange={(e) => {
                      if (!e.target.checked && requireDeadline) {
                        toast.error(t("timelineRequired"));
                        return;
                      }
                      setDueEnabled(e.target.checked);
                    }}
                  />
                  {t("includeDueDate")}
                  {dueEnabled && due && (
                    <span className="text-muted-foreground ml-1">
                      ({format(due, "d MMM yyyy", { locale: dateFnsLocale })})
                    </span>
                  )}
                </label>

                {dueEnabled && (
                  <div className="flex items-center gap-2 text-sm">
                    <span className="text-muted-foreground">{t("time")}</span>
                    <ChoiceSelect aria-label={t("time")} value={dueHour} onChange={(e) => setDueHour(e.target.value)} className="h-8 w-16 px-2">
                      {Array.from({ length: 24 }, (_, h) => String(h).padStart(2, "0")).map((h) => (
                        <option key={h} value={h}>{h}</option>
                      ))}
                    </ChoiceSelect>
                    <span aria-hidden>:</span>
                    <ChoiceSelect aria-label={t("time")} value={dueMinute} onChange={(e) => setDueMinute(e.target.value)} className="h-8 w-16 px-2">
                      {Array.from({ length: 60 }, (_, m) => String(m).padStart(2, "0")).map((m) => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </ChoiceSelect>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        <div className="flex gap-2 justify-end">
          <Button size="sm" variant="outline" onClick={() => setOpen(false)}>
            {tCommon("cancel")}
          </Button>
          <Button size="sm" onClick={() => void handleSave()}>
            {tCommon("save")}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
