"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { toast, Toaster } from "sonner";
import { takeFailedRequestId } from "@/lib/requestId";

/** The app's toasts. An error toast raised right after a failed API call also shows that call's request ID. */
export function RequestIdToaster() {
  const t = useTranslations("feedback");
  const label = useRef(t);
  useEffect(() => {
    label.current = t;
  }, [t]);

  useEffect(() => {
    const showError = toast.error;
    toast.error = (message, options) => {
      const requestId = takeFailedRequestId();
      if (!requestId || options?.description) return showError(message, options);
      return showError(message, {
        ...options,
        description: <span className="font-mono break-all">{label.current("requestId", { id: requestId })}</span>,
      });
    };
    return () => {
      toast.error = showError;
    };
  }, []);

  return <Toaster richColors closeButton position="bottom-right" />;
}
