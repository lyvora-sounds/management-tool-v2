/** The public site's background: two slow violet and blue glows and a faded grid, behind everything. */
export function MarketingBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[1100px] overflow-hidden">
      <div className="mk-anim mk-drift-a absolute -top-48 left-[8%] size-[44rem] rounded-full bg-violet-400/30 dark:bg-violet-600/30 blur-[120px]" />
      <div className="mk-anim mk-drift-b absolute -top-24 right-[6%] size-[38rem] rounded-full bg-sky-300/30 dark:bg-sky-500/20 blur-[120px]" />
      <div className="absolute inset-0 mk-grid" />
    </div>
  );
}
