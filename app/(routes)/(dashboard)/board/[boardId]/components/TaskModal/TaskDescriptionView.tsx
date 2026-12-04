"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { apiFetch } from "@/lib/apiClient";
import { formatTicketDescriptionHtml } from "@/lib/ticketDescriptionHtml";
import { extractTicketKeys, linkTicketKeys, type LinkableTicket } from "@/lib/ticketLinks";

type Resolved = { for: string; tickets: Map<string, LinkableTicket> };

/**
 * The description as it reads, outside the editor. A click opens the editor for someone who can edit, except on a
 * checkbox of a checklist: that one is ticked in place (`onToggleItem` gets its position among the checkboxes), so
 * ticking an item never opens the editor and saves like any other edit.
 *
 * `#KI-00057` in the text becomes a chip that opens that ticket, but only for the keys the API says the person can
 * read (`taskId` is the ticket the text belongs to, which scopes the lookup to its organization); any other key stays
 * as plain text, so nothing about a ticket that cannot be read shows.
 */
export function TaskDescriptionView({
  html,
  taskId,
  canEdit,
  onEdit,
  onToggleItem,
  onOpenTicket,
}: {
  html: string;
  taskId?: string;
  canEdit: boolean;
  onEdit: () => void;
  onToggleItem: (index: number) => void;
  onOpenTicket?: (ticket: { id: string; boardId: string }) => void;
}) {
  const t = useTranslations("task");
  const sanitized = useMemo(() => formatTicketDescriptionHtml(html), [html]);
  const keysText = useMemo(() => extractTicketKeys(sanitized).join(","), [sanitized]);
  const scope = `${taskId ?? ""}|${keysText}`;
  const [resolved, setResolved] = useState<Resolved | null>(null);

  useEffect(() => {
    if (!keysText) return;
    let cancelled = false;
    const query = new URLSearchParams({ keys: keysText });
    if (taskId) query.set("taskId", taskId);
    apiFetch(`/api/tasks/resolve?${query}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { tickets?: { key: string; id: string; boardId: string; title: string }[] } | null) => {
        if (cancelled || !data?.tickets) return;
        setResolved({ for: scope, tickets: new Map(data.tickets.map(({ key, ...ticket }) => [key, ticket])) });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [keysText, taskId, scope]);

  const linked = resolved?.for === scope ? linkTicketKeys(sanitized, resolved.tickets) : sanitized;

  return (
    <div
      onClick={(event) => {
        const target = event.target as HTMLElement;
        const link = target.closest<HTMLAnchorElement>("a[data-ticket-id]");
        if (link) {
          event.preventDefault();
          onOpenTicket?.({ id: link.dataset.ticketId!, boardId: link.dataset.boardId! });
          return;
        }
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
          dangerouslySetInnerHTML={{ __html: linked }}
        />
      ) : (
        <span className="text-muted-foreground">{t("descriptionPlaceholder")}</span>
      )}
    </div>
  );
}
