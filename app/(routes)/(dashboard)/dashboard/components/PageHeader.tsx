import type { ReactNode } from "react";

/** The top of a workspace page, drawn like a public section opening: a violet pill, a bold title, one line under it, and the page's action on the right. */
export function PageHeader({ eyebrow, title, subtitle, action }: { eyebrow?: string; title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-2">
        {eyebrow && (
          <span className="inline-flex h-7 w-fit items-center gap-2 rounded-full border border-violet-400/25 bg-violet-500/10 px-3 text-xs font-medium uppercase tracking-widest text-violet-700 dark:text-violet-300">
            <span className="size-1.5 rounded-full bg-violet-400" aria-hidden />
            {eyebrow}
          </span>
        )}
        <h1 className="text-3xl font-bold leading-tight tracking-tight sm:text-4xl">{title}</h1>
        {subtitle && <p className="max-w-2xl text-base text-muted-foreground">{subtitle}</p>}
      </div>
      {action}
    </header>
  );
}
