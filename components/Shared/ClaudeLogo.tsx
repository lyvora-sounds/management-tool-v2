import { cn } from "@/lib/utils";

/** Claude's orange. */
export const CLAUDE_ORANGE = "#D97757";

/**
 * Claude's mark: a spark of rounded rays. Drawn as an inline SVG so it takes its colour from the text colour
 * (`text-[#D97757]`) and needs no image request.
 */
export function ClaudeLogo({ className, size = 16 }: { className?: string; size?: number }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={2.4}
      strokeLinecap="round"
      className={cn("shrink-0", className)}
    >
      {[0, 30, 60, 90, 120, 150].map((angle) => (
        <line key={angle} x1="12" y1="3" x2="12" y2="21" transform={`rotate(${angle} 12 12)`} />
      ))}
    </svg>
  );
}
