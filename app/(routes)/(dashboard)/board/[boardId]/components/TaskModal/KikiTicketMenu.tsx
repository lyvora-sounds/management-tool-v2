"use client";

import { ChevronDown, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export type KikiTicketAction = "improve" | "summarize" | "propose_subtasks" | "suggest_priority" | "ask";

/**
 * Everything Kiki can do for a ticket, in one menu: improve it (opens the suggestions here), and ask in a comment
 * for a summary, subtasks or a priority, or anything else. Each choice is carried out by `onChoose`.
 */
export function KikiTicketMenu({ onChoose }: { onChoose: (action: KikiTicketAction) => void }) {
  const t = useTranslations("task");
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        data-testid="kiki-ticket-menu"
        className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 pointer-coarse:h-11 rounded-full bg-violet-600 px-3 text-sm font-sans font-bold text-white hover:bg-violet-700"
      >
        <Sparkles size={13} aria-hidden />
        <span>{t("kikiButton")}</span>
        <ChevronDown size={13} aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-56">
        <DropdownMenuItem onClick={() => onChoose("improve")} className="cursor-pointer text-sm">
          {t("improveWithAi")}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onChoose("summarize")} className="cursor-pointer text-sm">
          {t("kikiChipSummarize")}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onChoose("propose_subtasks")} className="cursor-pointer text-sm">
          {t("kikiChipSubtasks")}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onChoose("suggest_priority")} className="cursor-pointer text-sm">
          {t("kikiChipPriority")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => onChoose("ask")} className="cursor-pointer text-sm">
          {t("commandAskKiki")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
