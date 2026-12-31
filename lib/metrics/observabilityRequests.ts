import { apiFetch } from "@/lib/apiClient";
import { requestIdOf, takeFailedRequestId } from "@/lib/requestId";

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
