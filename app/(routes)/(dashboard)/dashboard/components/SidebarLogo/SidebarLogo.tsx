"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useMotionValue, useReducedMotion, useSpring } from "motion/react";
import { FoldingBrand } from "@/components/Shared/KikiLogo/NavbarBrand";
import { KikiWordmark } from "@/components/Shared/KikiLogo/KikiWordmark";
import { KikiLogo } from "@/components/Shared/KikiLogo/KikiLogo";
import { useSidebar } from "@/components/ui/sidebar";

/** The name as the public navbar draws it: "kiki" with the sidebar open, folding into the mark when it closes to icons. */
export function SidebarLogo() {
  const reduce = useReducedMotion();
  const { state, isMobile } = useSidebar();
  const collapsed = state === "collapsed" && !isMobile;
  const target = useMotionValue(collapsed ? 1 : 0);
  const progress = useSpring(target, { stiffness: 170, damping: 26, mass: 0.6 });

  useEffect(() => {
    target.set(collapsed ? 1 : 0);
  }, [collapsed, target]);

  return (
    <Link href="/" aria-label="Kiki" className="flex h-8 items-center overflow-hidden rounded-lg px-[9px]">
      {reduce ? collapsed ? <KikiLogo size={22} /> : <KikiWordmark height={22} /> : <FoldingBrand progress={progress} />}
    </Link>
  );
}
