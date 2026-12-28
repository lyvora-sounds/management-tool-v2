import { apiFetch } from "@/lib/apiClient";
import { requestIdOf, takeFailedRequestId } from "@/lib/requestId";
import { queryString } from "./observabilityDashboard";
import type { StateTransitionHistoryEntry, TransitionHistoryPage } from "./storyPoints";

export class ObservabilityRequestError extends Error {
  constructor(
    readonly status: number,
    readonly requestId: string | null,
    readonly detail: string | null = null,
  ) {
    super(detail ?? `Request failed with ${status}`);
  }
}

/** Calls the API and reads JSON. A failure keeps its request ID so the dashboard can show it in place. */
export async function requestJson<T>(path: string, init: RequestInit = {}, fetchImpl: typeof apiFetch = apiFetch): Promise<T> {
  let response: Response;
  try {
    response = await fetchImpl(path, init);
  } catch (error) {
    if (init.signal?.aborted) throw error;
    takeFailedRequestId();
    throw new ObservabilityRequestError(0, requestIdOf(error));
  }
  if (!response.ok) {
    takeFailedRequestId();
    let detail: string | null = null;
    try {
      const body = (await response.json()) as { message?: unknown };
      if (typeof body.message === "string") detail = body.message;
    } catch {
      // Not JSON.
    }
    throw new ObservabilityRequestError(response.status, requestIdOf(response), detail);
  }
  try {
    return (await response.json()) as T;
  } catch (error) {
    if (init.signal?.aborted) throw error;
    throw new ObservabilityRequestError(response.status, requestIdOf(response));
  }
}

export const DRILL_PAGE_SIZE = 500;
export const DRILL_MAX_PAGES = 6;

/** Reads transitions for a drill-down, up to a cap. */
export async function readDrillHistory(
  boardId: string,
  filters: Record<string, string | undefined>,
  signal: AbortSignal,
): Promise<{ rows: StateTransitionHistoryEntry[]; truncated: boolean }> {
  const rows: StateTransitionHistoryEntry[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < DRILL_MAX_PAGES; page++) {
    const qs = queryString({ ...filters, limit: DRILL_PAGE_SIZE, cursor: cursor ?? undefined });
    const data: TransitionHistoryPage = await requestJson(`/api/boards/${boardId}/state-history?${qs}`, { signal });
    rows.push(...(data.transitions ?? []));
    cursor = data.nextCursor ?? null;
    if (!cursor) return { rows, truncated: false };
  }
  return { rows, truncated: true };
}
