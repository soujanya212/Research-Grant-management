"use client";

import React, { useState } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceDot,
  ReferenceLine,
} from "recharts";
import { motion } from "framer-motion";
import { TrendingUp, Award, Info, Sparkles, Filter } from "lucide-react";
import { YearlyAnalyticsItem } from "@/lib/api";

interface LakhsYearAreaChartProps {
  data: YearlyAnalyticsItem[];
  loading?: boolean;
}

export function LakhsYearAreaChart({ data, loading = false }: LakhsYearAreaChartProps) {
  const [metricMode, setMetricMode] = useState<"both" | "sanctioned" | "received">("both");
  const [showSpikeDetails, setShowSpikeDetails] = useState(true);

  if (loading) {
    return (
      <div className="p-6 rounded-2xl glass-card h-[400px] flex items-center justify-center">
        <div className="animate-pulse space-y-4 w-full">
          <div className="h-6 bg-slate-200 dark:bg-slate-800 rounded w-1/4"></div>
          <div className="h-64 bg-slate-100 dark:bg-slate-800/50 rounded-xl"></div>
        </div>
      </div>
    );
  }

  // Format Y-axis ticks as INR Lakhs
  const formatYAxis = (val: number) => `₹${val}L`;

  // Custom rich tooltip
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const yearData = data.find((d) => d.academic_year === label);
      const sanctioned = payload.find((p: any) => p.dataKey === "sanctioned_lakhs")?.value ?? yearData?.sanctioned_lakhs;
      const received = payload.find((p: any) => p.dataKey === "received_lakhs")?.value ?? yearData?.received_lakhs;
      const isSpikeYear = label === "2022-23";

      return (
        <div className="p-3.5 rounded-xl bg-slate-900/95 text-slate-100 shadow-xl border border-indigo-500/30 text-xs backdrop-blur-md max-w-xs z-50">
          <div className="flex items-center justify-between font-bold text-sm mb-2 pb-1 border-b border-slate-700/60">
            <span>Academic Year {label}</span>
            <span className="text-cyan-400 font-semibold">{yearData?.project_count || 0} Grants</span>
          </div>

          <div className="space-y-1.5 mb-2">
            <div className="flex justify-between items-center text-slate-300">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 inline-block"></span>
                Sanctioned:
              </span>
              <span className="font-semibold text-white">₹{Number(sanctioned).toFixed(2)} Lakhs</span>
            </div>

            <div className="flex justify-between items-center text-slate-300">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 inline-block"></span>
                Received:
              </span>
              <span className="font-semibold text-white">₹{Number(received).toFixed(2)} Lakhs</span>
            </div>
          </div>

          {isSpikeYear && (
            <div className="mt-2 pt-2 border-t border-indigo-500/40 bg-indigo-950/60 p-2 rounded-lg text-[11px] leading-tight text-indigo-200">
              <div className="flex items-center gap-1 text-amber-300 font-semibold mb-0.5">
                <Award className="w-3.5 h-3.5" />
                <span>Historic Institutional Peak (₹635.99L)</span>
              </div>
              <p className="text-slate-300">
                Driven by <strong>MATOMAC LPWAN ASIC/SoC</strong> grant: <strong>₹500.00 Lakhs</strong> from MeitY (PI: Dr. Saroja Siddamal).
              </p>
            </div>
          )}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 shadow-xs relative overflow-hidden flex flex-col justify-between">
      {/* Card Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-[#142B55] dark:text-slate-100 flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-[#138F91]" />
              Annual Research Funding Trajectory (INR Lakhs)
            </h3>
            <span className="text-[11px] px-2 py-0.5 rounded-full font-medium bg-[#F0FDFA] text-[#0F7476] border border-[#99F6E4]">
              2016-17 → 2025-26
            </span>
          </div>
          <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
            Historical sanction trends with notable multi-crore national mission award peaks.
          </p>
        </div>

        {/* View Mode Switcher */}
        <div className="flex items-center gap-1.5 self-start sm:self-auto bg-[#F1F5F9] dark:bg-slate-800 p-1 rounded-lg text-xs font-semibold border border-[#E2E8F0] dark:border-slate-700">
          <button
            onClick={() => setMetricMode("both")}
            className={`px-2.5 py-1 rounded-md transition-colors ${
              metricMode === "both"
                ? "bg-white dark:bg-slate-700 text-[#138F91] shadow-xs font-bold"
                : "text-[#64748B] hover:text-[#142B55]"
            }`}
          >
            Sanctioned & Received
          </button>
          <button
            onClick={() => setMetricMode("sanctioned")}
            className={`px-2.5 py-1 rounded-md transition-colors ${
              metricMode === "sanctioned"
                ? "bg-white dark:bg-slate-700 text-[#142B55] shadow-xs font-bold"
                : "text-[#64748B] hover:text-[#142B55]"
            }`}
          >
            Sanctioned Only
          </button>
          <button
            onClick={() => setMetricMode("received")}
            className={`px-2.5 py-1 rounded-md transition-colors ${
              metricMode === "received"
                ? "bg-white dark:bg-slate-700 text-[#138F91] shadow-xs font-bold"
                : "text-[#64748B] hover:text-[#142B55]"
            }`}
          >
            Received Only
          </button>
        </div>
      </div>

      {/* Prominent Callout Banner for 2022-23 MATOMAC Spike */}
      {showSpikeDetails && (
        <motion.div
          initial={{ opacity: 0, y: -5 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-4 p-3 rounded-lg bg-[#F0FDFA] dark:bg-teal-950/30 border border-[#99F6E4] dark:border-teal-800 flex items-start sm:items-center justify-between gap-3 text-xs"
        >
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-[#CCFBF1] text-[#0F7476]">
              <Award className="w-5 h-5 flex-shrink-0" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-bold text-[#142B55] dark:text-slate-100 text-xs sm:text-sm">
                  2022-23 Landmark Surge: ₹635.99 Lakhs
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                  +525% YoY Growth
                </span>
              </div>
              <p className="text-[#64748B] dark:text-slate-300 text-[11px] sm:text-xs mt-0.5">
                Spurred by MeitY’s ₹500.00 Lakhs flagship sanction for{" "}
                <span className="font-semibold text-[#142B55] dark:text-teal-400">
                  "MATOMAC: Development of LPWAN ASIC/SoC"
                </span>{" "}
                awarded to ECE PI Dr. Saroja Siddamal.
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowSpikeDetails(false)}
            aria-label="Dismiss banner"
            className="text-[#64748B] hover:text-[#142B55] text-xs self-start"
          >
            ✕
          </button>
        </motion.div>
      )}

      {/* Main Area Chart */}
      <div className="w-full h-72 sm:h-80" role="img" aria-label="Area chart of research grants in INR Lakhs from 2016-17 to 2025-26">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 15, right: 15, left: 0, bottom: 5 }}>
            <defs>
              {/* Gradient for Sanctioned Lakhs: Navy */}
              <linearGradient id="sanctionedGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#142B55" stopOpacity={0.45} />
                <stop offset="95%" stopColor="#142B55" stopOpacity={0.01} />
              </linearGradient>

              {/* Gradient for Received Lakhs: Teal */}
              <linearGradient id="receivedGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#138F91" stopOpacity={0.35} />
                <stop offset="95%" stopColor="#138F91" stopOpacity={0.0} />
              </linearGradient>
            </defs>

            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="currentColor" className="text-slate-200 dark:text-slate-800" />

            <XAxis
              dataKey="academic_year"
              stroke="currentColor"
              className="text-[#64748B] text-xs"
              tickLine={false}
              axisLine={{ stroke: "rgba(148, 163, 184, 0.2)" }}
            />

            <YAxis
              tickFormatter={formatYAxis}
              stroke="currentColor"
              className="text-[#64748B] text-xs"
              tickLine={false}
              axisLine={{ stroke: "rgba(148, 163, 184, 0.2)" }}
            />

            <Tooltip content={<CustomTooltip />} />

            {/* Reference Line and Dot for the 2022-23 Spike */}
            <ReferenceLine
              x="2022-23"
              stroke="#138F91"
              strokeDasharray="4 4"
              strokeWidth={1.5}
              label={{
                value: "MATOMAC ₹500L Spike",
                position: "top",
                fill: "#138F91",
                fontSize: 11,
                fontWeight: 600,
              }}
            />

            <ReferenceDot
              x="2022-23"
              y={635.99}
              r={6}
              fill="#142B55"
              stroke="#FFFFFF"
              strokeWidth={2}
            />

            {/* Sanctioned Area */}
            {(metricMode === "both" || metricMode === "sanctioned") && (
              <Area
                type="monotone"
                dataKey="sanctioned_lakhs"
                name="Sanctioned Lakhs"
                stroke="#142B55"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#sanctionedGradient)"
              />
            )}

            {/* Received Area */}
            {(metricMode === "both" || metricMode === "received") && (
              <Area
                type="monotone"
                dataKey="received_lakhs"
                name="Received Lakhs"
                stroke="#138F91"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#receivedGradient)"
              />
            )}
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Chart Footer Legend & Quick Notes */}
      <div className="flex flex-wrap items-center justify-between gap-4 mt-3 pt-3 border-t border-slate-200/60 dark:border-slate-800/60 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-indigo-600 inline-block"></span>
            <span className="font-medium text-slate-700 dark:text-slate-300">Sanctioned INR Lakhs</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-cyan-400 inline-block"></span>
            <span className="font-medium text-slate-700 dark:text-slate-300">Received / Disbursed Lakhs</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block"></span>
            <span className="font-medium text-slate-700 dark:text-slate-300">Flagship ASIC Peak</span>
          </div>
        </div>

        <div className="text-[11px] text-slate-400 italic">
          *Note: 2017-18 audited mismatch flagged (Summary ₹66.50L vs Project Rows ₹56.50L).
        </div>
      </div>
    </div>
  );
}
