"use client";

import React from "react";

export interface ComplianceRingProps {
  passed: number;
  total: number;
  size?: number; // px diameter
  strokeWidth?: number;
  label?: string;
}

export function ComplianceRing({
  passed = 12,
  total = 12,
  size = 110,
  strokeWidth = 9,
  label = "Statutory Checklist",
}: ComplianceRingProps) {
  const percentage = total > 0 ? Math.round((passed / total) * 100) : 0;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (percentage / 100) * circumference;

  let strokeColor = "#10b981"; // emerald
  let badgeColor = "text-emerald-600 dark:text-emerald-400";
  if (percentage < 70) {
    strokeColor = "#f43f5e"; // rose
    badgeColor = "text-rose-600 dark:text-rose-400";
  } else if (percentage < 100) {
    strokeColor = "#f59e0b"; // amber
    badgeColor = "text-amber-600 dark:text-amber-400";
  }

  return (
    <div className="flex flex-col items-center justify-center text-center p-3">
      <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="transform -rotate-90">
          {/* Background track circle */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="currentColor"
            strokeWidth={strokeWidth}
            className="text-slate-100 dark:text-slate-800"
            fill="transparent"
          />
          {/* Progress circle */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            fill="transparent"
            className="transition-all duration-1000 ease-out"
          />
        </svg>

        {/* Center Text */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className={`font-display text-xl font-bold tracking-tight ${badgeColor}`}>
            {percentage}%
          </span>
          <span className="text-[10px] font-semibold text-slate-400">
            {passed}/{total}
          </span>
        </div>
      </div>

      {label && (
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 mt-2">
          {label}
        </span>
      )}
    </div>
  );
}
