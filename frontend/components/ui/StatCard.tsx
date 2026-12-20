"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

export interface StatCardProps {
  label: string;
  value: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  change?: number; // e.g. 18.4 for +18.4%
  changePeriod?: string; // e.g. "YoY"
  sparklineData?: number[];
  icon?: React.ReactNode;
  variant?: "default" | "indigo" | "cyan" | "emerald";
}

export function StatCard({
  label,
  value,
  prefix = "",
  suffix = "",
  decimals = 0,
  change,
  changePeriod = "YoY",
  sparklineData = [12, 18, 15, 25, 22, 32, 28, 42, 38, 55],
  icon,
  variant = "default",
}: StatCardProps) {
  const [displayValue, setDisplayValue] = useState(0);

  // Smooth numeric counter animation
  useEffect(() => {
    let startTimestamp: number | null = null;
    const duration = 1200; // ms
    const step = (timestamp: number) => {
      if (!startTimestamp) startTimestamp = timestamp;
      const progress = Math.min((timestamp - startTimestamp) / duration, 1);
      // Ease out cubic
      const easedProgress = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(easedProgress * value);
      if (progress < 1) {
        window.requestAnimationFrame(step);
      } else {
        setDisplayValue(value);
      }
    };
    window.requestAnimationFrame(step);
  }, [value]);

  // Generate SVG path for sparkline
  const min = Math.min(...sparklineData);
  const max = Math.max(...sparklineData);
  const range = max - min || 1;
  const width = 120;
  const height = 40;

  const points = sparklineData.map((d, i) => {
    const x = (i / (sparklineData.length - 1)) * width;
    const y = height - ((d - min) / range) * (height - 8) - 4;
    return `${x},${y}`;
  });
  const pathD = `M ${points.join(" L ")}`;
  const areaD = `${pathD} L ${width},${height} L 0,${height} Z`;

  const isPositive = (change ?? 0) > 0;
  const isNegative = (change ?? 0) < 0;

  return (
    <div
      className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 shadow-xs hover:border-[#138F91]/50 hover:shadow-sm transition-all duration-150 relative flex flex-col justify-between"
    >
      {/* Top Header: Label & Icon */}
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
          {label}
        </span>
        {icon && (
          <div className="p-2 rounded-lg bg-[#F0FDFA] dark:bg-slate-800 text-[#138F91] dark:text-teal-400 border border-[#CCFBF1] dark:border-slate-700">
            {icon}
          </div>
        )}
      </div>

      {/* Middle: Numeric Value & Counter */}
      <div className="flex items-baseline justify-between gap-2 my-1">
        <h3 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#142B55] dark:text-white">
          {prefix}
          {displayValue.toLocaleString("en-IN", {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals,
          })}
          {suffix}
        </h3>

        {/* Mini Sparkline SVG in Teal Accent */}
        <div className="w-24 h-10 shrink-0">
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full overflow-visible">
            <defs>
              <linearGradient id={`sparkline-grad-${label}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#138F91" stopOpacity="0.25" />
                <stop offset="100%" stopColor="#138F91" stopOpacity="0.0" />
              </linearGradient>
            </defs>
            <path d={areaD} fill={`url(#sparkline-grad-${label})`} />
            <path d={pathD} fill="none" stroke="#138F91" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      </div>

      {/* Bottom: Change pill & context */}
      <div className="flex items-center gap-2 mt-3 pt-3 border-t border-[#E2E8F0] dark:border-slate-800 text-xs">
        {change !== undefined && (
          <span
            className={`inline-flex items-center gap-1 font-semibold px-2 py-0.5 rounded-full ${
              isPositive
                ? "bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]"
                : isNegative
                ? "bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]"
                : "bg-[#F1F5F9] text-[#334155] border border-[#CBD5E1]"
            }`}
          >
            {isPositive && <TrendingUp className="w-3 h-3" />}
            {isNegative && <TrendingDown className="w-3 h-3" />}
            {!isPositive && !isNegative && <Minus className="w-3 h-3" />}
            {isPositive ? `+${change}%` : `${change}%`}
          </span>
        )}
        <span className="text-[#64748B] dark:text-slate-500 font-medium">vs prior period ({changePeriod})</span>
      </div>
    </div>
  );
}
