"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { ClaudeLogo } from "@/components/Shared/ClaudeLogo";
import { apiFetch } from "@/lib/apiClient";

const MAX_LENGTH = 4_000;

/** How the board's admins want Claude to work there. The API decides who may change it. */
export function BoardClaudeInstructionsModal({ boardId, open, onClose }: { boardId: string; open: boolean; onClose: () => void }) {
  const t = useTranslations("claude.instructions");
  const tCommon = useTranslations("common");
  // Null until what is saved has been read, so it cannot be overwritten with an empty box.
  const [text, setText] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setText(null);
    apiFetch(`/api/boards/${boardId}/claude-agent/instructions`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error(String(response.status));
        const data = (await response.json()) as { instructions: string };
        if (!cancelled) setText(data.instructions);
      })
      .catch(() => {
        if (!cancelled) toast.error(t("loadError"));
      });
    return () => {
      cancelled = true;
    };
  }, [open, boardId, t]);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (text === null) return;
    setSaving(true);
    try {
      const response = await apiFetch(`/api/boards/${boardId}/claude-agent/instructions`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ instructions: text }),
      });
      if (!response.ok) throw new Error(String(response.status));
      toast.success(t("saved"));
      onClose();
    } catch {
      toast.error(t("saveError"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ClaudeLogo size={18} />
            {t("title")}
          </DialogTitle>
        </DialogHeader>
        <p id="claude-instructions-hint" className="text-sm text-muted-foreground">{t("hint")}</p>
        <form onSubmit={save} className="space-y-3">
          <Textarea
            aria-label={t("title")}
            aria-describedby="claude-instructions-hint"
            className="min-h-40"
            maxLength={MAX_LENGTH}
            placeholder={t("placeholder")}
            disabled={text === null}
            value={text ?? ""}
            onChange={(event) => setText(event.target.value)}
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs tabular-nums text-muted-foreground">{(text ?? "").length} / {MAX_LENGTH}</span>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={onClose}>{tCommon("cancel")}</Button>
              <Button type="submit" disabled={text === null || saving}>
                {saving ? <Loader2 size={14} className="animate-spin" /> : null}
                {tCommon("save")}
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
