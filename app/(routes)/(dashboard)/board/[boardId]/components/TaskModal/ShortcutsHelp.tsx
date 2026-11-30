"use client";

import { useTranslations } from "next-intl";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Kbd } from "@/components/ui/kbd";
import { TICKET_SHORTCUT_KEYS } from "@/lib/shortcuts";

/** The ⌘/Ctrl label for the platform's modifier. */
export function modifierLabel(): string {
  return typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl";
}

function Row({ label, keys }: { label: string; keys: string[] }) {
  return (
    <li className="flex items-center justify-between gap-4 py-1.5">
      <span>{label}</span>
      <span className="flex shrink-0 items-center gap-1">
        {keys.map((key) => (
          <Kbd key={key} className="rounded border px-1.5">
            {key}
          </Kbd>
        ))}
      </span>
    </li>
  );
}

/** Every keyboard shortcut of the ticket and the board, opened with `?` or from the ticket's header. */
export function ShortcutsHelp({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const t = useTranslations("task");
  const tLabels = useTranslations("labels");
  const mod = modifierLabel();
  const letter = (action: keyof typeof TICKET_SHORTCUT_KEYS) => [TICKET_SHORTCUT_KEYS[action].toUpperCase()];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("shortcutsTitle")}</DialogTitle>
          <DialogDescription>{t("shortcutsIntro")}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <section aria-labelledby="shortcuts-ticket">
            <h3 id="shortcuts-ticket" className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              {t("shortcutsGroupTicket")}
            </h3>
            <ul className="divide-y">
              <Row label={t("assign")} keys={letter("assign")} />
              <Row label={t("priority")} keys={letter("priority")} />
              <Row label={t("status")} keys={letter("state")} />
              <Row label={tLabels("title")} keys={letter("label")} />
              <Row label={t("dates")} keys={letter("dueDate")} />
              <Row label={t("comments")} keys={letter("comments")} />
              <Row label={t("shortcutFocus")} keys={letter("focus")} />
              <Row label={t("shortcutNavigate")} keys={["←", "→"]} />
              <Row label={t("shortcutsTitle")} keys={["?"]} />
            </ul>
          </section>
          <section aria-labelledby="shortcuts-everywhere">
            <h3 id="shortcuts-everywhere" className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              {t("shortcutsGroupEverywhere")}
            </h3>
            <ul className="divide-y">
              <Row label={t("shortcutPalette")} keys={[mod, "K"]} />
              <Row label={t("shortcutPeek")} keys={["Space"]} />
            </ul>
          </section>
          <p className="text-xs text-muted-foreground">{t("shortcutsOffNote")}</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
