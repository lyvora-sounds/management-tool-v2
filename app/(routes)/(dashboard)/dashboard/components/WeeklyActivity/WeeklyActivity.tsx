"use client";

import { useTranslations } from "next-intl";
import { PANEL, SectionLabel } from "../SectionLabel";
import { WeeklyActivityProps } from "./WeeklyActivity.types";

const WEEKDAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;

export function WeeklyActivity({ days }: WeeklyActivityProps) {
  const t = useTranslations("dashboard");
  const tDays = useTranslations("weekdays");
  const max = Math.max(...days.map((d) => d.count), 0);
  const total = days.reduce((acc, d) => acc + d.count, 0);

  return (
    <section className={PANEL}>
      <SectionLabel aside={t("completedCount", { count: total })}>{t("weeklyActivity")}</SectionLabel>

      <div className="flex items-end gap-2">
        {days.map((day, i) => {
          const date = new Date(day.date + "T12:00:00");
          const dayName = tDays(WEEKDAY_KEYS[date.getDay() === 0 ? 6 : date.getDay() - 1]);
          const isToday = i === days.length - 1;

          return (
            <div
              key={day.date}
              className="flex flex-col items-center gap-1.5 flex-1"
            >
              {/* Barra */}
              <div
                className="w-full flex flex-col justify-end"
                style={{ height: 48 }}
              >
                <div
                  title={t("completedShort", { count: day.count })}
                  className={`w-full rounded-sm transition-all ${day.count === 0 ? "h-1 bg-muted" : isToday ? "bg-brand" : "bg-brand/45"}`}
                  style={
                    day.count > 0
                      ? {
                          height: `${Math.max(8, Math.round((day.count / Math.max(max, 1)) * 48))}px`,
                        }
                      : undefined
                  }
                />
              </div>

              {/* Número */}
              <span
                className={`text-xs tabular-nums font-medium ${day.count > 0 ? "text-foreground" : "text-muted-foreground"}`}
              >
                {day.count > 0 ? day.count : "·"}
              </span>

              {/* Día */}
              <span
                className={`text-xs ${isToday ? "text-brand font-semibold" : "text-muted-foreground"}`}
              >
                {dayName}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
