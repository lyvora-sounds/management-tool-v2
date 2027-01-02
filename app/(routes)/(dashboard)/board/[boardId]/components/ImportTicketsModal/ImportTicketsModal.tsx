"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Upload } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { apiFetch } from "@/lib/apiClient";
import {
  IMPORT_FIELDS,
  MAX_IMPORT_ITEMS,
  guessDateOrder,
  guessMapping,
  isSlashedDate,
  parseCsv,
  toImportItems,
  type ColumnMapping,
  type DateOrder,
} from "@/lib/importCsv";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ChoiceSelect } from "@/components/ui/choice-select";

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const SELECT = "h-8 w-full text-xs";

const inTwoWeeks = () => new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10);

type Csv = { headers: string[]; rows: string[][] };

export function ImportTicketsModal({ boardId, open, onClose }: { boardId: string; open: boolean; onClose: () => void }) {
  const t = useTranslations("importTickets");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const [csv, setCsv] = useState<Csv | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping>({});
  const [order, setOrder] = useState<DateOrder>("mdy");
  const [defaultDueDate, setDefaultDueDate] = useState(inTwoWeeks);
  const [importing, setImporting] = useState(false);

  const dates = (map: ColumnMapping, data: Csv) =>
    [map.dueDate, map.startDate].flatMap((header) => {
      const index = header ? data.headers.indexOf(header) : -1;
      return index < 0 ? [] : data.rows.map((row) => row[index] ?? "");
    });

  const close = () => {
    setCsv(null);
    onClose();
  };

  const readFile = async (file: File | undefined) => {
    setCsv(null);
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) return void toast.error(t("tooBig"));
    const [headers, ...rows] = parseCsv(await file.text());
    if (!headers || rows.length === 0) return void toast.error(t("empty"));
    const data = { headers, rows };
    const guessed = guessMapping(headers);
    setMapping(guessed);
    setOrder(guessDateOrder(dates(guessed, data)));
    setCsv(data);
  };

  const items = csv ? toImportItems(csv.headers, csv.rows, mapping, order) : [];
  const ambiguous = csv ? dates(mapping, csv).some(isSlashedDate) : false;
  const tooMany = items.length > MAX_IMPORT_ITEMS;

  const submit = async () => {
    setImporting(true);
    try {
      const res = await apiFetch(`/api/boards/${boardId}/importTasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items, defaultDueDate }),
      });
      if (!res.ok) return void toast.error(t("error"));
      const result = await res.json();
      toast.success(t("done", { count: result.created }));
      if (result.assignedToImporter > 0) toast.info(t("assignedToYou", { count: result.assignedToImporter }));
      if (result.unmatchedAssignees.length > 0) toast.info(t("unmatched", { emails: result.unmatchedAssignees.join(", ") }));
      close();
      router.refresh();
    } catch {
      toast.error(tCommon("connectionError"));
    } finally {
      setImporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !importing && close()}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Upload size={18} className="text-primary" aria-hidden />
            <span>{t("title")}</span>
          </DialogTitle>
          <DialogDescription className="text-xs">{t("description", { max: MAX_IMPORT_ITEMS })}</DialogDescription>
        </DialogHeader>

        <div className="space-y-1.5">
          <Label htmlFor="import-file" className="text-xs">{t("file")}</Label>
          <Input id="import-file" type="file" accept=".csv,.tsv,text/csv" onChange={(event) => void readFile(event.target.files?.[0])} />
        </div>

        {csv && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              {IMPORT_FIELDS.map((field) => (
                <label key={field} className="space-y-1 text-xs font-medium">
                  <span>{t(`fields.${field}`)}</span>
                  <ChoiceSelect className={SELECT} value={mapping[field] ?? ""} onChange={(event) => setMapping({ ...mapping, [field]: event.target.value || undefined })}>
                    <option value="">{t("skip")}</option>
                    {[...new Set(csv.headers.filter(Boolean))].map((header) => (
                      <option key={header} value={header}>{header}</option>
                    ))}
                  </ChoiceSelect>
                </label>
              ))}
              {ambiguous && (
                <label className="space-y-1 text-xs font-medium">
                  <span>{t("dateOrder")}</span>
                  <ChoiceSelect className={SELECT} value={order} onChange={(event) => setOrder(event.target.value as DateOrder)}>
                    <option value="dmy">{t("dmy")}</option>
                    <option value="mdy">{t("mdy")}</option>
                  </ChoiceSelect>
                </label>
              )}
              <label className="space-y-1 text-xs font-medium">
                <span>{t("defaultDueDate")}</span>
                <Input type="date" required value={defaultDueDate} onChange={(event) => setDefaultDueDate(event.target.value)} className="h-8 text-xs" />
              </label>
            </div>

            {!mapping.title ? (
              <p className="text-xs text-destructive">{t("needTitle")}</p>
            ) : (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold">{t("preview", { count: items.length })}</p>
                <ul className="divide-y rounded-md border text-xs">
                  {items.slice(0, 5).map((item, index) => (
                    <li key={index} className="px-2 py-1.5">
                      <p className="truncate font-medium">{item.title}</p>
                      <p className="truncate text-muted-foreground">
                        {[item.list, item.priority, item.dueDate ?? defaultDueDate, item.labels?.join(", "), item.assigneeEmail].filter(Boolean).join(" · ")}
                      </p>
                    </li>
                  ))}
                </ul>
                {tooMany && <p className="text-xs text-destructive">{t("tooMany", { max: MAX_IMPORT_ITEMS })}</p>}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={close} disabled={importing}>{tCommon("cancel")}</Button>
              <Button type="button" size="sm" onClick={() => void submit()} disabled={importing || items.length === 0 || tooMany || !defaultDueDate}>
                {importing && <Loader2 size={14} className="animate-spin" aria-hidden />}
                {t("submit", { count: items.length })}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
