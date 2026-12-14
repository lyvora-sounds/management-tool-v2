"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** A link drawn as one of the public site's buttons, with an arrow that nudges forward on hover. */
export function CtaLink({
  href,
  children,
  variant = "cta",
  size = "xl",
  arrow = true,
  className,
}: {
  href: string;
  children: React.ReactNode;
  variant?: "cta" | "glass";
  size?: "xl" | "lg" | "sm";
  arrow?: boolean;
  className?: string;
}) {
  return (
    <Link href={href} className={cn("group/cta", buttonVariants({ variant, size }), className)}>
      {children}
      {arrow && (
        <ArrowRight
          aria-hidden
          className="transition-transform duration-200 group-hover/cta:translate-x-0.5"
        />
      )}
    </Link>
  );
}
