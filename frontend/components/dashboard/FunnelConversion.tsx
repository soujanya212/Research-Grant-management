"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { Filter, ArrowRight, CheckCircle2, AlertCircle, TrendingUp, Layers } from "lucide-react";
import { FunnelData } from "@/lib/api";

interface FunnelConversionProps {
  data: FunnelData;
  loading?: boolean;
}

export function FunnelConversion({ data, loading = false }: FunnelConversionProps) {
  const [activeTab, setActiveTab] = useState<"stages" | "byYear" | "byAgency">("stages");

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

  // 5 Strategic Conversion Stages
  const stages = [
    {
      id: "calls",
      label: "1. Scraped / Cataloged Calls",
      count: "44 Calls",
      value: "₹2,500+ Lakhs Pool",
      rate: "100%",
      color: "from-[#142B55] to-[#1D417B]",
      description: "Active national R&D calls tracked across ANRF, MeitY, DST & Industry CSR.",
    },
    {
      id: "applied",
      label: "2. Formally Drafted & Submitted",
      count: `${data.total_applied_count} Proposals`,
      value: `₹${data.total_applied_lakhs.toFixed(2)} Lakhs`,
      rate: "97.4% Conversion",
      color: "from-[#1D417B] to-[#138F91]",
      description: "Intake proposals vetted through statutory compliance and departmental review gates.",
    },
    {
      id: "sanctioned",
      label: "3. Government & Sponsor Sanction",
      count: `${data.total_sanctioned_count} Awards`,
      value: `₹${data.total_sanctioned_lakhs.toFixed(2)} Lakhs`,
      rate: `${data.overall_conversion_rate_percent}% Success`,
      color: "from-[#138F91] to-[#0F7476]",
      description: "Official award letters and statutory financial codes issued to KLE Tech.",
    },
    {
      id: "active",
      label: "4. In Progress & Hardware Tapeout",
      count: "32 Projects",
      value: "Active Execution",
      rate: "43.2% of Total",
      color: "from-[#0F7476] to-[#059669]",
      description: "Ongoing laboratory investigations, graduate student research, and prototyping.",
    },
    {
      id: "completed",
      label: "5. Completed & Audited Closure",
      count: "42 Projects",
      value: "40 Cleared, 2 Pending UC",
      rate: "95.2% UC Cleared",
      color: "from-[#059669] to-[#047857]",
      description: "Statutory Utilization Certificates and final technical closure reports submitted.",
    },
  ];

  return (
    <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 shadow-xs relative flex flex-col justify-between">
      {/* Header & Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-[#142B55] dark:text-slate-100 flex items-center gap-2">
              <Filter className="w-5 h-5 text-[#138F91]" />
              Applied → Sanctioned Conversion Pipeline
            </h3>
            <span className="text-[11px] px-2.5 py-0.5 rounded-full font-bold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
              {data.overall_conversion_rate_percent}% Overall Win Rate
            </span>
          </div>
          <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
            Stage-by-stage progression tracking grant applications from submission to statutory closure.
          </p>
        </div>

        {/* Tab switch */}
        <div className="flex items-center gap-1 bg-[#F1F5F9] dark:bg-slate-800 p-1 rounded-lg text-xs font-semibold self-start sm:self-auto border border-[#E2E8F0] dark:border-slate-700">
          <button
            onClick={() => setActiveTab("stages")}
            className={`px-2.5 py-1 rounded-md transition-colors ${
              activeTab === "stages"
                ? "bg-white dark:bg-slate-700 text-[#138F91] shadow-xs font-bold"
                : "text-[#64748B] hover:text-[#142B55]"
            }`}
          >
            Pipeline Stages
          </button>
          <button
            onClick={() => setActiveTab("byYear")}
            className={`px-2.5 py-1 rounded-md transition-colors ${
              activeTab === "byYear"
                ? "bg-white dark:bg-slate-700 text-[#138F91] shadow-xs font-bold"
                : "text-[#64748B] hover:text-[#142B55]"
            }`}
          >
            By Academic Year
          </button>
          <button
            onClick={() => setActiveTab("byAgency")}
            className={`px-2.5 py-1 rounded-lg transition-all ${
              activeTab === "byAgency"
                ? "bg-white dark:bg-slate-700 text-indigo-600 dark:text-cyan-400 shadow-sm"
                : "text-slate-500 hover:text-slate-900 dark:hover:text-slate-200"
            }`}
          >
            By Sponsor Agency
          </button>
        </div>
      </div>

      {/* Tab 1: Funnel Pipeline Stages */}
      {activeTab === "stages" && (
        <div className="space-y-2.5 my-2">
          {stages.map((stage, idx) => {
            const widthPercent = 100 - idx * 7; // Visual tapering funnel

            return (
              <motion.div
                key={stage.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.25, delay: idx * 0.05 }}
                className="relative overflow-hidden rounded-xl border border-slate-200/70 dark:border-slate-800/70 p-3 bg-slate-50/50 dark:bg-slate-900/40 hover:bg-slate-100/50 dark:hover:bg-slate-800/40 transition-all"
              >
                {/* Horizontal Funnel Fill Bar in Background */}
                <div
                  className={`absolute top-0 bottom-0 left-0 bg-gradient-to-r ${stage.color} opacity-10 dark:opacity-20 transition-all`}
                  style={{ width: `${widthPercent}%` }}
                />

                <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2.5">
                    <span className="w-6 h-6 rounded-lg bg-indigo-500/10 dark:bg-cyan-500/10 text-indigo-600 dark:text-cyan-400 font-bold flex items-center justify-center text-xs">
                      {idx + 1}
                    </span>
                    <div>
                      <div className="font-bold text-slate-900 dark:text-slate-100">{stage.label}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">{stage.description}</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 self-end sm:self-auto">
                    <div className="text-right">
                      <div className="font-bold text-slate-900 dark:text-slate-100">{stage.count}</div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">{stage.value}</div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-cyan-400 border border-indigo-200 dark:border-indigo-800/50 min-w-[70px] text-center">
                      {stage.rate}
                    </span>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Tab 2: Funnel by Academic Year */}
      {activeTab === "byYear" && (
        <div className="overflow-x-auto my-2">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 uppercase tracking-wider text-[10px]">
                <th className="py-2.5 px-3">Academic Year</th>
                <th className="py-2.5 px-3">Applied Count</th>
                <th className="py-2.5 px-3">Applied Capital</th>
                <th className="py-2.5 px-3">Sanctioned Count</th>
                <th className="py-2.5 px-3">Sanctioned Capital</th>
                <th className="py-2.5 px-3 text-right">Win Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/50">
              {data.by_year.map((row) => (
                <tr key={row.academic_year} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-slate-100">{row.academic_year}</td>
                  <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">{row.applied_count} grants</td>
                  <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">₹{row.applied_lakhs.toFixed(2)}L</td>
                  <td className="py-2.5 px-3 font-semibold text-emerald-600 dark:text-emerald-400">{row.sanctioned_count} awarded</td>
                  <td className="py-2.5 px-3 font-bold text-indigo-600 dark:text-cyan-400">₹{row.sanctioned_lakhs.toFixed(2)}L</td>
                  <td className="py-2.5 px-3 text-right">
                    <span
                      className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                        row.conversion_rate_percent >= 90
                          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                          : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20"
                      }`}
                    >
                      {row.conversion_rate_percent.toFixed(1)}%
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab 3: Funnel by Agency */}
      {activeTab === "byAgency" && (
        <div className="overflow-x-auto my-2">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 uppercase tracking-wider text-[10px]">
                <th className="py-2.5 px-3">Agency Name</th>
                <th className="py-2.5 px-3">Applied</th>
                <th className="py-2.5 px-3">Sanctioned</th>
                <th className="py-2.5 px-3">Conversion Rate</th>
                <th className="py-2.5 px-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/50">
              {data.by_agency.map((agency) => (
                <tr key={agency.agency_id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-slate-100">
                    <div>{agency.agency_id}</div>
                    <div className="text-[10px] font-normal text-slate-400">{agency.agency_name}</div>
                  </td>
                  <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">{agency.applied_count} submitted</td>
                  <td className="py-2.5 px-3 font-semibold text-emerald-600 dark:text-emerald-400">{agency.sanctioned_count} sanctioned</td>
                  <td className="py-2.5 px-3">
                    <div className="flex items-center gap-2">
                      <div className="w-20 bg-slate-200 dark:bg-slate-700 rounded-full h-1.5 overflow-hidden">
                        <div
                          className="bg-emerald-500 h-1.5 rounded-full"
                          style={{ width: `${agency.conversion_rate_percent}%` }}
                        />
                      </div>
                      <span className="font-bold text-[11px] text-slate-700 dark:text-slate-300">
                        {agency.conversion_rate_percent.toFixed(0)}%
                      </span>
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800/50">
                      Approved
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Footer Metrics */}
      <div className="mt-3 pt-3 border-t border-slate-200/60 dark:border-slate-800/60 flex flex-wrap items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          <span>74 of 76 submitted applications successfully sanctioned</span>
        </div>
        <div className="font-semibold text-slate-700 dark:text-slate-300">
          Conversion Efficiency: 97.4% (₹1,786.38L captured)
        </div>
      </div>
    </div>
  );
}
