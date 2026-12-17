"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { isPageChangeClick } from "@/lib/routeProgress";

const SAFETY_MS = 15000;

/**
 * Thin loading line at the top while the app changes page. The App Router has
 * no navigation events, so it starts on a click on an internal link and ends
 * when the address changes (history.pushState / replaceState or the back button).
 */
export function RouteProgress() {
  const pathname = usePathname();
  const [width, setWidth] = useState(0);
  const [visible, setVisible] = useState(false);
  const growTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const safetyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const active = useRef(false);

  useEffect(() => {
    const clearTimers = () => {
      if (growTimer.current) clearInterval(growTimer.current);
      if (hideTimer.current) clearTimeout(hideTimer.current);
      if (safetyTimer.current) clearTimeout(safetyTimer.current);
      growTimer.current = hideTimer.current = safetyTimer.current = null;
    };

    const finish = () => {
      if (!active.current) return;
      active.current = false;
      clearTimers();
      setWidth(100);
      hideTimer.current = setTimeout(() => {
        setVisible(false);
        setWidth(0);
      }, 250);
    };

    const start = () => {
      if (active.current) return;
      active.current = true;
      clearTimers();
      setVisible(true);
      setWidth(8);
      // Slows down as it nears the end, so it never looks finished before it is.
      growTimer.current = setInterval(() => {
        setWidth((w) => (w < 90 ? w + (90 - w) * 0.08 : w));
      }, 200);
      safetyTimer.current = setTimeout(finish, SAFETY_MS);
    };

    const onClick = (event: MouseEvent) => {
      const anchor = (event.target as Element | null)?.closest?.("a");
      if (!anchor) return;
      const go = isPageChangeClick(
        event,
        {
          href: anchor.getAttribute("href") ?? "",
          target: anchor.getAttribute("target") ?? "",
          download: anchor.hasAttribute("download"),
        },
        { origin: location.origin, pathname: location.pathname, search: location.search },
      );
      if (go) start();
    };

    // Next calls history.pushState while React is committing (inside an insertion effect), where state must not
    // be set: the line is closed right after, not during the call.
    const finishSoon = () => queueMicrotask(finish);
    const { pushState, replaceState } = history;
    history.pushState = function (...args) {
      const result = pushState.apply(this, args);
      finishSoon();
      return result;
    };
    history.replaceState = function (...args) {
      const result = replaceState.apply(this, args);
      finishSoon();
      return result;
    };

    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", finish);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", finish);
      history.pushState = pushState;
      history.replaceState = replaceState;
      clearTimers();
    };
  }, []);

  // The new page is in: close the line (covers navigations that skip pushState).
  useEffect(() => {
    if (active.current) {
      active.current = false;
      if (growTimer.current) clearInterval(growTimer.current);
      if (safetyTimer.current) clearTimeout(safetyTimer.current);
      setWidth(100);
      hideTimer.current = setTimeout(() => {
        setVisible(false);
        setWidth(0);
      }, 250);
    }
  }, [pathname]);

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-0.5"
      style={{ opacity: visible ? 1 : 0, transition: "opacity 200ms ease" }}
    >
      <div
        className="h-full bg-brand shadow-[0_0_8px_var(--brand)]"
        style={{ width: `${width}%`, transition: "width 200ms ease-out" }}
      />
    </div>
  );
}
