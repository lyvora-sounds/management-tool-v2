import type { ReactNode } from "react";

/** The panel every dashboard section sits in: the same rounded, softly lifted card the public pages use. */
export const PANEL = "flex flex-col gap-4 rounded-2xl border border-foreground/10 bg-card p-5 shadow-sm sm:p-6";

/** A section's title, bold like the public headings, with an optional note at the end. */
export function SectionLabel({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="min-w-0 text-lg font-bold tracking-tight">{children}</h2>
      {aside ? <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{aside}</span> : null}
    </div>
  );
}
