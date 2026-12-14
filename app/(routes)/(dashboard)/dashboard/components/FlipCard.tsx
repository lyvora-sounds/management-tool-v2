"use client";

import { useState, type ReactNode } from "react";
import { RefreshCw } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

/**
 * One panel with two faces that turn on a vertical axis. Both faces sit in the same grid cell, so the panel is as tall
 * as the taller of the two and nothing below it moves. Each face gets the button that turns it, to put in its header.
 */
export function FlipCard({ front, back }: { front: (flip: ReactNode) => ReactNode; back: (flip: ReactNode) => ReactNode }) {
  const t = useTranslations("dashboard");
  const [flipped, setFlipped] = useState(false);

  const flip = (
    <button
      type="button"
      onClick={() => setFlipped((value) => !value)}
      aria-label={t("flipCard")}
      title={t("flipCard")}
      className="grid size-7 cursor-pointer place-items-center rounded-lg border border-foreground/10 text-muted-foreground transition-colors hover:border-violet-400/40 hover:bg-violet-500/10 hover:text-violet-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:hover:text-violet-300"
    >
      <RefreshCw size={13} aria-hidden />
    </button>
  );

  return (
    <div className="[perspective:1400px]">
      <div className={cn("grid transition-transform duration-500 ease-out [transform-style:preserve-3d] motion-reduce:transition-none", flipped && "[transform:rotateY(180deg)]")}>
        <div className="col-start-1 row-start-1 [backface-visibility:hidden]" aria-hidden={flipped} inert={flipped}>
          {front(flip)}
        </div>
        <div className="col-start-1 row-start-1 [backface-visibility:hidden] [transform:rotateY(180deg)]" aria-hidden={!flipped} inert={!flipped}>
          {back(flip)}
        </div>
      </div>
    </div>
  );
}
