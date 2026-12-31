"use client";

import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useWorkspace } from "@/app/dashboard/WorkspaceContext";
import { rawReason } from "@/app/components/FeedbackBanner";
import { saveTimeEntry } from "@/lib/time-entries";

export type TimerState = {
  clientId: string | null;
  clientName: string | null;
  taskId: string | null;
  taskTitle: string | null;
  isRunning: boolean;
  startedAt: number | null;
  accumulatedMs: number;
};

type StoredTimerState = TimerState & {
  // Legacy fields from the previous timer storage format.
  running?: boolean;
  elapsed?: number;
};

const EMPTY: TimerState = {
  clientId: null,
  clientName: null,
  taskId: null,
  taskTitle: null,
  isRunning: false,
  startedAt: null,
  accumulatedMs: 0,
};

export function formatClock(total: number): string {
  const safe = Number.isFinite(total) ? Math.max(0, Math.floor(total)) : 0;
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function storageKey(workspaceId: string): string {
  return `lm_timer_${workspaceId}`;
}

function normalizeStored(raw: string): TimerState {
  const data = JSON.parse(raw) as Partial<StoredTimerState>;
  const accumulatedMs =
    typeof data.accumulatedMs === "number" &&
    Number.isFinite(data.accumulatedMs)
      ? Math.max(0, data.accumulatedMs)
      : typeof data.elapsed === "number" && Number.isFinite(data.elapsed)
        ? Math.max(0, data.elapsed) * 1000
        : 0;

  // Never resume a stored active segment on load: time spent away from the
  // page must not be added to the timer. A stored timer always restores paused.
  return {
    clientId: typeof data.clientId === "string" ? data.clientId : null,
    clientName: typeof data.clientName === "string" ? data.clientName : null,
    taskId: typeof data.taskId === "string" ? data.taskId : null,
    taskTitle: typeof data.taskTitle === "string" ? data.taskTitle : null,
    isRunning: false,
    startedAt: null,
    accumulatedMs,
  };
}

function foldActiveSegment(current: TimerState, atMs: number): TimerState {
  if (!current.isRunning || current.startedAt === null) return current;
  const extra = Math.max(0, atMs - current.startedAt);
  return {
    ...current,
    accumulatedMs: current.accumulatedMs + extra,
    startedAt: null,
  };
}

function writeStoredTimer(
  workspaceId: string,
  state: TimerState,
  forcePaused = false,
): void {
  try {
    const active = !forcePaused && state.isRunning && state.startedAt !== null;
    window.localStorage.setItem(
      storageKey(workspaceId),
      JSON.stringify({
        clientId: state.clientId,
        clientName: state.clientName,
        taskId: state.taskId,
        taskTitle: state.taskTitle,
        isRunning: active,
        startedAt: active ? state.startedAt : null,
        accumulatedMs: state.accumulatedMs,
      }),
    );
  } catch {
    /* storage can be unavailable; the timer still works for this session */
  }
}

export type TimerSaveFeedback =
  | { kind: "success"; durationSeconds: number; at: number }
  | { kind: "error"; raw: string; at: number }
  | null;

type TimerContextValue = TimerState & {
  workspaceId: string;
  hydrated: boolean;
  running: boolean;
  elapsedMs: number;
  elapsed: number;
  formatted: string;
  saveFeedback: TimerSaveFeedback;
  clearSaveFeedback: () => void;
  toggle: () => void;
  reset: () => void;
  selectClient: (
    clientId: string | null,
    clientName: string | null,
    taskId?: string | null,
    taskTitle?: string | null,
  ) => void;
};

const TimerContext = createContext<TimerContextValue | null>(null);

export function TimerProvider({ children }: { children: React.ReactNode }) {
  const { activeWorkspace } = useWorkspace();
  const workspaceId = activeWorkspace?.id ?? "";
  const [state, setState] = useState<TimerState>(EMPTY);
  const [hydratedFor, setHydratedFor] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [saveFeedback, setSaveFeedback] = useState<TimerSaveFeedback>(null);
  // Accumulated ms already written to time_entries for this timer session.
  const savedMsRef = useRef(0);

  const stateRef = useRef(state);
  stateRef.current = state;
  const workspaceIdRef = useRef(workspaceId);
  workspaceIdRef.current = workspaceId;
  const hydratedRef = useRef<string | null>(null);
  hydratedRef.current = hydratedFor;

  useEffect(() => {
    if (!workspaceId) {
      setState(EMPTY);
      savedMsRef.current = 0;
      setHydratedFor("");
      return;
    }

    try {
      const raw = window.localStorage.getItem(storageKey(workspaceId));
      const stored = raw ? normalizeStored(raw) : EMPTY;
      setState(stored);
      savedMsRef.current = stored.accumulatedMs;
    } catch {
      setState(EMPTY);
      savedMsRef.current = 0;
    }
    setHydratedFor(workspaceId);
  }, [workspaceId]);

  useEffect(() => {
    if (!workspaceId || hydratedFor !== workspaceId) return;
    writeStoredTimer(workspaceId, state);
  }, [hydratedFor, state, workspaceId]);

  useEffect(() => {
    if (!state.isRunning || state.startedAt === null) return;
    const refresh = () => setNow(Date.now());
    refresh();
    const interval = window.setInterval(refresh, 1000);
    return () => window.clearInterval(interval);
  }, [state.isRunning, state.startedAt]);

  const elapsedMs =
    state.isRunning && state.startedAt !== null
      ? state.accumulatedMs + Math.max(0, now - state.startedAt)
      : state.accumulatedMs;
  const elapsed = Math.max(0, Math.floor(elapsedMs / 1000));

  const persistElapsed = useCallback(
    async (
      accumulatedMsValue: number,
      clientId: string | null,
      taskId: string | null,
    ) => {
      if (!workspaceId || !clientId) return;
      const unsavedMs = accumulatedMsValue - savedMsRef.current;
      if (unsavedMs < 1000) return;
      const durationSeconds = Math.round(unsavedMs / 1000);
      if (durationSeconds <= 0) return;
      const endedAtMs = Date.now();
      const previousSavedMs = savedMsRef.current;
      savedMsRef.current = accumulatedMsValue;
      try {
        const saved = await saveTimeEntry({
          workspaceId,
          clientId,
          taskId,
          startedAt: new Date(endedAtMs - durationSeconds * 1000).toISOString(),
          endedAt: new Date(endedAtMs).toISOString(),
          durationSeconds,
        });
        if (!saved) throw new Error("Time entry was not saved.");
        setSaveFeedback({ kind: "success", durationSeconds, at: Date.now() });
      } catch (error) {
        if (savedMsRef.current === accumulatedMsValue) {
          savedMsRef.current = previousSavedMs;
        }
        setSaveFeedback({ kind: "error", raw: rawReason(error), at: Date.now() });
      }
    },
    [workspaceId],
  );
  const persistElapsedRef = useRef(persistElapsed);
  persistElapsedRef.current = persistElapsed;

  useEffect(() => {
    function handleVisibilityChange() {
      const timeNow = Date.now();
      const current = stateRef.current;

      if (document.visibilityState === "visible") {
        if (!current.isRunning || current.startedAt !== null) return;
        const next = { ...current, startedAt: timeNow };
        stateRef.current = next;
        setState(next);
        setNow(timeNow);
        return;
      }

      if (!current.isRunning || current.startedAt === null) return;
      const next = foldActiveSegment(current, timeNow);
      stateRef.current = next;
      setState(next);
      setNow(timeNow);
    }

    function handlePageHide() {
      if (
        !workspaceIdRef.current ||
        hydratedRef.current !== workspaceIdRef.current
      ) {
        return;
      }
      const timeNow = Date.now();
      const current = stateRef.current;
      const paused: TimerState = {
        ...foldActiveSegment(current, timeNow),
        isRunning: false,
        startedAt: null,
      };
      stateRef.current = paused;
      setState(paused);
      setNow(timeNow);

      if (!workspaceIdRef.current) return;
      writeStoredTimer(workspaceIdRef.current, paused, true);
      void persistElapsedRef.current(
        paused.accumulatedMs,
        paused.clientId,
        paused.taskId,
      );
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("pagehide", handlePageHide);

    if (document.visibilityState !== "visible") {
      handleVisibilityChange();
    }

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pagehide", handlePageHide);

      // Flush only after this workspace's timer has hydrated, then leave the
      // stored timer paused so a reload or navigation cannot add away time.
      if (
        !workspaceIdRef.current ||
        hydratedRef.current !== workspaceIdRef.current
      ) {
        return;
      }
      const current = stateRef.current;
      const paused: TimerState = {
        ...foldActiveSegment(current, Date.now()),
        isRunning: false,
        startedAt: null,
      };
      stateRef.current = paused;
      writeStoredTimer(workspaceIdRef.current, paused, true);
      void persistElapsedRef.current(
        paused.accumulatedMs,
        paused.clientId,
        paused.taskId,
      );
    };
  }, []);

  const toggle = useCallback(() => {
    const timeNow = Date.now();
    if (state.isRunning) {
      const extra =
        state.startedAt !== null ? Math.max(0, timeNow - state.startedAt) : 0;
      const totalMs = state.accumulatedMs + extra;
      void persistElapsed(totalMs, state.clientId, state.taskId);
      setState({
        ...state,
        accumulatedMs: totalMs,
        isRunning: false,
        startedAt: null,
      });
      return;
    }
    setSaveFeedback(null);
    setState({
      ...state,
      isRunning: true,
      startedAt: document.visibilityState === "visible" ? timeNow : null,
    });
  }, [state, persistElapsed]);

  const reset = useCallback(() => {
    void persistElapsed(elapsedMs, state.clientId, state.taskId);
    savedMsRef.current = 0;
    setState((current) => ({
      ...current,
      accumulatedMs: 0,
      isRunning: false,
      startedAt: null,
    }));
  }, [elapsedMs, state.clientId, state.taskId, persistElapsed]);

  const clearSaveFeedback = useCallback(() => setSaveFeedback(null), []);

  const selectClient = useCallback(
    (
      clientId: string | null,
      clientName: string | null,
      taskId: string | null = null,
      taskTitle: string | null = null,
    ) => {
      savedMsRef.current = 0;
      setSaveFeedback(null);
      setState((current) =>
        current.clientId === clientId && current.taskId === taskId
          ? current
          : {
              clientId,
              clientName,
              taskId,
              taskTitle,
              accumulatedMs: 0,
              isRunning: false,
              startedAt: null,
            },
      );
    },
    [],
  );

  const value = useMemo<TimerContextValue>(
    () => ({
      ...state,
      workspaceId,
      hydrated: hydratedFor === workspaceId,
      running: state.isRunning,
      elapsedMs,
      elapsed,
      formatted: formatClock(elapsed),
      saveFeedback,
      clearSaveFeedback,
      toggle,
      reset,
      selectClient,
    }),
    [
      state,
      workspaceId,
      hydratedFor,
      elapsedMs,
      elapsed,
      saveFeedback,
      clearSaveFeedback,
      toggle,
      reset,
      selectClient,
    ],
  );

  return createElement(TimerContext.Provider, { value }, children);
}

export function useTimer(): TimerContextValue {
  const context = useContext(TimerContext);
  if (!context) {
    throw new Error("useTimer must be used inside TimerProvider");
  }
  return context;
}

// Kept as an alias for older call sites; the shared timer lives in TimerProvider.
export function useClientTimer(_workspaceId?: string): TimerContextValue {
  return useTimer();
}
