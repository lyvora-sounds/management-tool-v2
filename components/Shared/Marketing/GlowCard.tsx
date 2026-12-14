"use client";

import { cn } from "@/lib/utils";

/**
 * A surface whose border lights up where the pointer is (the `mk-glow-card` styles read `--mx` and `--my`).
 * Nothing moves, so it is quiet for people who prefer less motion.
 */
export function GlowCard({ className, children, ...props }: React.ComponentPropsWithoutRef<"div">) {
  return (
    <div
      {...props}
      className={cn("mk-glow-card", className)}
      onPointerMove={(event) => {
        const box = event.currentTarget.getBoundingClientRect();
        event.currentTarget.style.setProperty("--mx", `${event.clientX - box.left}px`);
        event.currentTarget.style.setProperty("--my", `${event.clientY - box.top}px`);
      }}
    >
      {children}
    </div>
  );
}
