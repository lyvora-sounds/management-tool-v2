import { cn } from "@/lib/utils";

/**
 * Columns of drawn product tiles, tilted in 3D, sliding up and down in turns. Each column's content is repeated so the
 * loop has no seam. It is decoration: hidden from assistive technology, no pointer events, still for reduced motion.
 * Give it a size and a position with `className`; it fills that box.
 */
export function ThreeDMarquee({ columns, className }: { columns: React.ReactNode[][]; className?: string }) {
  return (
    <div aria-hidden className={cn("pointer-events-none [perspective:1500px]", className)}>
      <div
        className="grid size-full gap-4 [transform-style:preserve-3d] [transform:rotateX(55deg)_rotateZ(-45deg)]"
        style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}
      >
        {columns.map((column, index) => (
          <div key={index} className="overflow-hidden">
            <div
              className={cn("flex flex-col gap-4", index % 2 === 0 ? "mk-scroll-up" : "mk-scroll-down")}
              style={{ "--mk-duration": `${34 + index * 7}s` } as React.CSSProperties}
            >
              {[...column, ...column].map((tile, tileIndex) => (
                <div key={tileIndex}>{tile}</div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
