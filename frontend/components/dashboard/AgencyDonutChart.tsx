"use client";

import React, { useState } from "react";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
} from "recharts";
import { ShieldCheck, PieChart as PieIcon, ExternalLink } from "lucide-react";
import { AgencyAnalyticsItem } from "@/lib/api";

interface AgencyDonutChartProps {
  data: AgencyAnalyticsItem[];
  loading?: boolean;
}

export function AgencyDonutChart({ data, loading = false }: AgencyDonutChartProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  if (loading) {
    return (
      <div className="p-6 rounded-2xl glass-card h-[380px] flex items-center justify-center">
        <div className="animate-pulse space-y-4 w-full">
          <div className="h-6 bg-slate-200 dark:bg-slate-800 rounded w-1/3"></div>
          <div className="h-60 bg-slate-100 dark:bg-slate-800/50 rounded-xl"></div>
        </div>
      </div>
    );
  }

  // Calculate total sanctioned lakhs
  const totalSanctioned = data.reduce((sum, item) => sum + item.sanctioned_lakhs, 0);

  // Institutional agency color palette: Deep Navy, Teal, and cohesive tints
  const AGENCY_COLORS = [
    "#142B55", // Primary Navy
    "#138F91", // Primary Teal
    "#25529A", // Medium Navy
    "#2DD4BF", // Light Teal
    "#4D77BA", // Slate Blue
    "#0F7476", // Deep Teal
    "#8CA8D5", // Soft Navy
    "#94A3B8", // Neutral Slate
  ];

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const agency = payload[0].payload as AgencyAnalyticsItem;
      const share = totalSanctioned > 0 ? ((agency.sanctioned_lakhs / totalSanctioned) * 100).toFixed(1) : "0";

      return (
        <div className="p-3.5 rounded-xl bg-slate-900/95 text-slate-100 shadow-xl border border-indigo-500/30 text-xs backdrop-blur-md max-w-xs z-50">
          <div className="font-bold text-sm text-cyan-400 mb-0.5">{agency.agency_id}</div>
          <div className="text-[11px] text-slate-300 leading-snug mb-2">{agency.agency_name}</div>

          <div className="space-y-1.5 border-t border-slate-700/60 pt-2">
            <div className="flex justify-between items-center text-slate-300">
              <span>Sponsor Classification:</span>
              <span className="font-semibold px-2 py-0.5 rounded-full text-[10px] bg-slate-800 text-indigo-300 border border-indigo-500/30">
                {agency.agency_type}
              </span>
            </div>
            <div className="flex justify-between items-center text-slate-300">
              <span>Sanctioned Capital:</span>
              <span className="font-bold text-white">₹{agency.sanctioned_lakhs.toFixed(2)} Lakhs</span>
            </div>
            <div className="flex justify-between items-center text-slate-300">
              <span>University Share:</span>
              <span className="font-semibold text-emerald-400">{share}%</span>
            </div>
            <div className="flex justify-between items-center text-slate-300">
              <span>Active Projects:</span>
              <span className="font-semibold text-cyan-300">{agency.active_count} active / {agency.project_count} total</span>
            </div>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 shadow-xs relative flex flex-col justify-between">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="text-base font-bold text-[#142B55] dark:text-slate-100 flex items-center gap-2">
            <PieIcon className="w-5 h-5 text-[#138F91]" />
            Funding Agency Distribution
          </h3>
          <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
            Sponsorship portfolio across central ministries, state councils, and industry CSR.
          </p>
        </div>
        <span className="text-[11px] px-2.5 py-1 rounded-full font-semibold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
          96.8% Govt Backed
        </span>
      </div>

      {/* Donut and Legend Layout */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
        {/* Left: Donut Chart with center label */}
        <div className="md:col-span-6 relative h-64 flex items-center justify-center">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Tooltip content={<CustomTooltip />} />
              <Pie
                data={data}
                dataKey="sanctioned_lakhs"
                nameKey="agency_id"
                cx="50%"
                cy="50%"
                innerRadius={68}
                outerRadius={95}
                paddingAngle={3}
                onMouseEnter={(_, index) => setActiveIndex(index)}
                onMouseLeave={() => setActiveIndex(null)}
              >
                {data.map((_, index) => (
                  <Cell
                    key={`agency-cell-${index}`}
                    fill={AGENCY_COLORS[index % AGENCY_COLORS.length]}
                    stroke="none"
                    className="cursor-pointer transition-transform duration-200"
                    style={{
                      transform: activeIndex === index ? "scale(1.05)" : "scale(1)",
                      transformOrigin: "center center",
                    }}
                  />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>

          {/* Center Text */}
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <span className="text-[11px] font-medium text-slate-400 dark:text-slate-400 uppercase tracking-wider">
              Total Capital
            </span>
            <span className="text-lg font-bold text-slate-900 dark:text-slate-100">
              ₹{totalSanctioned.toFixed(1)}L
            </span>
            <span className="text-[11px] text-cyan-600 dark:text-cyan-400 font-semibold">
              76 Grants
            </span>
          </div>
        </div>

        {/* Right: Rich Agency Breakdown Legend */}
        <div className="md:col-span-6 space-y-2 max-h-64 overflow-y-auto pr-1">
          {data.map((agency, index) => {
            const share = totalSanctioned > 0 ? ((agency.sanctioned_lakhs / totalSanctioned) * 100).toFixed(1) : "0";
            const color = AGENCY_COLORS[index % AGENCY_COLORS.length];
            const isHovered = activeIndex === index;

            return (
              <div
                key={agency.agency_id}
                onMouseEnter={() => setActiveIndex(index)}
                onMouseLeave={() => setActiveIndex(null)}
                className={`p-2 rounded-xl border transition-all text-xs flex items-center justify-between cursor-pointer ${
                  isHovered
                    ? "bg-slate-100/90 dark:bg-slate-800/90 border-indigo-400/50 shadow-sm"
                    : "bg-slate-50/50 dark:bg-slate-900/40 border-slate-200/50 dark:border-slate-800/50 hover:bg-slate-100/50 dark:hover:bg-slate-800/40"
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                    style={{ backgroundColor: color }}
                  />
                  <div className="truncate">
                    <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {agency.agency_id}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                      {agency.agency_type} • {agency.project_count} grants
                    </div>
                  </div>
                </div>

                <div className="text-right flex-shrink-0 ml-2">
                  <div className="font-bold text-slate-900 dark:text-slate-100">
                    ₹{agency.sanctioned_lakhs.toFixed(1)}L
                  </div>
                  <div className="text-[10px] font-medium text-cyan-600 dark:text-cyan-400">
                    {share}% share
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Footer Insight */}
      <div className="mt-3 pt-3 border-t border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span>Anchor Sponsor: <strong className="text-indigo-600 dark:text-indigo-400">MeitY (₹579.77L, 32.4%)</strong></span>
        <span>R&D Councils: <strong className="text-cyan-600 dark:text-cyan-400">ANRF & VGST (₹492.44L)</strong></span>
      </div>
    </div>
  );
}
