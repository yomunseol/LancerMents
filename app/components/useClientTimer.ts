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
  const startedAt =
    typeof data.startedAt === "number" && Number.isFinite(data.startedAt)
      ? data.startedAt
      : null;
  const isRunning =
    typeof data.isRunning === "boolean"
      ? data.isRunning
      : Boolean(data.running);
  const accumulatedMs =
    typeof data.accumulatedMs === "number" &&
    Number.isFinite(data.accumulatedMs)
      ? Math.max(0, data.accumulatedMs)
      : typeof data.elapsed === "number" && Number.isFinite(data.elapsed)
        ? Math.max(0, data.elapsed) * 1000
        : 0;

  return {
    clientId: typeof data.clientId === "string" ? data.clientId : null,
    clientName: typeof data.clientName === "string" ? data.clientName : null,
    taskId: typeof data.taskId === "string" ? data.taskId : null,
    taskTitle: typeof data.taskTitle === "string" ? data.taskTitle : null,
    isRunning: isRunning && startedAt !== null,
    startedAt: isRunning && startedAt !== null ? startedAt : null,
    accumulatedMs,
  };
}

type TimerContextValue = TimerState & {
  workspaceId: string;
  hydrated: boolean;
  running: boolean;
  elapsedMs: number;
  elapsed: number;
  formatted: string;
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
  // Accumulated ms already written to time_entries for this timer session.
  const savedMsRef = useRef(0);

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
    try {
      window.localStorage.setItem(
        storageKey(workspaceId),
        JSON.stringify({
          clientId: state.clientId,
          clientName: state.clientName,
          taskId: state.taskId,
          taskTitle: state.taskTitle,
          isRunning: state.isRunning,
          startedAt: state.startedAt,
          accumulatedMs: state.accumulatedMs,
        }),
      );
    } catch {
      /* storage can be unavailable; the timer still works for this session */
    }
  }, [hydratedFor, state, workspaceId]);

  useEffect(() => {
    if (!state.isRunning || state.startedAt === null) return;
    const refresh = () => setNow(Date.now());
    refresh();
    const interval = window.setInterval(refresh, 1000);
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [state.isRunning, state.startedAt]);

  const elapsedMs =
    state.isRunning && state.startedAt !== null
      ? state.accumulatedMs + Math.max(0, now - state.startedAt)
      : state.accumulatedMs;
  const elapsed = Math.max(0, Math.floor(elapsedMs / 1000));

  const persistElapsed = useCallback(
    (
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
      savedMsRef.current = accumulatedMsValue;
      void saveTimeEntry({
        workspaceId,
        clientId,
        taskId,
        startedAt: new Date(endedAtMs - durationSeconds * 1000).toISOString(),
        endedAt: new Date(endedAtMs).toISOString(),
        durationSeconds,
      }).catch(() => undefined);
    },
    [workspaceId],
  );

  const toggle = useCallback(() => {
    const timeNow = Date.now();
    if (state.isRunning && state.startedAt !== null) {
      const extra = Math.max(0, timeNow - state.startedAt);
      const totalMs = state.accumulatedMs + extra;
      persistElapsed(totalMs, state.clientId, state.taskId);
      setState({
        ...state,
        accumulatedMs: totalMs,
        isRunning: false,
        startedAt: null,
      });
      return;
    }
    setState({
      ...state,
      isRunning: true,
      startedAt: timeNow,
    });
  }, [state, persistElapsed]);

  const reset = useCallback(() => {
    persistElapsed(elapsedMs, state.clientId, state.taskId);
    savedMsRef.current = 0;
    setState((current) => ({
      ...current,
      accumulatedMs: 0,
      isRunning: false,
      startedAt: null,
    }));
  }, [elapsedMs, state.clientId, state.taskId, persistElapsed]);

  const selectClient = useCallback(
    (
      clientId: string | null,
      clientName: string | null,
      taskId: string | null = null,
      taskTitle: string | null = null,
    ) => {
      savedMsRef.current = 0;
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
