"use client";

import { useCallback, useEffect, useState } from "react";
import { format } from "date-fns";
import { es, enUS } from "date-fns/locale";
import { Pencil, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { CommentsSkeleton } from "@/components/skeletons";
import { apiFetch } from "@/lib/apiClient";
import { formatMinutes, localDay, parseDuration } from "@/lib/worklogs";
import { useBoardAccess } from "../BoardAccess";

type Entry = {
  id: string;
  minutes: number;
  day: string;
  note: string | null;
  user: { id: string; name: string | null; email: string };
};
type Listing = { items: Entry[]; totalMinutes: number };

/**
 * The time logged on a ticket: the entries with their total, and a form to log more. An editor changes their own
 * entries and a board administrator anyone's; the API decides, the buttons only follow it.
 */
export function TaskWorklogs({ taskId, ownUserId, canManage }: { taskId: string; ownUserId?: string; canManage: boolean }) {
  const { canEdit } = useBoardAccess();
  const t = useTranslations("task");
  const locale = useLocale();
  const dateFnsLocale = locale === "es" ? es : enUS;
  const [data, setData] = useState<Listing | null>(null);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [duration, setDuration] = useState("");
  const [day, setDay] = useState(() => localDay());
  const [note, setNote] = useState("");
  const [invalid, setInvalid] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await apiFetch(`/api/tasks/${taskId}/worklogs`);
      if (!response.ok) throw new Error("worklogs");
      setData((await response.json()) as Listing);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [taskId]);

  useEffect(() => {
    // The first load fills the list; setting state after the await is not a cascading render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const reset = () => {
    setEditing(null);
    setDuration("");
    setNote("");
    setDay(localDay());
    setInvalid(false);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const minutes = parseDuration(duration);
    if (minutes === null) {
      setInvalid(true);
      return;
    }
    setSaving(true);
    try {
      const body = JSON.stringify({ minutes, day, note: note.trim() || null });
      const response = await apiFetch(editing ? `/api/worklogs/${editing}` : `/api/tasks/${taskId}/worklogs`, {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body,
      });
      if (!response.ok) throw new Error("save");
      reset();
      await load();
    } catch {
      toast.error(t("worklogError"));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    try {
      const response = await apiFetch(`/api/worklogs/${id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("delete");
      if (editing === id) reset();
      await load();
    } catch {
      toast.error(t("worklogError"));
    }
  };

  const edit = (entry: Entry) => {
    setEditing(entry.id);
    setDuration(formatMinutes(entry.minutes));
    setDay(entry.day);
    setNote(entry.note ?? "");
    setInvalid(false);
  };

  if (failed && !data) return <p className="m-auto py-8 text-center text-sm text-muted-foreground">{t("worklogLoadError")}</p>;
  if (!data) return <CommentsSkeleton count={2} />;

  const mayChange = (entry: Entry) => canEdit && (canManage || entry.user.id === ownUserId);
  const field = "h-8 rounded-md border bg-background px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/40 pointer-coarse:h-11";

  return (
    <div className="flex flex-col gap-3" data-testid="worklogs">
      {data.items.length > 0 && (
        <p className="text-sm font-medium" data-testid="worklogs-total">
          {t("worklogsTotal", { duration: formatMinutes(data.totalMinutes) })}
        </p>
      )}

      {canEdit && (
        <form onSubmit={submit} className="flex flex-col gap-2 rounded-xl border bg-background p-2.5">
          <div className="flex flex-wrap gap-2">
            <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-muted-foreground">
              {t("worklogDuration")}
              <input
                value={duration}
                onChange={(event) => {
                  setDuration(event.target.value);
                  setInvalid(false);
                }}
                placeholder={t("worklogDurationPlaceholder")}
                aria-invalid={invalid}
                className={field}
              />
            </label>
            <label className="flex flex-1 flex-col gap-1 text-xs text-muted-foreground">
              {t("worklogDay")}
              <input type="date" value={day} max="9999-12-31" onChange={(event) => setDay(event.target.value || localDay())} className={field} />
            </label>
          </div>
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            {t("worklogNote")}
            <input value={note} maxLength={500} onChange={(event) => setNote(event.target.value)} className={field} />
          </label>
          {invalid && (
            <p role="alert" className="text-xs text-destructive">
              {t("worklogInvalid")}
            </p>
          )}
          <div className="flex justify-end gap-2">
            {editing && (
              <button type="button" onClick={reset} className="h-8 cursor-pointer rounded-md px-3 text-sm text-muted-foreground hover:bg-muted pointer-coarse:h-11">
                {t("worklogCancel")}
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="h-8 cursor-pointer rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60 pointer-coarse:h-11"
            >
              {editing ? t("worklogSave") : t("worklogAdd")}
            </button>
          </div>
        </form>
      )}

      {data.items.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground" data-testid="worklogs-empty">
          {t("worklogsEmpty")}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {data.items.map((entry) => (
            <li key={entry.id} className="group flex items-start gap-2 rounded-xl border px-3 py-2 text-sm" data-testid="worklog-item">
              <span className="min-w-14 font-semibold tabular-nums">{formatMinutes(entry.minutes)}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs text-muted-foreground">
                  {entry.user.name ?? entry.user.email} · {format(new Date(`${entry.day}T12:00:00`), "d MMM yyyy", { locale: dateFnsLocale })}
                </span>
                {entry.note && <span className="block wrap-break-word">{entry.note}</span>}
              </span>
              {mayChange(entry) && (
                <span className="flex shrink-0 gap-0.5">
                  <button
                    type="button"
                    onClick={() => edit(entry)}
                    aria-label={t("worklogEdit")}
                    title={t("worklogEdit")}
                    className="inline-flex size-7 cursor-pointer items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground pointer-coarse:size-11"
                  >
                    <Pencil size={13} aria-hidden />
                  </button>
                  <button
                    type="button"
                    onClick={() => void remove(entry.id)}
                    aria-label={t("worklogDelete")}
                    title={t("worklogDelete")}
                    className="inline-flex size-7 cursor-pointer items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-destructive pointer-coarse:size-11"
                  >
                    <Trash2 size={13} aria-hidden />
                  </button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
