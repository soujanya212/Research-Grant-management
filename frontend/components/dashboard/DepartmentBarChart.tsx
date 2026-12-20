"use client";

import React, { useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from "recharts";
import { Building2, Layers, BookOpen, DollarSign } from "lucide-react";
import { DepartmentAnalyticsItem } from "@/lib/api";

interface DepartmentBarChartProps {
  data: DepartmentAnalyticsItem[];
  loading?: boolean;
}

export function DepartmentBarChart({ data, loading = false }: DepartmentBarChartProps) {
  const [metric, setMetric] = useState<"sanctioned_lakhs" | "project_count" | "publications_count">("sanctioned_lakhs");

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

  // Sort descending by chosen metric
  const sortedData = [...data].sort((a, b) => b[metric] - a[metric]);

  // Primary institutional chart palette: Deep Navy for top leader, Primary Teal for cohort
  const getBarColor = (deptId: string, index: number) => {
    if (index === 0) return "#142B55"; // Navy leader
    return "#138F91";                  // Teal cohort
  };

  const getMetricLabel = () => {
    switch (metric) {
      case "sanctioned_lakhs":
        return "Sanctioned Lakhs (₹)";
      case "project_count":
        return "Total Sponsored Grants";
      case "publications_count":
        return "Indexed Publications";
    }
  };

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const dept = data.find((d) => d.dept_id === label);
      if (!dept) return null;

      return (
        <div className="p-3.5 rounded-xl bg-slate-900/95 text-slate-100 shadow-xl border border-indigo-500/30 text-xs backdrop-blur-md max-w-xs z-50">
          <div className="font-bold text-sm text-cyan-400 mb-1">{dept.dept_name}</div>
          <div className="text-[11px] text-slate-400 mb-2">Canonical Code: {dept.dept_id}</div>

          <div className="space-y-1.5 border-t border-slate-700/60 pt-2">
            <div className="flex justify-between items-center text-slate-300">
              <span>Sanctioned Funding:</span>
              <span className="font-semibold text-white">₹{dept.sanctioned_lakhs.toFixed(2)} Lakhs</span>
            </div>
            <div className="flex justify-between items-center text-slate-300">
              <span>Received / Disbursed:</span>
              <span className="font-semibold text-white">₹{dept.received_lakhs.toFixed(2)} Lakhs</span>
            </div>
            <div className="flex justify-between items-center text-slate-300">
              <span>Grant Projects:</span>
              <span className="font-semibold text-white">{dept.project_count} projects</span>
            </div>
            <div className="flex justify-between items-center text-slate-300">
              <span>Faculty Involved:</span>
              <span className="font-semibold text-white">{dept.faculty_count} faculty</span>
            </div>
            <div className="flex justify-between items-center text-slate-300">
              <span>Total Publications:</span>
              <span className="font-semibold text-cyan-300">{dept.publications_count} papers</span>
            </div>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 shadow-xs relative flex flex-col justify-between">
      {/* Header and Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="text-base font-bold text-[#142B55] dark:text-slate-100 flex items-center gap-2">
            <Building2 className="w-5 h-5 text-[#138F91]" />
            Department Research Performance
          </h3>
          <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
            Inter-departmental comparison of external research capital and scholastic productivity.
          </p>
        </div>

        {/* Metric Selector Buttons */}
        <div className="flex items-center gap-1 bg-[#F1F5F9] dark:bg-slate-800 p-1 rounded-lg text-xs font-semibold self-start sm:self-auto border border-[#E2E8F0] dark:border-slate-700">
          <button
            onClick={() => setMetric("sanctioned_lakhs")}
            className={`px-2.5 py-1 rounded-md flex items-center gap-1 transition-colors ${
              metric === "sanctioned_lakhs"
                ? "bg-white dark:bg-slate-700 text-[#138F91] shadow-xs font-bold"
                : "text-[#64748B] hover:text-[#142B55]"
            }`}
          >
            <DollarSign className="w-3.5 h-3.5" />
            Lakhs (₹)
          </button>
          <button
            onClick={() => setMetric("project_count")}
            className={`px-2.5 py-1 rounded-md flex items-center gap-1 transition-colors ${
              metric === "project_count"
                ? "bg-white dark:bg-slate-700 text-[#138F91] shadow-xs font-bold"
                : "text-[#64748B] hover:text-[#142B55]"
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Grants
          </button>
          <button
            onClick={() => setMetric("publications_count")}
            className={`px-2.5 py-1 rounded-md flex items-center gap-1 transition-colors ${
              metric === "publications_count"
                ? "bg-white dark:bg-slate-700 text-[#138F91] shadow-xs font-bold"
                : "text-[#64748B] hover:text-[#142B55]"
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            Publications
          </button>
        </div>
      </div>

      {/* Bar Chart */}
      <div className="w-full h-72 sm:h-80" role="img" aria-label={`Department bar chart showing ${getMetricLabel()}`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={sortedData} margin={{ top: 15, right: 15, left: -10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="currentColor" className="text-slate-200 dark:text-slate-800" />
            <XAxis
              dataKey="dept_id"
              stroke="currentColor"
              className="text-slate-400 text-xs font-semibold"
              tickLine={false}
              axisLine={{ stroke: "rgba(148, 163, 184, 0.2)" }}
            />
            <YAxis
              stroke="currentColor"
              className="text-slate-400 text-xs"
              tickLine={false}
              axisLine={{ stroke: "rgba(148, 163, 184, 0.2)" }}
              tickFormatter={(v) => (metric === "sanctioned_lakhs" ? `₹${v}L` : `${v}`)}
            />
            <Tooltip content={<CustomTooltip />} />
            <Bar dataKey={metric} radius={[6, 6, 0, 0]}>
              {sortedData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={getBarColor(entry.dept_id, index)} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Footer Insight */}
      <div className="mt-3 pt-3 border-t border-slate-200/60 dark:border-slate-800/60 flex flex-wrap items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <div>
          Top Dept: <span className="font-semibold text-slate-800 dark:text-slate-200">ECE (₹914.24L, 24 projects)</span>, followed by <span className="font-semibold text-slate-800 dark:text-slate-200">ME (₹258.47L)</span>.
        </div>
        <div>
          Publishing Leader: <span className="font-semibold text-cyan-600 dark:text-cyan-400">CSE (512 indexed papers)</span>.
        </div>
      </div>
    </div>
  );
}
