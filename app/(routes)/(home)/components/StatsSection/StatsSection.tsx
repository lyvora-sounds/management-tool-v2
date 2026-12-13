"use client";

import { useTranslations } from "next-intl";
import { NumberTicker } from "@/components/ui/number-ticker";
import { stats } from "./StatsSection.data";
import { Reveal } from "@/components/Shared/Reveal/Reveal";

export function StatsSection() {
  const t = useTranslations("home");

  return (
    <Reveal position="bottom" className="px-4 py-16 sm:px-8">
      <div className="mx-auto grid max-w-5xl grid-cols-2 overflow-hidden rounded-3xl border border-foreground/10 bg-card/40 backdrop-blur sm:grid-cols-4 sm:divide-x sm:divide-foreground/10">
        {stats.map(({ value, suffix, label }) => (
          <div key={label} className="flex flex-col items-center gap-1 border-foreground/10 px-4 py-10 text-center max-sm:odd:border-r max-sm:[&:nth-child(-n+2)]:border-b">
            <div className="flex items-end justify-center gap-0.5 bg-gradient-to-b from-foreground to-foreground/60 bg-clip-text text-5xl font-bold tracking-tight text-transparent">
              <NumberTicker value={value} />
              <span>{suffix}</span>
            </div>
            <p className="text-sm text-muted-foreground">{t(label)}</p>
          </div>
        ))}
      </div>
    </Reveal>
  );
}
