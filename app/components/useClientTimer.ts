"use client";

import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useWorkspace } from "@/app/dashboard/WorkspaceContext";

export type TimerState = {
  clientId: string | null;
  clientName: string | null;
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
  selectClient: (clientId: string | null, clientName: string | null) => void;
};

const TimerContext = createContext<TimerContextValue | null>(null);

export function TimerProvider({ children }: { children: React.ReactNode }) {
  const { activeWorkspace } = useWorkspace();
  const workspaceId = activeWorkspace?.id ?? "";
  const [state, setState] = useState<TimerState>(EMPTY);
  const [hydratedFor, setHydratedFor] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!workspaceId) {
      setState(EMPTY);
      setHydratedFor("");
      return;
    }

    try {
      const raw = window.localStorage.getItem(storageKey(workspaceId));
      setState(raw ? normalizeStored(raw) : EMPTY);
    } catch {
      setState(EMPTY);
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

  const toggle = useCallback(() => {
    setState((current) => {
      const timeNow = Date.now();
      if (current.isRunning && current.startedAt !== null) {
        const extra = Math.max(0, timeNow - current.startedAt);
        return {
          ...current,
          accumulatedMs: current.accumulatedMs + extra,
          isRunning: false,
          startedAt: null,
        };
      }
      return {
        ...current,
        isRunning: true,
        startedAt: timeNow,
      };
    });
  }, []);

  const reset = useCallback(() => {
    setState((current) => ({
      ...current,
      accumulatedMs: 0,
      isRunning: false,
      startedAt: null,
    }));
  }, []);

  const selectClient = useCallback(
    (clientId: string | null, clientName: string | null) => {
      setState((current) =>
        current.clientId === clientId
          ? current
          : {
              clientId,
              clientName,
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
