"use client";

import React from "react";
import { Clock, AlertTriangle, AlertCircle, CheckCircle2 } from "lucide-react";

export interface DeadlineChipProps {
  deadlineDate?: string; // YYYY-MM-DD
  daysRemaining?: number;
  showIcon?: boolean;
}

export function DeadlineChip({
  deadlineDate = "2026-11-30",
  daysRemaining = 35,
  showIcon = true,
}: DeadlineChipProps) {
  // If daysRemaining is not passed, compute from date
  let days = daysRemaining;
  if (deadlineDate && daysRemaining === undefined) {
    const diff = new Date(deadlineDate).getTime() - new Date().getTime();
    days = Math.ceil(diff / (1000 * 60 * 60 * 24));
  }

  let badgeClass = "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200";
  let icon = <Clock className="w-3.5 h-3.5" />;
  let label = `${days} days left`;

  if (days < 0) {
    badgeClass = "bg-slate-100 dark:bg-slate-800/80 text-slate-500 line-through border-slate-300 dark:border-slate-700";
    label = "Expired (Historical)";
    icon = <AlertCircle className="w-3.5 h-3.5 text-slate-400" />;
  } else if (days <= 10) {
    badgeClass = "bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-800 animate-pulse";
    label = `${days}d left • Critical`;
    icon = <AlertCircle className="w-3.5 h-3.5 text-rose-500" />;
  } else if (days <= 30) {
    badgeClass = "bg-amber-50 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-800";
    label = `${days}d left • Closing Soon`;
    icon = <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />;
  } else {
    badgeClass = "bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800";
    label = `${days} days left`;
    icon = <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />;
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border shadow-2xs ${badgeClass}`}
      title={`Deadline: ${deadlineDate}`}
    >
      {showIcon && icon}
      <span>{label}</span>
    </span>
  );
}
