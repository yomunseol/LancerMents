"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";

export type ThreadRequest = { threadId: string; nonce: number };

type CollabDockValue = {
  threadRequest: ThreadRequest | null;
  openThread: (threadId: string) => void;
  ackThread: (nonce: number) => void;
};

const CollabDockContext = createContext<CollabDockValue | null>(null);

export function CollabDockProvider({ children }: { children: React.ReactNode }) {
  const [threadRequest, setThreadRequest] = useState<ThreadRequest | null>(null);
  const nonceRef = useRef(0);

  const openThread = useCallback((threadId: string) => {
    nonceRef.current += 1;
    setThreadRequest({ threadId, nonce: nonceRef.current });
  }, []);

  const ackThread = useCallback((nonce: number) => {
    setThreadRequest((current) => (current?.nonce === nonce ? null : current));
  }, []);

  const value = useMemo<CollabDockValue>(
    () => ({ threadRequest, openThread, ackThread }),
    [threadRequest, openThread, ackThread],
  );

  return (
    <CollabDockContext.Provider value={value}>
      {children}
    </CollabDockContext.Provider>
  );
}

export function useCollabDock(): CollabDockValue {
  const context = useContext(CollabDockContext);
  if (!context) {
    throw new Error("useCollabDock must be used inside CollabDockProvider");
  }
  return context;
}
