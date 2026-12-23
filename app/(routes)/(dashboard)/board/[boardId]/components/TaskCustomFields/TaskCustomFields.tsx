"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, Check, SlidersHorizontal, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { TicketSelectCombobox } from "./TicketSelectCombobox";
import { isChildFieldKey, isTicketRefKey } from "@/lib/customFieldsDefaults";
import { useBoardAccess } from "../BoardAccess";
import { apiFetch } from "@/lib/apiClient";

interface CustomField {
  id: string;
  name: string;
  type: "NUMBER" | "TEXT" | "SELECT";
  options: string[] | null;
  defaultKey: string | null;
}

interface CustomFieldValue {
  id: string;
  customFieldId: string;
  value: string | null;
}

export type EmptyCustomField = { id: string; name: string; defaultKey: string | null };

interface TaskCustomFieldsProps {
  taskId: string;
  boardId: string;
  onTicketLinkChange?: () => void;
  /** Fields the person chose to add from the "Add property" menu: drawn even while they are still empty. */
  revealedFieldIds?: string[];
  /** A field was taken off the ticket: it is no longer "added" and goes back to the menu. */
  onDismiss?: (fieldId: string) => void;
  /** The fields with no value, which are not drawn: the ticket offers them in its "Add property" menu. */
  onEmptyFieldsChange?: (fields: EmptyCustomField[]) => void;
}

const FIELD_ORDER = ["story_points", "environment", "parent", "child", "customer"];

function fieldOrder(field: CustomField) {
  const index = FIELD_ORDER.indexOf(field.defaultKey ?? "");
  return index === -1 ? FIELD_ORDER.length : index;
}

/** A ticket-link field stores "" for none, a ticket id, or a JSON list. */
function hasValue(value: string | undefined) {
  const text = (value ?? "").trim();
  return text !== "" && text !== "[]";
}

export function TaskCustomFields({
  taskId,
  boardId,
  onTicketLinkChange,
  revealedFieldIds,
  onEmptyFieldsChange,
  onDismiss,
}: TaskCustomFieldsProps) {
  const t = useTranslations("task");
  const tCommon = useTranslations("common");
  const { canEdit } = useBoardAccess();
  const [fields, setFields] = useState<CustomField[]>([]);
  const [values, setValues] = useState<Record<string, string>>({});
  // Último valor confirmado por el servidor. `values` refleja lo que se está
  // escribiendo en el input, así que no sirve para decidir si hay cambios:
  // al llegar el onBlur ya contiene el texto nuevo.
  const [savedValues, setSavedValues] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [savingFieldId, setSavingFieldId] = useState<string | null>(null);
  const [savedSuccessId, setSavedSuccessId] = useState<string | null>(null);
  // Fields the person has touched in this ticket stay on screen even if they end up empty, so a field does not
  // vanish under their hands when they clear it.
  const [touched, setTouched] = useState<string[]>([]);

  // The parent builds this list on every render: compare it by content so it does not retrigger the memo below.
  const revealedKey = (revealedFieldIds ?? []).join("|");
  const revealed = useMemo(() => new Set(revealedKey ? revealedKey.split("|") : []), [revealedKey]);

  const visibleIds = useMemo(
    () =>
      new Set(
        fields
          .filter(
            (field) =>
              hasValue(savedValues[field.id]) ||
              hasValue(values[field.id]) ||
              touched.includes(field.id) ||
              revealed.has(field.id),
          )
          .map((field) => field.id),
      ),
    [fields, savedValues, values, touched, revealed],
  );
  const emptyFields = useMemo(
    () =>
      canEdit
        ? [...fields]
            .filter((field) => !visibleIds.has(field.id))
            .sort((a, b) => fieldOrder(a) - fieldOrder(b))
            .map((field) => ({ id: field.id, name: field.name, defaultKey: field.defaultKey }))
        : [],
    [canEdit, fields, visibleIds],
  );
  useEffect(() => {
    if (!loading) onEmptyFieldsChange?.(emptyFields);
  }, [loading, emptyFields, onEmptyFieldsChange]);

  useEffect(() => {
    const fetchTaskCustomValues = async () => {
      try {
        setLoading(true);
        const res = await apiFetch(`/api/tasks/${taskId}/custom-values`);
        if (!res.ok) return;
        const data = await res.json();
        setFields(data.fields || []);

        const valMap: Record<string, string> = {};
        (data.values || []).forEach((v: CustomFieldValue) => {
          if (v.value !== null) {
            valMap[v.customFieldId] = v.value;
          }
        });
        setValues(valMap);
        setSavedValues(valMap);
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    };

    fetchTaskCustomValues();
  }, [taskId]);

  // Takes a field off the ticket: its value is cleared and it goes back to the "Add property" menu.
  const handleDismiss = async (customFieldId: string) => {
    onDismiss?.(customFieldId);
    await handleSaveValue(customFieldId, "");
    setTouched((prev) => prev.filter((id) => id !== customFieldId));
  };

  const handleSaveValue = async (customFieldId: string, newValue: string) => {
    if (!canEdit) return;
    const previous = savedValues[customFieldId] ?? "";
    if (newValue === previous) return;

    setSavingFieldId(customFieldId);
    setTouched((prev) => (prev.includes(customFieldId) ? prev : [...prev, customFieldId]));
    setValues((prev) => ({ ...prev, [customFieldId]: newValue }));

    try {
      const res = await apiFetch(`/api/tasks/${taskId}/custom-values`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customFieldId, value: newValue }),
      });

      if (res.ok) {
        setSavedValues((prev) => ({ ...prev, [customFieldId]: newValue }));
        setSavedSuccessId(customFieldId);
        setTimeout(() => setSavedSuccessId(null), 2000);
        if (isTicketRefKey(fields.find((field) => field.id === customFieldId)?.defaultKey)) {
          onTicketLinkChange?.();
        }
      } else {
        setValues((prev) => ({ ...prev, [customFieldId]: previous }));
        toast.error(t("saveCustomValueError"));
      }
    } catch {
      setValues((prev) => ({ ...prev, [customFieldId]: previous }));
      toast.error(tCommon("connectionError"));
    } finally {
      setSavingFieldId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-xs text-muted-foreground py-2">
        <Loader2 size={14} className="animate-spin" />
        <span>{t("loadingCustomValues")}</span>
      </div>
    );
  }

  // Nothing to draw: no fields, or every field is empty and none was added. The ticket's "Add property" menu lists
  // the empty ones.
  if (fields.length === 0 || visibleIds.size === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-0.5">
        {[...fields].filter((field) => visibleIds.has(field.id)).sort((a, b) => fieldOrder(a) - fieldOrder(b)).map((field) => {
          const val = values[field.id] ?? "";
          const isSaving = savingFieldId === field.id;
          const isSuccess = savedSuccessId === field.id;
          const isTicketRef = isTicketRefKey(field.defaultKey);

          return (
            <div key={field.id} data-custom-field={field.id} className="group/prop grid min-h-8 grid-cols-[7.25rem_minmax(0,1fr)] items-center gap-x-1">
              <div className="flex min-w-0 items-center justify-between gap-1">
                <Label className="flex min-w-0 items-center gap-2 text-sm font-normal text-muted-foreground">
                  <SlidersHorizontal size={14} className="shrink-0" aria-hidden />
                  <span className="truncate">{field.name}</span>
                </Label>
                {isSaving ? (
                  <Loader2 size={12} className="animate-spin text-muted-foreground shrink-0" />
                ) : isSuccess ? (
                  <Check size={12} className="text-emerald-500 shrink-0" />
                ) : null}
              </div>

              <div className="flex min-w-0 items-center">
                <div className="min-w-0 flex-1">
                  {!canEdit ? (
                    <p className="text-xs text-foreground min-h-8 flex items-center">{val || t("unspecified")}</p>
                  ) : isTicketRef ? (
                    <TicketSelectCombobox
                      value={val}
                      onSelect={(newVal) => handleSaveValue(field.id, newVal)}
                      currentTaskId={taskId}
                      boardId={boardId}
                      isMulti={isTicketRefKey(field.defaultKey)}
                      placeholder={
                        isChildFieldKey(field.defaultKey)
                          ? t("selectChildren")
                          : t("selectParent")
                      }
                    />
                  ) : field.type === "SELECT" && field.options && field.options.length > 0 ? (
                    <Select
                      value={val}
                      onValueChange={(v) => handleSaveValue(field.id, !v || v === "none" ? "" : v)}
                    >
                      <SelectTrigger className="h-8 w-full min-w-0 border-transparent bg-transparent px-2 text-sm shadow-none hover:bg-muted dark:bg-transparent">
                        <SelectValue placeholder={t("select")} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none" className="text-xs text-muted-foreground">
                          {t("unspecified")}
                        </SelectItem>
                        {field.options.map((opt) => (
                          <SelectItem key={opt} value={opt} className="text-xs">
                            {opt}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : field.type === "NUMBER" ? (
                    <Input
                      type="number"
                      value={val}
                      onChange={(e) => setValues({ ...values, [field.id]: e.target.value })}
                      onBlur={(e) => handleSaveValue(field.id, e.target.value)}
                      placeholder={t("numberPlaceholder")}
                      className="h-8 border-transparent bg-transparent px-2 text-sm shadow-none hover:bg-muted focus-visible:border-input dark:bg-transparent"
                    />
                  ) : (
                    <Input
                      type="text"
                      value={val}
                      onChange={(e) => setValues({ ...values, [field.id]: e.target.value })}
                      onBlur={(e) => handleSaveValue(field.id, e.target.value)}
                      placeholder={
                        field.defaultKey === "customer"
                          ? t("customerPlaceholder")
                          : t("valuePlaceholder")
                      }
                      className="h-8 border-transparent bg-transparent px-2 text-sm shadow-none hover:bg-muted focus-visible:border-input dark:bg-transparent"
                    />
                  )}
                </div>
                {canEdit && (
                  <button
                    type="button"
                    data-remove-property
                    onClick={() => void handleDismiss(field.id)}
                    aria-label={t("removeProperty", { name: field.name })}
                    title={t("removeProperty", { name: field.name })}
                    className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground opacity-0 transition hover:bg-muted hover:text-foreground focus-visible:opacity-100 group-hover/prop:opacity-100 pointer-coarse:size-11 pointer-coarse:opacity-100"
                  >
                    <X size={13} aria-hidden />
                  </button>
                )}
              </div>
            </div>
          );
        })}
    </div>
  );
}
