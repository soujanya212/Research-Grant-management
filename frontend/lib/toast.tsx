"use client";

import React, { createContext, useContext, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, AlertTriangle, AlertCircle, Info, X } from "lucide-react";

export type ToastType = "success" | "error" | "warning" | "info";

export interface ToastItem {
  id: string;
  type: ToastType;
  title: string;
  message?: string;
  duration?: number;
}

export type ToastCallable = {
  (opts: { type?: ToastType; title: string; message?: string; duration?: number }): void;
  (title: string, message?: string): void;
  success: (title: string, message?: string) => void;
  error: (title: string, message?: string) => void;
  warning: (title: string, message?: string) => void;
  info: (title: string, message?: string) => void;
};

interface ToastContextType {
  toasts: ToastItem[];
  addToast: (toast: Omit<ToastItem, "id">) => void;
  removeToast: (id: string) => void;
  toast: ToastCallable;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const addToast = (t: Omit<ToastItem, "id">) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
    const newToast: ToastItem = { ...t, id };
    setToasts((prev) => [...prev, newToast]);

    const duration = t.duration || 4500;
    setTimeout(() => {
      removeToast(id);
    }, duration);
  };

  const toastFn: any = (optsOrTitle: any, maybeMsg?: string) => {
    if (typeof optsOrTitle === "string") {
      addToast({ type: "info", title: optsOrTitle, message: maybeMsg });
    } else if (optsOrTitle && typeof optsOrTitle === "object") {
      addToast({
        type: optsOrTitle.type || "info",
        title: optsOrTitle.title || "",
        message: optsOrTitle.message,
        duration: optsOrTitle.duration,
      });
    }
  };
  toastFn.success = (title: string, message?: string) => addToast({ type: "success", title, message });
  toastFn.error = (title: string, message?: string) => addToast({ type: "error", title, message });
  toastFn.warning = (title: string, message?: string) => addToast({ type: "warning", title, message });
  toastFn.info = (title: string, message?: string) => addToast({ type: "info", title, message });

  return (
    <ToastContext.Provider value={{ toasts, addToast, removeToast, toast: toastFn }}>
      {children}
      <div className="fixed bottom-5 right-5 z-[9999] flex flex-col gap-2.5 max-w-md w-full pointer-events-none p-4">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 20, scale: 0.95 }}
              transition={{ duration: 0.2 }}
              className="pointer-events-auto flex items-start gap-3 p-4 rounded-xl border glass-panel shadow-xl overflow-hidden relative"
            >
              <div className="mt-0.5 shrink-0">
                {t.type === "success" && <CheckCircle2 className="w-5 h-5 text-emerald-500" />}
                {t.type === "error" && <AlertCircle className="w-5 h-5 text-rose-500" />}
                {t.type === "warning" && <AlertTriangle className="w-5 h-5 text-amber-500" />}
                {t.type === "info" && <Info className="w-5 h-5 text-cyan-500" />}
              </div>
              <div className="flex-1 min-w-0 pr-2">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t.title}</p>
                {t.message && (
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">{t.message}</p>
                )}
              </div>
              <button
                onClick={() => removeToast(t.id)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors p-1"
                aria-label="Close toast"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
}
