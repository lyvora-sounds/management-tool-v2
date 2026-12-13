"use client";

import { Bell, CheckCircle2, Circle, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { tasks } from "../BentoSection/BentoSection.data";

const AVATARS = ["bg-violet-500", "bg-sky-500", "bg-pink-500", "bg-amber-500", "bg-emerald-500"] as const;
const BARS = [40, 65, 50, 85, 60, 95, 72] as const;

function Tile({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("rounded-2xl border border-foreground/15 bg-card p-4 shadow-xl", className)}>{children}</div>;
}

function Ticket({ index }: { index: number }) {
  const t = useTranslations("bentoDemo");
  const task = tasks[index % tasks.length];
  return (
    <Tile>
      <div className="flex items-start gap-2">
        {task.done ? <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-500" /> : <Circle size={15} className="mt-0.5 shrink-0 text-muted-foreground" />}
        <span className="text-sm font-medium leading-snug">{t(task.title)}</span>
      </div>
      <div className="mt-4 flex items-center justify-between">
        <span className="flex gap-1.5">
          <span className="h-2 w-10 rounded-full bg-violet-400/70" />
          <span className="h-2 w-6 rounded-full bg-sky-400/60" />
        </span>
        <span className={cn("size-5 rounded-full", AVATARS[index % AVATARS.length])} />
      </div>
    </Tile>
  );
}

function Chart() {
  return (
    <Tile className="h-36">
      <div className="flex h-full items-end gap-1.5">
        {BARS.map((height, index) => (
          <span key={index} className="flex-1 rounded-t-md bg-gradient-to-t from-violet-500 to-sky-400" style={{ height: `${height}%` }} />
        ))}
      </div>
    </Tile>
  );
}

function KikiTile() {
  const t = useTranslations("landing");
  return (
    <Tile className="border-violet-400/40">
      <div className="flex items-center gap-2.5">
        <span className="rounded-lg bg-gradient-to-br from-violet-500 to-pink-500 p-1.5 text-white">
          <Sparkles size={14} />
        </span>
        <span className="text-sm">
          <span className="block font-medium">{t("previewKikiTitle")}</span>
          <span className="text-muted-foreground">{t("previewKikiText")}</span>
        </span>
      </div>
    </Tile>
  );
}

function Notification() {
  const t = useTranslations("bentoDemo");
  return (
    <Tile>
      <div className="flex items-center gap-2.5">
        <span className="rounded-lg bg-sky-500/20 p-1.5 text-sky-500">
          <Bell size={14} />
        </span>
        <span className="text-sm font-medium">{t("notif2")}</span>
      </div>
    </Tile>
  );
}

function Team() {
  return (
    <Tile className="flex items-center justify-between">
      <span className="flex -space-x-2">
        {AVATARS.map((color) => (
          <span key={color} className={cn("size-8 rounded-full border-2 border-card", color)} />
        ))}
      </span>
      <span className="h-2 w-12 rounded-full bg-foreground/15" />
    </Tile>
  );
}

function Subtasks() {
  const t = useTranslations("bentoDemo");
  return (
    <Tile>
      <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-foreground/10">
        <div className="h-full w-2/5 rounded-full bg-violet-500" />
      </div>
      {(["sub1", "sub2", "sub3"] as const).map((key, index) => (
        <div key={key} className="flex items-center gap-2 py-1 text-xs">
          <span className={cn("size-3.5 rounded border", index === 0 ? "border-violet-500 bg-violet-500" : "border-foreground/30")} />
          {t(key)}
        </div>
      ))}
    </Tile>
  );
}

function Labels() {
  const t = useTranslations("bentoDemo");
  return (
    <Tile className="flex flex-wrap gap-2">
      {(["labelUrgent", "labelDesign", "labelDev", "labelQa"] as const).map((key, index) => (
        <span key={key} className={cn("rounded-full px-3 py-1 text-xs font-medium text-white", ["bg-pink-500", "bg-violet-500", "bg-sky-500", "bg-emerald-500"][index])}>
          {t(key)}
        </span>
      ))}
    </Tile>
  );
}

function Roadmap() {
  return (
    <Tile className="space-y-2">
      {[
        ["10%", "55%", "from-violet-500 to-violet-400"],
        ["30%", "70%", "from-sky-500 to-sky-400"],
        ["55%", "95%", "from-pink-500 to-pink-400"],
      ].map(([left, right, color]) => (
        <div key={left} className="relative h-5">
          <span className={cn("absolute inset-y-0 rounded-md bg-gradient-to-r", color)} style={{ left, right: `calc(100% - ${right})` }} />
        </div>
      ))}
    </Tile>
  );
}

function Week() {
  return (
    <Tile>
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: 14 }, (_, day) => (
          <span key={day} className={cn("h-6 rounded-md", [2, 5, 9, 12].includes(day) ? "bg-violet-500" : "bg-foreground/10")} />
        ))}
      </div>
    </Tile>
  );
}

/** Four columns of drawn tiles for the 3D marquee. Each column has a different mix, so the rows never line up. */
export function marqueeColumns(): React.ReactNode[][] {
  return [
    [<Ticket key="a1" index={0} />, <Chart key="a2" />, <KikiTile key="a3" />, <Team key="a4" />],
    [<Subtasks key="b1" />, <Ticket key="b2" index={1} />, <Roadmap key="b3" />, <Notification key="b4" />],
    [<Labels key="c1" />, <Week key="c2" />, <Ticket key="c3" index={2} />, <Chart key="c4" />],
    [<Notification key="d1" />, <Ticket key="d2" index={4} />, <Team key="d3" />, <Subtasks key="d4" />],
    [<KikiTile key="e1" />, <Week key="e2" />, <Ticket key="e3" index={5} />, <Roadmap key="e4" />],
  ];
}
