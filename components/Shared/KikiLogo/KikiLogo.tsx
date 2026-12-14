/**
 * The Kiki mark: two people side by side. It is drawn with `currentColor`, so it takes the text colour around it
 * (white on the dark public site, dark in the app's light theme) unless a `color` is given.
 * `size` is the height; the mark is a little narrower than it is tall.
 */
export const KIKI_MARK_PATHS = {
  headLeft: { cx: 142, cy: 132, r: 123 },
  headRight: { cx: 455, cy: 132, r: 123 },
  bodyLeft:
    "M59 728H208A40 40 0 0 0 248 688V440C248 430 245 425 240 420C222 368 182 333 133.5 333C85 333 45 368 27 420C22 425 19 430 19 440V688A40 40 0 0 0 59 728Z",
  bodyRight:
    "M395 333H500C560 333 600 420 600 530C600 640 560 728 500 728H395A40 40 0 0 1 355 688V373A40 40 0 0 1 395 333Z",
} as const;

export const KIKI_MARK_VIEWBOX = "0 0 619 737";

export function KikiLogo({ size = 20, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg
      width={(size * 619) / 737}
      height={size}
      viewBox={KIKI_MARK_VIEWBOX}
      fill={color}
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <circle {...KIKI_MARK_PATHS.headLeft} />
      <circle {...KIKI_MARK_PATHS.headRight} />
      <path d={KIKI_MARK_PATHS.bodyLeft} />
      <path d={KIKI_MARK_PATHS.bodyRight} />
    </svg>
  );
}
