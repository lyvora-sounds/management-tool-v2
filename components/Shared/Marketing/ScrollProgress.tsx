"use client";

import { motion, useScroll, useSpring } from "motion/react";

/** A thin gradient line at the top of the page that fills as you read down it. */
export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 28, restDelta: 0.001 });
  return (
    <motion.div
      aria-hidden
      style={{ scaleX }}
      className="fixed inset-x-0 top-0 z-[60] h-0.5 origin-left bg-gradient-to-r from-violet-500 via-pink-500 to-orange-400"
    />
  );
}
