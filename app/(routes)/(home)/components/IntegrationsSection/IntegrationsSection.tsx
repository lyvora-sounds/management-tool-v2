"use client";

import { Bot, CalendarDays, GitBranch, Hash, Mail, MessagesSquare, Sparkles, Terminal } from "lucide-react";
import { useTranslations } from "next-intl";
import { KikiLogo } from "@/components/Shared/KikiLogo/KikiLogo";
import { SectionHeading } from "@/components/Shared/Marketing/SectionHeading";
import { Reveal } from "@/components/Shared/Reveal/Reveal";
import { BRAND_COLORS, BRAND_LOGOS, type Brand } from "@/lib/brandLogos";
import { cn } from "@/lib/utils";

type Node = { name: string; Icon: React.ElementType; tint: string; email?: boolean; brand?: Brand };
const LEFT: Node[] = [
  { name: "Slack", brand: "slack", Icon: Hash, tint: "text-fuchsia-500 dark:text-fuchsia-300 bg-fuchsia-500/10 border-fuchsia-400/30" },
  { name: "Discord", brand: "discord", Icon: MessagesSquare, tint: "text-indigo-500 dark:text-indigo-300 bg-indigo-500/10 border-indigo-400/30" },
  { name: "Google Calendar", brand: "googleCalendar", Icon: CalendarDays, tint: "text-sky-600 dark:text-sky-300 bg-sky-500/10 border-sky-400/30" },
  { name: "GitHub", brand: "github", Icon: GitBranch, tint: "text-foreground bg-foreground/5 border-foreground/20" },
];
const RIGHT: Node[] = [
  { name: "ChatGPT", brand: "chatgpt", Icon: Bot, tint: "text-emerald-600 dark:text-emerald-300 bg-emerald-500/10 border-emerald-400/30" },
  { name: "Claude", brand: "claude", Icon: Sparkles, tint: "text-orange-600 dark:text-orange-300 bg-orange-500/10 border-orange-400/30" },
  { name: "Grok Build", brand: "grokBuild", Icon: Terminal, tint: "text-violet-600 dark:text-violet-300 bg-violet-500/10 border-violet-400/30" },
  { name: "", Icon: Mail, tint: "text-pink-600 dark:text-pink-300 bg-pink-500/10 border-pink-400/30", email: true },
];

// The four rows are of equal height, so a node sits at 12.5, 37.5, 62.5 and 87.5 % of the height. The lines
// start and end behind the nodes, which are drawn on top, so they need not match their widths exactly.
const ROW_Y = [50, 150, 250, 350];

function NodePill({ node, side, label }: { node: Node; side: "left" | "right"; label: string }) {
  const logo = node.brand ? BRAND_LOGOS[node.brand] : undefined;
  return (
    <div className={cn("flex items-center", side === "left" ? "justify-start" : "justify-end")}>
      <div className="z-10 flex items-center gap-2.5 rounded-2xl border border-foreground/10 bg-card/90 p-2 shadow-lg backdrop-blur sm:pr-4">
        <span className={cn("flex size-9 items-center justify-center rounded-xl border", node.tint, logo && "border-foreground/10 bg-background")}>
          {logo ? (
            // The file is drawn as a mask so one unaltered SVG takes the owner's colour, or the text colour in dark mode.
            <span
              aria-hidden
              className="size-5 bg-foreground"
              style={{
                backgroundColor: node.brand ? BRAND_COLORS[node.brand] : undefined,
                maskImage: `url(${logo})`,
                WebkitMaskImage: `url(${logo})`,
                maskSize: "contain",
                WebkitMaskSize: "contain",
                maskRepeat: "no-repeat",
                WebkitMaskRepeat: "no-repeat",
                maskPosition: "center",
                WebkitMaskPosition: "center",
              }}
            />
          ) : (
            <node.Icon size={17} aria-hidden />
          )}
        </span>
        <span className="hidden text-sm font-medium sm:block">{label}</span>
      </div>
    </div>
  );
}

/** Kiki in the middle and the tools it talks to around it, joined by lines with a light running along each. */
export function IntegrationsSection() {
  const t = useTranslations("landing");

  return (
    <Reveal position="bottom" className="mx-auto max-w-5xl px-4 py-24 sm:px-8">
      <SectionHeading eyebrow={t("integrationsEyebrow")} title={t("integrationsHeading")} subtitle={t("integrationsSubtitle")} />

      <div className="relative mx-auto mt-14 h-[22rem] max-w-3xl sm:h-[26rem]">
        <svg aria-hidden viewBox="0 0 1000 400" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 size-full">
          {[...LEFT.map((_, row) => ({ row, side: "left" as const })), ...RIGHT.map((_, row) => ({ row, side: "right" as const }))].map(({ row, side }) => {
            const y = ROW_Y[row];
            const startX = side === "left" ? 90 : 910;
            const endX = 500;
            const d = `M ${startX} ${y} C ${startX + (side === "left" ? 220 : -220)} ${y}, ${endX + (side === "left" ? -200 : 200)} 200, ${endX} 200`;
            return (
              <g key={`${side}-${row}`}>
                <path d={d} fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" className="text-foreground/15" />
                <path
                  d={d}
                  pathLength={100}
                  fill="none"
                  stroke="#8b5cf6"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                  className="mk-beam"
                  style={{ animationDelay: `${((row * 2 + (side === "left" ? 0 : 1)) % 8) * -0.4}s` }}
                />
              </g>
            );
          })}
        </svg>

        <div className="absolute inset-0 grid grid-cols-[auto_1fr_auto] items-stretch">
          <div className="grid grid-rows-4">
            {LEFT.map((node) => (
              <NodePill key={node.name} node={node} side="left" label={node.name} />
            ))}
          </div>
          <div className="flex items-center justify-center">
            <div className="relative z-10 flex size-20 items-center justify-center rounded-3xl border border-violet-400/40 bg-card shadow-lg sm:size-24">
              <KikiLogo size={40} />
              <span aria-hidden className="absolute inset-0 -z-10 animate-ping rounded-3xl bg-violet-500/20 [animation-duration:3s]" />
            </div>
          </div>
          <div className="grid grid-rows-4">
            {RIGHT.map((node) => (
              <NodePill key={node.name || "email"} node={node} side="right" label={node.email ? t("integrationsEmail") : node.name} />
            ))}
          </div>
        </div>
      </div>

      <p className="mx-auto mt-10 max-w-2xl text-center text-xs leading-relaxed text-muted-foreground">{t("integrationsLegal")}</p>
    </Reveal>
  );
}
