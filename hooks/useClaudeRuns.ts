"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/apiClient";
import { CLAUDE_FILES_EVENT, CLAUDE_RUN_EVENT, isRunActive, type ClaudeRun } from "@/lib/claudeAgent";

const POLL_MS = 3_000;
/** After something asks for Claude (a comment, assigning it) the run takes a moment to exist: look for it this long. */
const WATCH_FOR_MS = 60_000;
// A run is marked finished a little before its files and pull request are saved: read it again after that.
const SETTLE_MS = [4_000, 15_000];

/**
 * The ticket's Claude runs, kept fresh while one is going: reading them is what brings a run up to date. `onChange` is called
 * when a run ends, or while one is awaited, because Claude may have left a comment instead (why it could not start).
 */
export function useClaudeRuns(taskId: string, enabled: boolean, onChange: () => void) {
  const [state, setState] = useState<{ taskId: string; runs: ClaudeRun[] }>({ taskId, runs: [] });
  const [watching, setWatching] = useState(false);
  const runs = state.taskId === taskId ? state.runs : [];
  const active = runs.find((run) => isRunActive(run.status)) ?? null;
  const notify = useRef(onChange);
  useEffect(() => {
    notify.current = onChange;
  });

  const load = useCallback(async () => {
    try {
      const response = await apiFetch(`/api/tasks/${taskId}/claude-runs`, { cache: "no-store" });
      if (!response.ok) return;
      const data = (await response.json()) as { runs?: ClaudeRun[] };
      if (Array.isArray(data.runs)) setState({ taskId, runs: data.runs });
    } catch {
      /* the next tick asks again */
    }
  }, [taskId]);

  useEffect(() => {
    if (!enabled) return;
    const first = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(first);
  }, [enabled, load]);

  useEffect(() => {
    if (!enabled) return;
    const onAsked = () => setWatching(true);
    window.addEventListener(CLAUDE_RUN_EVENT, onAsked);
    return () => window.removeEventListener(CLAUDE_RUN_EVENT, onAsked);
  }, [enabled]);

  // Kept outside the polling effect: its cleanup is what schedules these.
  const settling = useRef<number[]>([]);
  useEffect(() => () => settling.current.forEach((timer) => window.clearTimeout(timer)), [taskId]);

  // New files mean the ticket's attachments changed.
  const fileCount = runs.reduce((sum, run) => sum + (run.files?.length ?? 0), 0);
  useEffect(() => {
    if (fileCount > 0) window.dispatchEvent(new Event(CLAUDE_FILES_EVENT));
  }, [fileCount]);

  const activeId = active?.id ?? null;
  useEffect(() => {
    if (!activeId) return;
    const timer = window.setInterval(() => void load(), POLL_MS);
    return () => {
      window.clearInterval(timer);
      notify.current();
      settling.current = SETTLE_MS.map((delay) =>
        window.setTimeout(() => {
          void load();
          notify.current();
        }, delay),
      );
    };
  }, [activeId, load]);

  useEffect(() => {
    if (!watching || activeId) return;
    const timer = window.setInterval(() => {
      void load();
      notify.current();
    }, POLL_MS);
    const end = window.setTimeout(() => setWatching(false), WATCH_FOR_MS);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(end);
      // The run showed up: nothing left to wait for.
      setWatching(false);
    };
  }, [watching, activeId, load]);

  return { runs, active, reload: load };
}
