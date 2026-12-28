"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { HISTORY_PAGE_SIZE } from "@/lib/metrics/observabilityDashboard";
import { ObservabilityRequestError, requestJson } from "@/lib/metrics/observabilityRequests";

export type LoadError = { status: number; requestId: string | null; detail?: string | null };

export function loadErrorOf(error: unknown): LoadError {
  return error instanceof ObservabilityRequestError
    ? { status: error.status, requestId: error.requestId, detail: error.detail }
    : { status: 0, requestId: null };
}

type ResourceState<T> = { key: string | null; path: string | null; data: T | null; error: LoadError | null; loadedAt: number | null };

/**
 * Loads one resource. A new path or `revision` cancels the call in flight, and the previous data stays visible
 * until the new answer arrives. A null path loads nothing.
 */
export function useResource<T>(path: string | null, revision = 0) {
  const [attempt, setAttempt] = useState(0);
  const key = path === null ? null : `${revision}:${attempt}:${path}`;
  const [state, setState] = useState<ResourceState<T>>({ key: null, path: null, data: null, error: null, loadedAt: null });

  useEffect(() => {
    if (path === null || key === null) return;
    const controller = new AbortController();
    requestJson<T>(path, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setState({ key, path, data, error: null, loadedAt: Date.now() });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setState((prev) => ({ ...prev, key, error: loadErrorOf(error) }));
      });
    return () => controller.abort();
  }, [path, key]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  const settled = key !== null && state.key === key;
  return {
    data: state.data,
    /** The path `data` came from. */
    dataPath: state.path,
    error: settled ? state.error : null,
    loading: key !== null && !settled,
    loadedAt: state.loadedAt,
    retry,
  };
}

type PageInfo = { nextCursor?: string | null; hasMore?: boolean; total?: number };

type HistoryState<R> = {
  key: string | null;
  rows: R[];
  nextCursor: string | null;
  hasMore: boolean;
  total: number | null;
  error: LoadError | null;
  loadedAt: number | null;
  more: "idle" | "loading" | LoadError;
};

const pagePath = (base: string, cursor?: string | null) =>
  `${base}${base.endsWith("?") || base.endsWith("&") ? "" : "&"}limit=${HISTORY_PAGE_SIZE}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`;

/** A cursor-paginated history. `base` is the path with its filters; null pauses loading and keeps what was read. */
export function useHistory<P extends PageInfo, R extends { id: string }>(
  base: string | null,
  rowsOf: (page: P) => R[] | undefined,
  revision = 0,
) {
  const [attempt, setAttempt] = useState(0);
  const key = base === null ? null : `${revision}:${attempt}:${base}`;
  const [state, setState] = useState<HistoryState<R>>({
    key: null, rows: [], nextCursor: null, hasMore: false, total: null, error: null, loadedAt: null, more: "idle",
  });
  const moreController = useRef<AbortController | null>(null);
  const loadedKey = useRef<string | null>(null);

  useEffect(() => {
    if (base === null || key === null) return;
    const controller = new AbortController();
    if (loadedKey.current !== key) {
      requestJson<P>(pagePath(base), { signal: controller.signal })
        .then((page) => {
          if (controller.signal.aborted) return;
          loadedKey.current = key;
          setState({
            key,
            rows: rowsOf(page) ?? [],
            nextCursor: page.nextCursor ?? null,
            hasMore: Boolean(page.nextCursor) && page.hasMore !== false,
            total: typeof page.total === "number" ? page.total : null,
            error: null,
            loadedAt: Date.now(),
            more: "idle",
          });
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) return;
          loadedKey.current = null;
          setState((prev) => ({ ...prev, key, error: loadErrorOf(error), more: "idle" }));
        });
    }
    return () => {
      controller.abort();
      if (moreController.current) {
        moreController.current.abort();
        moreController.current = null;
        setState((prev) => ({ ...prev, more: "idle" }));
      }
    };
  }, [base, key, rowsOf]);

  const loadMore = useCallback(() => {
    if (base === null || key === null || state.key !== key || !state.nextCursor || moreController.current) return;
    const controller = new AbortController();
    moreController.current = controller;
    setState((prev) => ({ ...prev, more: "loading" }));
    requestJson<P>(pagePath(base, state.nextCursor), { signal: controller.signal })
      .then((page) => {
        if (controller.signal.aborted) return;
        moreController.current = null;
        setState((prev) => {
          if (prev.key !== key) return prev;
          const seen = new Set(prev.rows.map((r) => r.id));
          return {
            ...prev,
            rows: [...prev.rows, ...(rowsOf(page) ?? []).filter((r) => !seen.has(r.id))],
            nextCursor: page.nextCursor ?? null,
            hasMore: Boolean(page.nextCursor) && page.hasMore !== false,
            total: typeof page.total === "number" ? page.total : prev.total,
            more: "idle",
          };
        });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        moreController.current = null;
        setState((prev) => (prev.key === key ? { ...prev, more: loadErrorOf(error) } : prev));
      });
  }, [base, key, rowsOf, state.key, state.nextCursor]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  const settled = key !== null && state.key === key;
  return {
    ...state,
    error: settled ? state.error : null,
    loading: key !== null && !settled,
    loadMore,
    retry,
  };
}
