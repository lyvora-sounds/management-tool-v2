import { KIKI_MARK_PATHS } from "./KikiLogo";

/**
 * "kiki", drawn so the two i's are the two people of the logo (a head and a body each, the second one with the D-shaped
 * body) and the two k's are built from the same heavy, round strokes to sit next to them. It takes the text colour.
 * Give it a `height`, or a width through `className` and it keeps its proportions.
 */
export const KIKI_WORDMARK_VIEWBOX = "0 0 1472 737";

function K({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <rect x="0" y="9" width="150" height="719" rx="48" />
      <path d="M118 560L332 396M196 508L346 664" fill="none" stroke="currentColor" strokeWidth="128" strokeLinecap="round" />
    </g>
  );
}

export function KikiWordmark({ height, className }: { height?: number; className?: string }) {
  return (
    <svg
      viewBox={KIKI_WORDMARK_VIEWBOX}
      width={height ? (height * 1472) / 737 : undefined}
      height={height}
      fill="currentColor"
      className={className}
      role="img"
      aria-label="Kiki"
      xmlns="http://www.w3.org/2000/svg"
    >
      <K x={0} />
      <g transform="translate(443 0)">
        <circle {...KIKI_MARK_PATHS.headLeft} />
        <path d={KIKI_MARK_PATHS.bodyLeft} />
      </g>
      <K x={746} />
      <g transform="translate(853 0)">
        <circle {...KIKI_MARK_PATHS.headRight} />
        <path d={KIKI_MARK_PATHS.bodyRight} />
      </g>
    </svg>
  );
}
