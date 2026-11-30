/**
 * The ticket as a bottom sheet on a touch phone: three heights, a drag that snaps to one of them, and a drag down
 * from the lowest that closes it. Pure, so the snapping can be tested without a screen or a finger.
 */

export type SheetHeight = "peek" | "half" | "full";
export const SHEET_HEIGHTS: readonly SheetHeight[] = ["peek", "half", "full"];

/** The share of the screen each height takes. */
export const SHEET_FRACTION: Record<SheetHeight, number> = { peek: 0.4, half: 0.65, full: 1 };

/** The height a ticket opens at. It is not remembered from one ticket to the next. */
export const SHEET_DEFAULT: SheetHeight = "half";

/** One step up or down; the ends stay where they are. */
export function stepHeight(current: SheetHeight, direction: 1 | -1): SheetHeight {
  const index = SHEET_HEIGHTS.indexOf(current) + direction;
  return SHEET_HEIGHTS[Math.min(Math.max(index, 0), SHEET_HEIGHTS.length - 1)]!;
}

/** A drag faster than this (px per ms) is a flick: it moves one height in its direction whatever the distance. */
const FLICK = 0.5;
/** Below the lowest height, a release that leaves less than this share of the screen closes the sheet. */
const CLOSE_BELOW = 0.28;

/**
 * Where the sheet settles when a drag ends. `dy` is how far the handle moved (positive = down), `velocity` the speed
 * at release (positive = down), `viewport` the height of the screen. A flick moves one step; a slow drag goes to the
 * nearest height; dragging the lowest one far enough down closes it.
 */
export function settleSheet(current: SheetHeight, dy: number, velocity: number, viewport: number): SheetHeight | "close" {
  if (viewport <= 0) return current;
  const wanted = SHEET_FRACTION[current] - dy / viewport;

  if (wanted < CLOSE_BELOW && (dy > 0 || velocity > FLICK)) return "close";
  if (current === "peek" && velocity > FLICK && dy > 0) return "close";

  if (Math.abs(velocity) > FLICK) return stepHeight(current, velocity < 0 ? 1 : -1);

  return SHEET_HEIGHTS.reduce((best, height) =>
    Math.abs(SHEET_FRACTION[height] - wanted) < Math.abs(SHEET_FRACTION[best] - wanted) ? height : best,
  );
}
