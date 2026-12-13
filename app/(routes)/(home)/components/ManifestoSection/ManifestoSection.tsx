"use client";

import { useRef } from "react";
import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";
import { useTranslations } from "next-intl";

function Word({ word, range, progress }: { word: string; range: [number, number]; progress: MotionValue<number> }) {
  const opacity = useTransform(progress, range, [0.18, 1]);
  return (
    <span className="relative mr-[0.28em] inline-block">
      <motion.span style={{ opacity }}>{word}</motion.span>
    </span>
  );
}

/** One large sentence whose words light up one by one while it crosses the screen. */
export function ManifestoSection() {
  const t = useTranslations("landing");
  const reduce = useReducedMotion();
  const ref = useRef<HTMLParagraphElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.85", "end 0.45"] });
  const words = t("manifesto").split(" ");

  return (
    <section className="mx-auto max-w-5xl px-4 py-28 sm:px-8 sm:py-36">
      <p ref={ref} className="text-3xl font-semibold leading-snug tracking-tight sm:text-5xl sm:leading-tight">
        {reduce
          ? t("manifesto")
          : words.map((word, index) => (
              <Word key={index} word={word} range={[index / words.length, (index + 1) / words.length]} progress={scrollYProgress} />
            ))}
      </p>
    </section>
  );
}
