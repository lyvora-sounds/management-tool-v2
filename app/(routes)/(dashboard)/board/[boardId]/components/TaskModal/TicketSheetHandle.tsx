"use client";

import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { useTranslations } from "next-intl";
import { SHEET_HEIGHTS, settleSheet, stepHeight, type SheetHeight } from "@/lib/ticketSheet";

/**
 * The grip at the top of the ticket when it is a bottom sheet on a phone. A drag moves the sheet and snaps it to a
 * height (or closes it); the same states are reachable with the arrow keys, Home and End, so a drag is never the only
 * way. It is a slider for assistive technology: the value is the height, and its text says which.
 */
export function TicketSheetHandle({
  height,
  onHeightChange,
  onClose,
  onDrag,
}: {
  height: SheetHeight;
  onHeightChange: (next: SheetHeight) => void;
  onClose: () => void;
  /** The distance dragged so far (positive = down) while the finger is down, and null when it is lifted. */
  onDrag: (offset: number | null) => void;
}) {
  const t = useTranslations("task");
  const start = useRef<{ y: number; at: number; lastY: number; lastAt: number } | null>(null);
  const names: Record<SheetHeight, string> = { peek: t("sheetPeek"), half: t("sheetHalf"), full: t("sheetFull") };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // The pointer is already gone (or not capturable): the drag still works while the finger stays on the grip.
    }
    start.current = { y: event.clientY, at: event.timeStamp, lastY: event.clientY, lastAt: event.timeStamp };
    onDrag(0);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const s = start.current;
    if (!s) return;
    s.lastY = event.clientY;
    s.lastAt = event.timeStamp;
    onDrag(event.clientY - s.y);
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const s = start.current;
    start.current = null;
    if (!s) return;
    const dy = event.clientY - s.y;
    const elapsed = Math.max(event.timeStamp - s.lastAt, 1);
    // Speed over the last moments of the drag, so a hesitation in the middle does not count as a flick.
    const velocity = (event.clientY - s.lastY) / elapsed;
    onDrag(null);
    const result = settleSheet(height, dy, Math.abs(dy) < 4 ? 0 : velocity, window.innerHeight);
    if (result === "close") onClose();
    else if (result !== height) onHeightChange(result);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowUp") onHeightChange(stepHeight(height, 1));
    else if (event.key === "ArrowDown") onHeightChange(stepHeight(height, -1));
    else if (event.key === "Home") onHeightChange("peek");
    else if (event.key === "End") onHeightChange("full");
    else return;
    event.preventDefault();
  };

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={t("sheetResize")}
      aria-orientation="vertical"
      aria-valuemin={0}
      aria-valuemax={SHEET_HEIGHTS.length - 1}
      aria-valuenow={SHEET_HEIGHTS.indexOf(height)}
      aria-valuetext={names[height]}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        start.current = null;
        onDrag(null);
      }}
      onKeyDown={onKeyDown}
      className="hidden h-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-t-2xl bg-muted/50 outline-none focus-visible:ring-2 focus-visible:ring-ring max-sm:pointer-coarse:flex"
    >
      <span aria-hidden className="h-1.5 w-10 rounded-full bg-muted-foreground/40" />
    </div>
  );
}
