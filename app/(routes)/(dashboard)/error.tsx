"use client";

import { useEffect } from "react";
import { ErrorState } from "@/components/Shared/ErrorState/ErrorState";

// Inside the workspace the sidebar and the navbar stay: only the page is replaced.
export default function WorkspaceError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("workspace page error", error.name, error.digest);
  }, [error]);
  return <ErrorState reference={error.digest} onRetry={reset} />;
}
