"use client";

import { useTranslations } from "next-intl";
import { formatTicketDescriptionHtml } from "@/lib/ticketDescriptionHtml";

/**
 * The description as it reads, outside the editor. A click opens the editor for someone who can edit, except on a
 * checkbox of a checklist: that one is ticked in place (`onToggleItem` gets its position among the checkboxes), so
 * ticking an item never opens the editor and saves like any other edit.
 */
export function TaskDescriptionView({
  html,
  canEdit,
  onEdit,
  onToggleItem,
}: {
  html: string;
  canEdit: boolean;
  onEdit: () => void;
  onToggleItem: (index: number) => void;
}) {
  const t = useTranslations("task");
  return (
    <div
      onClick={(event) => {
        const target = event.target as HTMLElement;
        const box = target.closest<HTMLInputElement>('input[type="checkbox"]');
        if (box || target.closest("label")) {
          // The label's own click makes the browser click the box: only the box counts, once.
          if (box) {
            // The saved description redraws the box; the browser must not tick it a second time.
            event.preventDefault();
            const boxes = Array.from(event.currentTarget.querySelectorAll('input[type="checkbox"]'));
            if (canEdit) onToggleItem(boxes.indexOf(box));
          }
          return;
        }
        if (canEdit) onEdit();
      }}
      className={`min-h-16 w-full rounded-md px-3 py-2 text-sm transition-colors ${canEdit ? "cursor-pointer hover:bg-muted" : ""}`}
    >
      {html ? (
        <div
          className="prose prose-sm dark:prose-invert max-w-none prose-headings:mt-3 prose-headings:mb-1.5 prose-headings:font-semibold prose-p:my-1.5 prose-ul:my-1.5 prose-ol:my-1.5 prose-li:my-0.5 prose-blockquote:border-l-primary/40 prose-pre:rounded-lg prose-pre:bg-muted prose-pre:text-foreground prose-code:before:content-none prose-code:after:content-none"
          dangerouslySetInnerHTML={{ __html: formatTicketDescriptionHtml(html) }}
        />
      ) : (
        <span className="text-muted-foreground">{t("descriptionPlaceholder")}</span>
      )}
    </div>
  );
}
