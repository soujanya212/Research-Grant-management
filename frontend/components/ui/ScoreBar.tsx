"use client";

import React from "react";

export interface ScoreBreakdown {
  semantic: number; // 0.0 - 0.5
  eligibility: number; // 0.0 - 0.2
  deadline: number; // 0.0 - 0.15
  historical: number; // 0.0 - 0.15
}

export interface ScoreBarProps {
  score?: number; // total 0.0 - 1.0
  breakdown?: ScoreBreakdown;
  label?: string;
  showBreakdownPills?: boolean;
}

export function ScoreBar({
  score = 0.92,
  breakdown = { semantic: 0.46, eligibility: 0.20, deadline: 0.13, historical: 0.13 },
  label = "Funding Match Score",
  showBreakdownPills = true,
}: ScoreBarProps) {
  const percentage = Math.round(score * 100);

  // Breakdown percentages of total width (out of 100%)
  const semPct = Math.round((breakdown.semantic / 0.5) * 50);
  const eligPct = Math.round((breakdown.eligibility / 0.2) * 20);
  const deadPct = Math.round((breakdown.deadline / 0.15) * 15);
  const histPct = Math.round((breakdown.historical / 0.15) * 15);

  return (
    <div className="w-full space-y-2">
      <div className="flex items-center justify-between text-xs font-semibold">
        <span className="text-slate-600 dark:text-slate-400">{label}</span>
        <span className="font-display font-bold text-sm text-indigo-600 dark:text-cyan-400">
          {percentage}% Fit
        </span>
      </div>

      {/* Multi-Segment Stacked Progress Bar */}
      <div className="h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden flex gap-0.5 p-0.5">
        <div
          style={{ width: `${semPct}%` }}
          className="h-full bg-indigo-600 dark:bg-indigo-500 rounded-l-full transition-all duration-500"
          title={`Semantic Relevance: ${(breakdown.semantic * 100).toFixed(0)}% (Weight 50%)`}
        />
        <div
          style={{ width: `${eligPct}%` }}
          className="h-full bg-cyan-500 dark:bg-cyan-400 transition-all duration-500"
          title={`Eligibility Fit: ${(breakdown.eligibility * 100).toFixed(0)}% (Weight 20%)`}
        />
        <div
          style={{ width: `${deadPct}%` }}
          className="h-full bg-amber-500 dark:bg-amber-400 transition-all duration-500"
          title={`Deadline Window: ${(breakdown.deadline * 100).toFixed(0)}% (Weight 15%)`}
        />
        <div
          style={{ width: `${histPct}%` }}
          className="h-full bg-emerald-500 dark:bg-emerald-400 rounded-r-full transition-all duration-500"
          title={`Historical Success Track: ${(breakdown.historical * 100).toFixed(0)}% (Weight 15%)`}
        />
      </div>

      {/* Legend & Breakdown Pills */}
      {showBreakdownPills && (
        <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-slate-500 dark:text-slate-400">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-indigo-600" />
            Semantic (50%)
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-cyan-500" />
            Eligibility (20%)
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-amber-500" />
            Deadline (15%)
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            Track Record (15%)
          </span>
        </div>
      )}
    </div>
  );
}
