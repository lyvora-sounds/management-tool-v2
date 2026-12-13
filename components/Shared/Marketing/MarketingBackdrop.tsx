/** The public site's background: a faint grid that fades out down the page. Nothing blurred, nothing coloured. */
export function MarketingBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-20 h-[900px] overflow-hidden">
      <div className="absolute inset-0 mk-grid" />
    </div>
  );
}
