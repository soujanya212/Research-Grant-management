"use client";

import React from "react";
import { FolderSearch, Plus, Sparkles } from "lucide-react";

export interface EmptyStateProps {
  title?: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
}

export function EmptyState({
  title = "No Grant Proposals Found",
  description = "No active research proposals matching this department or funding call filter. Start a new intake with the AI Coordinator.",
  actionLabel = "Start Grant Intake",
  onAction,
  icon,
}: EmptyStateProps) {
  return (
    <div className="w-full py-12 px-6 rounded-3xl glass-card text-center flex flex-col items-center justify-center border border-dashed border-slate-200 dark:border-slate-800 relative overflow-hidden">
      {/* Ambient background glow */}
      <div className="w-36 h-36 rounded-full bg-indigo-500/10 dark:bg-cyan-500/10 blur-3xl absolute -top-10 pointer-events-none" />

      {/* Graphic Icon */}
      <div className="w-16 h-16 rounded-2xl bg-indigo-50 dark:bg-indigo-950/80 border border-indigo-200/80 dark:border-indigo-800 flex items-center justify-center text-indigo-600 dark:text-cyan-400 mb-4 shadow-sm">
        {icon || <FolderSearch className="w-8 h-8" />}
      </div>

      <h4 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white mb-1.5">
        {title}
      </h4>

      <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto mb-6 leading-relaxed">
        {description}
      </p>

      {actionLabel && (
        <button
          onClick={onAction}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl brand-gradient text-white text-xs sm:text-sm font-bold shadow-md hover:shadow-glow-indigo transition-all hover:scale-[1.02] active:scale-[0.98]"
        >
          <Sparkles className="w-4 h-4 text-cyan-200" />
          <span>{actionLabel}</span>
        </button>
      )}
    </div>
  );
}
