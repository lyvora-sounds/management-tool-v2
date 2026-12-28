import type { ApiSchemas } from "@/lib/api/types";
import { apiFetch } from "@/lib/apiClient";
import {
  auditFilters,
  metricsFilters,
  transitionFilters,
  type DateWindow,
  type ObservabilityFilters,
} from "./observabilityDashboard";
import { requestJson } from "./observabilityRequests";

export type ObservabilityExport = ApiSchemas["ObservabilityExport"];
export type ExportManifest = ApiSchemas["ObservabilityExportManifest"];

/**
 * The body of `POST /v1/boards/:boardId/observability/export`. CSV exports the log on screen with its filters; the
 * ISO bundle covers the whole range with the delivery filters.
 */
export function exportBody(kind: "csv" | "bundle", filters: ObservabilityFilters, window: DateWindow, canManage: boolean) {
  if (kind === "bundle") return { format: "json", dataset: "bundle", ...metricsFilters(filters, window) };
  if (canManage && filters.section === "audit" && filters.tab === "security") {
    return { format: "csv", dataset: "audit-logs", ...auditFilters(filters, window) };
  }
  const transitions =
    filters.section === "audit"
      ? transitionFilters(filters, window)
      : { ...(window.startDate ? { startDate: window.startDate } : {}), ...(window.endDate ? { endDate: window.endDate } : {}) };
  return { format: "csv", dataset: "transitions", ...transitions };
}

export function requestObservabilityExport(boardId: string, body: ReturnType<typeof exportBody>, signal?: AbortSignal) {
  return requestJson<ObservabilityExport>(
    `/api/boards/${boardId}/observability/export`,
    { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal },
    apiFetch,
  );
}

export function manifestFilename(filename: string): string {
  return `${filename.replace(/\.[^.]+$/, "")}.manifest.json`;
}

export function downloadFile(filename: string, content: string, mimeType: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
