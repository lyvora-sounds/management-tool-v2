"use client";

import { CheckCircle2, Circle, MessageSquare, MoreHorizontal, Share2, UserPlus } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/**
 * The bar that stays at the bottom of the ticket when it is a bottom sheet on a phone: the three things people do
 * most (comment, assign, and the rest in a menu). It takes its own row, so it never covers the content, and keeps
 * clear of the home indicator.
 */
export function TicketSheetBar({
  canEdit,
  completed,
  onComment,
  onAssign,
  onShare,
  onToggleCompleted,
}: {
  canEdit: boolean;
  completed: boolean;
  onComment: () => void;
  onAssign: () => void;
  onShare: () => void;
  onToggleCompleted: () => void;
}) {
  const t = useTranslations("task");
  return (
    <div className="hidden items-center gap-2 border-t bg-popover px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] max-sm:pointer-coarse:flex">
      <button
        type="button"
        onClick={onComment}
        className="inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-violet-600 text-sm font-semibold text-white transition-colors hover:bg-violet-700"
      >
        <MessageSquare size={16} aria-hidden />
        {t("sheetComment")}
      </button>
      {canEdit && (
        <button
          type="button"
          onClick={onAssign}
          className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold transition-colors hover:bg-muted"
        >
          <UserPlus size={16} aria-hidden />
          {t("sheetAssign")}
        </button>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={t("sheetMore")}
          className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border transition-colors hover:bg-muted aria-expanded:bg-muted"
        >
          <MoreHorizontal size={18} aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" side="top" className="w-56">
          {canEdit && (
            <DropdownMenuItem onClick={onShare} className="min-h-11 cursor-pointer gap-2">
              <Share2 size={14} aria-hidden />
              {t("share")}
            </DropdownMenuItem>
          )}
          {canEdit && (
            <DropdownMenuItem onClick={onToggleCompleted} className="min-h-11 cursor-pointer gap-2">
              {completed ? <Circle size={14} aria-hidden /> : <CheckCircle2 size={14} aria-hidden />}
              {completed ? t("sheetReopen") : t("sheetComplete")}
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
