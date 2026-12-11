"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { Spinner } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

type Tone = "pending" | "success" | "error";
export type ToastInput = { title: string; description?: string; tone?: Tone; href?: string; hrefLabel?: string };
type ToastItem = ToastInput & { id: number; tone: Tone };

type ToastApi = {
  push: (toast: ToastInput) => number;
  update: (id: number, toast: ToastInput) => void;
  dismiss: (id: number) => void;
};

const ToastContext = createContext<ToastApi | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const counter = useRef(0);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: number) => {
    setItems((list) => list.filter((t) => t.id !== id));
    const timer = timers.current.get(id);
    if (timer) clearTimeout(timer);
    timers.current.delete(id);
  }, []);

  const schedule = useCallback(
    (id: number, tone: Tone) => {
      const existing = timers.current.get(id);
      if (existing) clearTimeout(existing);
      if (tone !== "pending") timers.current.set(id, setTimeout(() => dismiss(id), tone === "error" ? 7000 : 5000));
    },
    [dismiss],
  );

  const push = useCallback(
    (toast: ToastInput) => {
      const id = ++counter.current;
      const tone = toast.tone ?? "success";
      setItems((list) => [...list.slice(-3), { ...toast, id, tone }]);
      schedule(id, tone);
      return id;
    },
    [schedule],
  );

  const update = useCallback(
    (id: number, toast: ToastInput) => {
      const tone = toast.tone ?? "success";
      setItems((list) => list.map((t) => (t.id === id ? { ...toast, id, tone } : t)));
      schedule(id, tone);
    },
    [schedule],
  );

  const api = useMemo(() => ({ push, update, dismiss }), [push, update, dismiss]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex flex-col items-center gap-2 p-4 sm:items-end sm:p-6"
      >
        {items.map((t) => (
          <div
            key={t.id}
            role="status"
            className="pointer-events-auto flex w-full max-w-sm animate-toast-in items-start gap-3 rounded-2xl border border-line bg-surface p-4 shadow-pop"
          >
            <span
              className={cn(
                "mt-0.5 grid size-6 shrink-0 place-items-center rounded-full",
                t.tone === "pending" && "bg-accent-soft text-accent",
                t.tone === "success" && "bg-up/10 text-up",
                t.tone === "error" && "bg-down/10 text-down",
              )}
            >
              {t.tone === "pending" ? (
                <Spinner className="size-3.5" />
              ) : t.tone === "success" ? (
                <svg viewBox="0 0 16 16" className="size-3.5" fill="none" aria-hidden>
                  <path d="M3.5 8.5l3 3 6-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              ) : (
                <svg viewBox="0 0 16 16" className="size-3.5" fill="none" aria-hidden>
                  <path d="M8 4.5v4.5M8 11.5v.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              )}
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[15px] font-medium">{t.title}</div>
              {t.description && <div className="mt-0.5 text-sm leading-snug text-graphite">{t.description}</div>}
              {t.href && (
                <a href={t.href} target="_blank" rel="noreferrer" className="mt-1.5 inline-block text-sm font-medium text-accent hover:underline">
                  {t.hrefLabel ?? "View transaction"}
                </a>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              className="-m-1 rounded-full p-1 text-mist hover:bg-wash hover:text-ink"
              aria-label="Dismiss"
            >
              <svg viewBox="0 0 16 16" className="size-4" fill="none" aria-hidden>
                <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}
