import { Skeleton } from "@/components/ui/skeleton";

/** A quiet placeholder for a page whose content is a heading and a few cards or rows. */
export function PageSkeleton() {
  return (
    <div className="flex flex-col gap-4 p-4 md:p-6" role="status" aria-busy="true" aria-live="polite">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-4 w-80 max-w-full" />
      <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-28 rounded-xl" />
        ))}
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}
