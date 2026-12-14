"use client";

import { motion, useReducedMotion } from "motion/react";
import { RevealProps } from "./Reveal.types";

const FROM = {
  bottom: { y: 32 },
  right: { x: 48 },
  left: { x: -48 },
  scale: { scale: 0.94, y: 16 },
} as const;

const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Brings a block in when it scrolls into view, once: it rises (or slides, or grows) while a light blur clears.
 * Nothing moves for people who prefer less motion. The wrapper clips sideways overflow so a slide-in never adds a
 * horizontal scrollbar, but not vertically, so glows and shadows around the block are not cut.
 */
export function Reveal({ children, position = "bottom", className, delay = 0 }: RevealProps) {
  const reduce = useReducedMotion();

  return (
    <div className="overflow-x-clip">
      <motion.div
        className={className}
        initial={reduce ? false : { opacity: 0, filter: "blur(8px)", ...FROM[position] }}
        whileInView={{ opacity: 1, filter: "blur(0px)", x: 0, y: 0, scale: 1 }}
        viewport={{ once: true, margin: "-80px" }}
        transition={{ duration: 0.85, delay, ease: EASE }}
      >
        {children}
      </motion.div>
    </div>
  );
}

/** One item of a group that comes in one after another: give each its position in the group as `index`. */
export function RevealItem({ children, index = 0, className }: { children: React.ReactNode; index?: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 24, filter: "blur(6px)" }}
      whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.7, delay: index * 0.09, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}
