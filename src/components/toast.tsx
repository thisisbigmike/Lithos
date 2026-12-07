"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Icon } from "./icon";

type ToastInput = { title: string; message?: string };
type ToastState = ToastInput & { id: number };

const ToastContext = createContext<(t: ToastInput) => void>(() => {});

export function useToast() {
  return useContext(ToastContext);
}

const DURATION_MS = 2600;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback((t: ToastInput) => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ ...t, id: Date.now() });
    timer.current = setTimeout(() => setToast(null), DURATION_MS);
  }, []);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="fixed bottom-6 left-1/2 z-[60] w-[min(420px,calc(100%-32px))] -translate-x-1/2" aria-live="polite">
        {toast && (
          <div key={toast.id} className="su-toast" role="status" style={{ maxWidth: "none" }}>
            <Icon name="circle-check" />
            <div className="su-toast-text">
              <p className="su-toast-title">{toast.title}</p>
              {toast.message && <div className="su-toast-msg">{toast.message}</div>}
            </div>
            <button type="button" className="su-toast-x" aria-label="Dismiss" onClick={() => setToast(null)}>
              <Icon name="x" size={18} />
            </button>
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}
