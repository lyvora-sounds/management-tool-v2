"use client";

import { useEffect } from "react";
import { ErrorState } from "@/components/Shared/ErrorState/ErrorState";

export default function RootError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // Only the kind of failure, never what the page carried.
    console.error("page error", error.name, error.digest);
  }, [error]);
  return <ErrorState reference={error.digest} onRetry={reset} />;
}
