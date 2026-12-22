"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { apiFetch } from "@/lib/apiClient";
import type { ClaudeAccess } from "@/lib/claudeAgent";

/** Who may use Claude. Only the organization's owner sees it: the agent reads and writes the connected repository. */
export function ClaudeAccessList({ organizationId }: { organizationId: string }) {
  const t = useTranslations("claude");
  const [members, setMembers] = useState<ClaudeAccess["members"] | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const base = `/api/organizations/${organizationId}/claude-agent/access`;

  useEffect(() => {
    let cancelled = false;
    apiFetch(base, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const data = (await response.json()) as ClaudeAccess;
        if (!cancelled) setMembers(data.members);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [base]);

  const change = async (userId: string, allowed: boolean) => {
    setSaving(userId);
    try {
      const response = await apiFetch(`${base}/${userId}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ allowed }) });
      if (!response.ok) throw new Error();
      setMembers(((await response.json()) as ClaudeAccess).members);
    } catch {
      toast.error(t("saveError"));
    } finally {
      setSaving(null);
    }
  };

  return (
    <section className="space-y-2" data-testid="claude-access">
      <h3 className="text-sm font-medium">{t("accessTitle")}</h3>
      <p className="text-xs text-muted-foreground">{t("accessHint")}</p>
      {failed ? <p className="text-xs text-destructive">{t("loadError")}</p> : null}
      {!members && !failed ? <Loader2 className="animate-spin text-muted-foreground" size={16} aria-label={t("loading")} /> : null}
      {members ? (
        <ul className="divide-y divide-foreground/10 rounded-xl border border-foreground/10 bg-card">
          {members.map((member) => (
            <li key={member.userId} className="flex items-center justify-between gap-3 p-3 text-sm">
              <span className="min-w-0">
                <span className="block truncate font-medium">{member.name ?? member.email}</span>
                {member.name ? <span className="block truncate text-xs text-muted-foreground">{member.email}</span> : null}
              </span>
              {member.isOwner ? (
                <span className="shrink-0 text-xs text-muted-foreground">{t("accessOwner")}</span>
              ) : (
                <Switch
                  checked={member.allowed}
                  onCheckedChange={(allowed) => void change(member.userId, allowed)}
                  disabled={saving !== null}
                  aria-label={t("accessFor", { name: member.name ?? member.email })}
                />
              )}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
