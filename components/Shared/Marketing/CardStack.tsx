"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";

export type StackCard = { id: string; content: React.ReactNode };

/**
 * Cards piled on one another, a little smaller and higher the further back they are. Every few seconds the front card
 * goes to the back; a click, or Enter, Space or the arrow keys, does it too. Only the front card is read by assistive
 * technology. Every card must be the same height (`cardClassName` sets it).
 */
export function CardStack({
  cards,
  offset = 16,
  scaleFactor = 0.05,
  interval = 4200,
  visible = 4,
  cardClassName = "h-64",
  className,
  label,
}: {
  cards: StackCard[];
  offset?: number;
  scaleFactor?: number;
  interval?: number;
  visible?: number;
  cardClassName?: string;
  className?: string;
  label: string;
}) {
  const reduce = useReducedMotion();
  const [order, setOrder] = useState(cards);
  const next = () => setOrder((current) => [...current.slice(1), current[0]]);

  useEffect(() => {
    if (reduce) return;
    const timer = window.setInterval(next, interval);
    return () => window.clearInterval(timer);
  }, [reduce, interval]);

  return (
    <div
      role="group"
      aria-label={label}
      tabIndex={0}
      onClick={next}
      onKeyDown={(event) => {
        if (["Enter", " ", "ArrowRight", "ArrowDown"].includes(event.key)) {
          event.preventDefault();
          next();
        }
      }}
      className={`relative cursor-pointer rounded-3xl outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60 ${className ?? ""}`}
      style={{ paddingTop: offset * (visible - 1) }}
    >
      <div className="relative">
        {/* The spacer gives the pile its height; the cards are laid on top of it, front card at the bottom. */}
        <div className={cardClassName} aria-hidden />
        {order.map((card, index) => (
          <motion.div
            key={card.id}
            aria-hidden={index !== 0}
            className="absolute inset-x-0 bottom-0 origin-top"
            initial={false}
            animate={{
              y: -index * offset,
              scale: 1 - index * scaleFactor,
              opacity: index < visible ? 1 : 0,
            }}
            style={{ zIndex: order.length - index }}
            transition={{ type: "spring", stiffness: 190, damping: 24 }}
          >
            <div className={cardClassName}>{card.content}</div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
