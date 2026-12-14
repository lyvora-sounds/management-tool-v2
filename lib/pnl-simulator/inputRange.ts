/**
 * How far a slider reaches when its field has no fixed upper limit.
 *
 * The slider always covers at least `defaultCeiling`. When the typed value is above
 * that, it stretches to the next round number (1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10 × a
 * power of ten) so the handle sits on the track and there is still room to drag.
 */

const ROUND_STEPS = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];

/** The smallest round number from `ROUND_STEPS` × a power of ten that is > value. */
function nextRoundNumber(value: number): number {
  if (value <= 0) return 0;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  for (const step of ROUND_STEPS) {
    const candidate = step * magnitude;
    if (candidate > value + 1e-9) return candidate;
  }
  return 10 * magnitude;
}

/**
 * @param value Current value of the field.
 * @param defaultCeiling Top of the slider's default range.
 * @param hardMax Top of the range when the field has a real upper limit.
 */
export function sliderCeiling(
  value: number,
  defaultCeiling: number,
  hardMax?: number,
): number {
  const base = Math.max(defaultCeiling, 1);
  if (hardMax !== undefined) return Math.min(hardMax, Math.max(base, value));
  if (value <= base) return base;
  return nextRoundNumber(value);
}
