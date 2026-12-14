"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

export type FeyCard = { id: string; icon: React.ReactNode; title: string; text: string; index: string };

/**
 * A hand of cards: folded one over another in a small fan, and spread flat when you hover, focus or tap them. On a
 * narrow screen there is no fan, just the cards one under the other.
 */
export function FeyCards({ cards, className }: { cards: FeyCard[]; className?: string }) {
  const [open, setOpen] = useState(false);
  const middle = (cards.length - 1) / 2;

  return (
    <div
      data-open={open}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      onClick={() => setOpen((value) => !value)}
      className={cn("group/hand flex flex-col gap-3 md:min-h-[17rem] md:flex-row md:items-center md:justify-center md:gap-0", className)}
    >
      {cards.map((card, index) => {
        const fromMiddle = index - middle;
        return (
          <article
            key={card.id}
            tabIndex={0}
            style={{ "--r": `${fromMiddle * 5}deg`, "--lift": `${Math.abs(fromMiddle) * 10}px` } as React.CSSProperties}
            className={cn(
              "relative flex w-full flex-col gap-3 rounded-3xl border border-foreground/10 bg-card p-6 shadow-lg outline-none transition-[margin,transform,border-color] duration-500 ease-out",
              "focus-visible:ring-2 focus-visible:ring-violet-400/60",
              // Folded: overlapped, tilted and a little lower toward the ends. Open: flat, side by side.
              "md:h-60 md:w-64 md:shrink-0 md:[transform:rotate(var(--r))_translateY(var(--lift))] md:not-first:-ml-28",
              "md:group-data-[open=true]/hand:ml-3 md:group-data-[open=true]/hand:[transform:rotate(0deg)_translateY(0)] md:group-data-[open=true]/hand:first:ml-0",
              "md:hover:z-10 md:group-data-[open=true]/hand:hover:border-violet-400/50",
            )}
          >
            <div className="flex items-center justify-between">
              <span className="flex size-10 items-center justify-center rounded-xl border border-violet-400/25 bg-violet-500/10 text-violet-700 dark:text-violet-300">
                {card.icon}
              </span>
              <span className="font-mono text-xs text-muted-foreground">{card.index}</span>
            </div>
            <h3 className="text-lg font-semibold leading-tight">{card.title}</h3>
            <p className="text-sm leading-relaxed text-muted-foreground">{card.text}</p>
          </article>
        );
      })}
    </div>
  );
}
