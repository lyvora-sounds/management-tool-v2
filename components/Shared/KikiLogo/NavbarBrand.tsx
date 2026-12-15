"use client";

import Link from "next/link";
import { motion, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue } from "motion/react";
import { KIKI_MARK_PATHS } from "./KikiLogo";
import { KikiWordmark } from "./KikiWordmark";

const HEIGHT = 22;
const SCROLL_RANGE = 90; // pixels of scrolling over which the name folds into the mark

/**
 * The name drawn at a point between "kiki" (progress 0) and the logo (progress 1): the k's fade and the two i's slide
 * together into the logo's pair of figures. Each i keeps its place in the logo and only the k's go.
 */
export function FoldingBrand({ progress: p, height = HEIGHT }: { progress: MotionValue<number>; height?: number }) {
  const leftX = useTransform(p, [0, 1], [443, 0]);
  const rightX = useTransform(p, [0, 1], [853, 0]);
  const kOpacity = useTransform(p, [0, 0.5], [1, 0]);
  const k1X = useTransform(p, [0, 1], [0, 160]);
  const k2X = useTransform(p, [0, 1], [746, 420]);
  const viewWidth = useTransform(p, [0, 1], [1472, 619]);
  const viewBox = useTransform(viewWidth, (width) => `0 0 ${width} 737`);
  const width = useTransform(viewWidth, (value) => (value * height) / 737);

  return (
    <motion.svg
      role="img"
      aria-label="Kiki"
      height={height}
      style={{ width }}
      viewBox={viewBox as unknown as string}
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
      className="overflow-visible"
    >
      <motion.g style={{ x: k1X, opacity: kOpacity }}>
        <rect x="0" y="9" width="150" height="719" rx="48" />
        <path d="M118 560L332 396M196 508L346 664" fill="none" stroke="currentColor" strokeWidth="128" strokeLinecap="round" />
      </motion.g>
      <motion.g style={{ x: leftX }}>
        <circle {...KIKI_MARK_PATHS.headLeft} />
        <path d={KIKI_MARK_PATHS.bodyLeft} />
      </motion.g>
      <motion.g style={{ x: k2X, opacity: kOpacity }}>
        <rect x="0" y="9" width="150" height="719" rx="48" />
        <path d="M118 560L332 396M196 508L346 664" fill="none" stroke="currentColor" strokeWidth="128" strokeLinecap="round" />
      </motion.g>
      <motion.g style={{ x: rightX }}>
        <circle {...KIKI_MARK_PATHS.headRight} />
        <path d={KIKI_MARK_PATHS.bodyRight} />
      </motion.g>
    </motion.svg>
  );
}

/**
 * The navbar's name. At the top of the page it is "kiki"; as you scroll it folds into the mark, and it unfolds again when
 * you come back up. A spring follows the scroll, so it is smooth. Still for reduced motion.
 */
export function NavbarBrand() {
  const reduce = useReducedMotion();
  const { scrollY } = useScroll();
  const raw = useTransform(scrollY, [0, SCROLL_RANGE], [0, 1], { clamp: true });
  const p = useSpring(raw, { stiffness: 170, damping: 26, mass: 0.6 });

  if (reduce) {
    return (
      <Link href="/" aria-label="Kiki" className="flex items-center">
        <KikiWordmark height={HEIGHT} />
      </Link>
    );
  }

  return (
    <Link href="/" aria-label="Kiki" className="flex items-center">
      <FoldingBrand progress={p} />
    </Link>
  );
}
