"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/apiClient";
import { Button } from "@/components/ui/button";
import { ChoiceSelect } from "@/components/ui/choice-select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AUDIT_LIMIT_DEFAULT,
  type AuditQuery,
  auditQueryString,
  impersonationAuditDetail,
  impersonationAuditTarget,
  type ImpersonationAuditRow,
} from "@/lib/boardImpersonation";

type Props = {
  /** Path without query, e.g. `/api/admin/impersonation/audit`. */
  path: string;
  actions: readonly string[];
  testId: string;
  /** When this changes, the log reloads (a different board). */
  reloadKey?: string;
};

function stamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toISOString().replace("T", " ").slice(0, 19) + " UTC";
}

export function ImpersonationAuditLog({ path, actions, testId, reloadKey }: Props) {
  const t = useTranslations("impersonation");
  const [action, setAction] = useState("");
  const [actorId, setActorId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [limit, setLimit] = useState(String(AUDIT_LIMIT_DEFAULT));
  const [rows, setRows] = useState<ImpersonationAuditRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [capped, setCapped] = useState(false);

  const load = useCallback(async (query: AuditQuery) => {
    setLoading(true);
    try {
      const res = await apiFetch(`${path}${auditQueryString(query)}`);
      if (!res.ok) {
        toast.error(t("auditFailed"));
        setRows([]);
        setCapped(false);
        return;
      }
      const data = (await res.json()) as { auditLogs?: ImpersonationAuditRow[] };
      const logs = Array.isArray(data.auditLogs) ? data.auditLogs : [];
      setRows(logs);
      setCapped(logs.length >= (query.limit ?? AUDIT_LIMIT_DEFAULT));
    } catch {
      toast.error(t("auditFailed"));
      setRows([]);
      setCapped(false);
    } finally {
      setLoading(false);
    }
  }, [path, t]);

  useEffect(() => {
    void load({ limit: AUDIT_LIMIT_DEFAULT });
  }, [load, reloadKey]);

  const apply = () => {
    const parsed = Number(limit);
    void load({
      action: action || undefined,
      actorId,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      limit: Number.isFinite(parsed) ? parsed : AUDIT_LIMIT_DEFAULT,
    });
  };

  return (
    <section className="space-y-3" data-testid={testId}>
      <div className="space-y-1">
        <h3 className="text-base font-semibold">{t("auditTitle")}</h3>
        <p className="text-sm text-muted-foreground">{t("auditDescription")}</p>
      </div>

      <form
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
        onSubmit={(event) => {
          event.preventDefault();
          apply();
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor={`${testId}-action`}>{t("auditAction")}</Label>
          <ChoiceSelect
            id={`${testId}-action`}
            aria-label={t("auditAction")}
            value={action}
            onChange={(event) => setAction(event.target.value)}
          >
            <option value="">{t("auditAllActions")}</option>
            {actions.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </ChoiceSelect>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${testId}-actor`}>{t("auditActor")}</Label>
          <Input
            id={`${testId}-actor`}
            value={actorId}
            onChange={(event) => setActorId(event.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${testId}-limit`}>{t("auditLimit")}</Label>
          <Input
            id={`${testId}-limit`}
            inputMode="numeric"
            value={limit}
            onChange={(event) => setLimit(event.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${testId}-from`}>{t("auditFrom")}</Label>
          <Input
            id={`${testId}-from`}
            type="date"
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${testId}-to`}>{t("auditTo")}</Label>
          <Input
            id={`${testId}-to`}
            type="date"
            value={endDate}
            onChange={(event) => setEndDate(event.target.value)}
          />
        </div>
        <div className="flex items-end">
          <Button type="submit" variant="secondary" data-testid={`${testId}-apply`}>
            {t("auditApply")}
          </Button>
        </div>
      </form>

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="animate-spin" size={16} aria-hidden />
          {t("auditLoading")}
        </div>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground" data-testid={`${testId}-empty`}>
          {t("auditEmpty")}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-md border">
          {capped ? (
            <p className="border-b px-3 py-2 text-xs text-muted-foreground">{t("auditCapped", { limit: rows.length })}</p>
          ) : null}
          <table className="w-full text-left text-xs" data-testid={`${testId}-table`}>
            <thead>
              <tr className="border-b text-muted-foreground">
                <th className="px-3 py-2 font-medium">{t("auditWhen")}</th>
                <th className="px-3 py-2 font-medium">{t("auditAction")}</th>
                <th className="px-3 py-2 font-medium">{t("auditActorCol")}</th>
                <th className="px-3 py-2 font-medium">{t("auditTarget")}</th>
                <th className="px-3 py-2 font-medium">{t("auditDetail")}</th>
                <th className="px-3 py-2 font-medium">{t("auditIp")}</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((row) => (
                <tr key={row.id} data-testid={`${testId}-row`}>
                  <td className="px-3 py-2 font-mono whitespace-nowrap">{stamp(row.createdAt)}</td>
                  <td className="px-3 py-2 font-mono">{row.action}</td>
                  <td className="px-3 py-2">{row.actorEmail || row.actorId || "—"}</td>
                  <td className="px-3 py-2">{impersonationAuditTarget(row)}</td>
                  <td className="px-3 py-2 font-mono">{impersonationAuditDetail(row)}</td>
                  <td className="px-3 py-2 font-mono text-muted-foreground">{row.ipAddress || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
