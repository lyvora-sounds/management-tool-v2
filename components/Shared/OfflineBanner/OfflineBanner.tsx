"use client";

import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";
import { useTranslations } from "next-intl";

/** Says it once, at the top, when the connection is gone (and briefly when it is back); nothing the person typed is touched. */
export function OfflineBanner() {
  const t = useTranslations("feedback");
  const [state, setState] = useState<"online" | "offline" | "back">("online");

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const goOffline = () => setState("offline");
    const goOnline = () => {
      setState("back");
      timer = setTimeout(() => setState("online"), 3000);
    };
    if (!navigator.onLine) goOffline();
    window.addEventListener("offline", goOffline);
    window.addEventListener("online", goOnline);
    return () => {
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("online", goOnline);
      clearTimeout(timer);
    };
  }, []);

  if (state === "online") return null;
  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="offline-banner"
      className="flex items-center justify-center gap-2 border-b bg-muted px-4 py-2 text-sm text-foreground"
    >
      <WifiOff size={14} aria-hidden />
      {state === "offline" ? t("offline") : t("backOnline")}
    </div>
  );
}
