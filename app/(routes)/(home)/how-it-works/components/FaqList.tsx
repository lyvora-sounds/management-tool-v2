"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { AnimatePresence, motion } from "motion/react";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import type { FAQ } from "../data";

type FaqKey = (typeof FAQ)[number];

export type FaqGroup = { id: string; label: string; items: readonly FaqKey[] };

/**
 * The questions, grouped under a label each, as one list of rows divided by lines. A row opens on click and the others
 * stay as they are (one open per group). Rows are numbered across the groups.
 */
export function FaqList({ groups }: { groups: FaqGroup[] }) {
  const t = useTranslations("howItWorks.faq");
  const [open, setOpen] = useState<Record<string, FaqKey | null>>({ [groups[0].id]: groups[0].items[0] });

  return (
    <div className="flex flex-col gap-10">
      {groups.map((group, groupIndex) => (
        <div key={group.id}>
          <p className="mb-2 text-xs font-medium uppercase tracking-widest text-muted-foreground">{group.label}</p>
          <div className="divide-y divide-foreground/10 border-y border-foreground/10">
            {group.items.map((key, itemIndex) => {
              const number = groups.slice(0, groupIndex).reduce((total, previous) => total + previous.items.length, 0) + itemIndex + 1;
              const isOpen = open[group.id] === key;
              return (
                <div key={key}>
                  <button
                    type="button"
                    onClick={() => setOpen((current) => ({ ...current, [group.id]: isOpen ? null : key }))}
                    aria-expanded={isOpen}
                    className="group/row flex w-full cursor-pointer items-center gap-4 py-5 text-left"
                  >
                    <span className="w-6 shrink-0 font-mono text-xs text-muted-foreground">{String(number).padStart(2, "0")}</span>
                    <span className={cn("flex-1 text-base font-medium transition-colors", !isOpen && "text-foreground/80 group-hover/row:text-foreground")}>
                      {t(`${key}.q`)}
                    </span>
                    <span
                      className={cn(
                        "flex size-7 shrink-0 items-center justify-center rounded-full border border-foreground/15 text-muted-foreground transition-all duration-200",
                        isOpen && "rotate-45 border-violet-400/50 bg-violet-500/10 text-violet-600 dark:text-violet-300",
                      )}
                    >
                      <Plus size={14} aria-hidden />
                    </span>
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.25, ease: "easeOut" }}
                        className="overflow-hidden"
                      >
                        <p className="pb-5 pl-10 pr-10 text-sm leading-relaxed text-muted-foreground">{t(`${key}.a`)}</p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
