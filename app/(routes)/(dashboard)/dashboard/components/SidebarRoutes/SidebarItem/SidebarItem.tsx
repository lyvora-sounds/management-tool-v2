"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { SidebarItemsProps } from "./SidebarItem.types"
import { cn } from "@/lib/utils"

type Props = {
  item: SidebarItemsProps
}

export function SidebarItem({ item }: Props) {
  const pathname = usePathname()
  const isActive = pathname === item.href

  return (
    <Link
      href={item.href}
      title={item.label}
      aria-label={item.label}
      aria-current={isActive ? "page" : undefined}
      className={cn(
        "flex h-10 items-center gap-3 overflow-hidden whitespace-nowrap rounded-xl px-[9px] text-sm font-medium transition-colors",
        isActive
          ? "bg-violet-500/10 text-violet-700 dark:text-violet-300"
          : "text-muted-foreground hover:bg-muted hover:text-foreground"
      )}
    >
      <span className="shrink-0">{item.icon}</span>
      <span className="transition-opacity duration-150 group-data-[collapsible=icon]:opacity-0">{item.label}</span>
    </Link>
  )
}
