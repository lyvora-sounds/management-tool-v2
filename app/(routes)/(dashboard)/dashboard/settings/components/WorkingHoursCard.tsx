"use client";

import { useEffect, useMemo, useState } from "react";
import { Clock, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DEFAULT_WORKING_HOURS,
  WEEKDAY_KEYS,
  fetchWorkingHours,
  saveWorkingHours,
  type WeekdayKey,
  type WorkingHoursSchedule,
} from "@/lib/calendar/workingHours";

const COMMON_TIME_ZONES = [
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Mexico_City",
  "America/Bogota",
  "America/Sao_Paulo",
  "Europe/London",
  "Europe/Madrid",
  "Europe/Paris",
  "Europe/Berlin",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Manila",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
];

function browserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export function WorkingHoursCard() {
  const t = useTranslations("availability");
  const tWeekdays = useTranslations("weekdays");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [timeZone, setTimeZone] = useState<string>(() => browserTimeZone());
  const [schedule, setSchedule] = useState<WorkingHoursSchedule>(DEFAULT_WORKING_HOURS);

  useEffect(() => {
    let active = true;
    fetchWorkingHours().then((res) => {
      if (!active) return;
      if (res) {
        if (res.timeZone && res.timeZone !== "UTC") {
          setTimeZone(res.timeZone);
        } else if (res.workingHours) {
          setTimeZone(res.timeZone || "UTC");
        }
        if (res.workingHours) {
          setSchedule(res.workingHours);
        }
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const timeZones = useMemo(() => {
    const detected = browserTimeZone();
    const set = new Set<string>([detected, timeZone, ...COMMON_TIME_ZONES]);
    return [...set].filter(Boolean);
  }, [timeZone]);

  const tzItems = useMemo(
    () => Object.fromEntries(timeZones.map((tz) => [tz, tz])),
    [timeZones],
  );

  const updateDay = (
    day: WeekdayKey,
    patch: Partial<WorkingHoursSchedule[WeekdayKey]>,
  ) => {
    setSchedule((prev) => ({
      ...prev,
      [day]: { ...prev[day], ...patch },
    }));
  };

  const handleSave = async () => {
    const normalized: WorkingHoursSchedule = { ...schedule };
    for (const key of WEEKDAY_KEYS) {
      const day = schedule[key];
      if (day.enabled) {
        if (!day.start || !day.end || day.start >= day.end) {
          toast.error(t("workingHoursInvalidRange"));
          return;
        }
      } else {
        normalized[key] = {
          enabled: false,
          start: day.start || DEFAULT_WORKING_HOURS[key].start,
          end: day.end || DEFAULT_WORKING_HOURS[key].end,
        };
      }
    }
    setSaving(true);
    try {
      const res = await saveWorkingHours({ timeZone, workingHours: normalized });
      if (!res.ok) {
        toast.error(res.error || t("workingHoursSaveError"));
        return;
      }
      toast.success(t("workingHoursSaved"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-4 rounded-lg border p-4">
      <div className="flex items-center gap-2">
        <Clock className="h-4 w-4 text-muted-foreground" />
        <h3 className="font-semibold text-sm">{t("workingHoursTitle")}</h3>
      </div>
      <p className="text-xs text-muted-foreground">{t("workingHoursHint")}</p>

      {loading ? (
        <div className="flex items-center gap-2 text-xs text-muted-foreground py-2">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          <span>{t("loading")}</span>
        </div>
      ) : (
        <>
          <div className="space-y-1.5 max-w-xs">
            <Label className="text-xs">{t("timeZone")}</Label>
            <Select
              items={tzItems}
              value={timeZone}
              onValueChange={(val) => val && setTimeZone(val)}
            >
              <SelectTrigger className="h-8 text-xs w-full bg-background">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {timeZones.map((tz) => (
                  <SelectItem key={tz} value={tz} className="text-xs">
                    {tz}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            {WEEKDAY_KEYS.map((dayKey) => {
              const day = schedule[dayKey];
              return (
                <div
                  key={dayKey}
                  className="flex flex-wrap items-center gap-3 rounded-md border px-3 py-2"
                >
                  <label className="flex items-center gap-2 min-w-24 cursor-pointer">
                    <Checkbox
                      checked={day.enabled}
                      onCheckedChange={(checked) =>
                        updateDay(dayKey, { enabled: Boolean(checked) })
                      }
                    />
                    <span className="text-xs font-medium capitalize">{tWeekdays(dayKey)}</span>
                  </label>
                  {day.enabled ? (
                    <div className="flex items-center gap-2">
                      <Input
                        type="time"
                        value={day.start}
                        onChange={(e) => updateDay(dayKey, { start: e.target.value })}
                        className="h-7 text-xs w-28 bg-background"
                      />
                      <span className="text-xs text-muted-foreground">–</span>
                      <Input
                        type="time"
                        value={day.end}
                        onChange={(e) => updateDay(dayKey, { end: e.target.value })}
                        className="h-7 text-xs w-28 bg-background"
                      />
                    </div>
                  ) : (
                    <span className="text-xs text-muted-foreground">{t("workingHoursDayOff")}</span>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              onClick={() => void handleSave()}
              disabled={saving}
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{t("workingHoursSave")}</span>
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
