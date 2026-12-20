"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  Calendar as CalendarIcon,
  Clock,
  ExternalLink,
  Filter,
  Flame,
  AlertCircle,
  CheckCircle,
  Building2,
  ChevronRight,
  Sparkles,
} from "lucide-react";
import { FundingCallItem } from "@/lib/api";
import { DeadlineChip } from "@/components/ui/DeadlineChip";

interface DeadlineHeatmapCalendarProps {
  calls: FundingCallItem[];
  loading?: boolean;
}

export function DeadlineHeatmapCalendar({ calls, loading = false }: DeadlineHeatmapCalendarProps) {
  const [selectedMonth, setSelectedMonth] = useState<string>("ALL");
  const [agencyFilter, setAgencyFilter] = useState<string>("ALL");
  const [selectedCall, setSelectedCall] = useState<FundingCallItem | null>(null);

  if (loading) {
    return (
      <div className="p-6 rounded-2xl glass-card h-[400px] flex items-center justify-center">
        <div className="animate-pulse space-y-4 w-full">
          <div className="h-6 bg-slate-200 dark:bg-slate-800 rounded w-1/3"></div>
          <div className="h-64 bg-slate-100 dark:bg-slate-800/50 rounded-xl"></div>
        </div>
      </div>
    );
  }

  // Filter calls
  const filteredCalls = calls.filter((c) => {
    const matchesAgency = agencyFilter === "ALL" || c.agency.toLowerCase().includes(agencyFilter.toLowerCase());
    const matchesMonth =
      selectedMonth === "ALL" ||
      (selectedMonth === "2026-11" && c.deadline.startsWith("2026-11")) ||
      (selectedMonth === "2026-12" && c.deadline.startsWith("2026-12")) ||
      (selectedMonth === "2027-01" && c.deadline.startsWith("2027-01"));
    return matchesAgency && matchesMonth;
  });

  // Calculate days remaining helper
  const getDaysLeft = (deadlineStr: string) => {
    const target = new Date(deadlineStr);
    const now = new Date("2026-11-21T00:00:00"); // Reference current date in simulated timeline
    const diffTime = target.getTime() - now.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  };

  const getUrgencyBadge = (days: number) => {
    if (days <= 7) {
      return (
        <span className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]">
          <Flame className="w-3 h-3 text-[#DC2626]" />
          {days} days left (Critical)
        </span>
      );
    }
    if (days <= 15) {
      return (
        <span className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
          <Clock className="w-3 h-3 text-[#D97706]" />
          {days} days left (Urgent)
        </span>
      );
    }
    return (
      <span className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
        <CheckCircle className="w-3 h-3 text-[#059669]" />
        {days} days left (Active)
      </span>
    );
  };

  // Calendar Heatmap Days Generator for Nov/Dec 2026
  const generateMonthDays = (year: number, month: number) => {
    const daysInMonth = new Date(year, month, 0).getDate();
    return Array.from({ length: daysInMonth }, (_, i) => {
      const dayNum = i + 1;
      const dateStr = `${year}-${String(month).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
      const callsOnDay = calls.filter((c) => c.deadline === dateStr);
      return { dayNum, dateStr, callsOnDay };
    });
  };

  const novDays = generateMonthDays(2026, 11);
  const decDays = generateMonthDays(2026, 12);

  return (
    <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 shadow-xs relative flex flex-col justify-between">
      {/* Header and Filter Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-[#142B55] dark:text-slate-100 flex items-center gap-2">
              <CalendarIcon className="w-5 h-5 text-[#138F91]" />
              Funding Calls & Deadline Heatmap Calendar
            </h3>
            <span className="text-[11px] px-2 py-0.5 rounded-full font-semibold bg-[#F0FDFA] text-[#0F7476] border border-[#99F6E4]">
              {calls.length} Sourced Calls
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Temporal distribution of verified national grant opportunities mapped against submission horizons.
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {/* Month Switcher */}
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800/80 p-0.5 rounded-xl text-xs font-medium">
            {[
              { id: "ALL", label: "All Months" },
              { id: "2026-11", label: "Nov '26" },
              { id: "2026-12", label: "Dec '26" },
              { id: "2027-01", label: "Jan '27" },
            ].map((m) => (
              <button
                key={m.id}
                onClick={() => setSelectedMonth(m.id)}
                className={`px-2 py-1 rounded-lg transition-all ${
                  selectedMonth === m.id
                    ? "bg-white dark:bg-slate-700 text-indigo-600 dark:text-cyan-400 shadow-sm"
                    : "text-slate-500 hover:text-slate-900 dark:hover:text-slate-200"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Agency Dropdown / Selector */}
          <select
            value={agencyFilter}
            onChange={(e) => setAgencyFilter(e.target.value)}
            className="px-2.5 py-1 text-xs rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          >
            <option value="ALL">All Agencies</option>
            <option value="ANRF">ANRF / SERB</option>
            <option value="MeitY">MeitY Flagship</option>
            <option value="DST">DST India</option>
            <option value="VGST">VGST Karnataka</option>
            <option value="Samsung">Samsung SRIB</option>
            <option value="DBT">DBT Biotech</option>
            <option value="ICMR">ICMR Medical</option>
          </select>
        </div>
      </div>

      {/* Mini Visual Heatmap Ribbon (Nov & Dec 2026) */}
      <div className="mb-4 p-3.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40 border border-slate-200/60 dark:border-slate-800/60">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
          <span>Deadline Timeline Heatmap (Nov – Dec 2026)</span>
          <div className="flex items-center gap-3 text-[10px] text-slate-400">
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded bg-red-500 inline-block"></span>
              Closing &lt; 7d
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded bg-amber-500 inline-block"></span>
              Closing &lt; 15d
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded bg-indigo-500 inline-block"></span>
              Active Target
            </span>
          </div>
        </div>

        {/* Heatmap Grid */}
        <div className="grid grid-cols-7 sm:grid-cols-14 md:grid-cols-31 gap-1 text-center">
          {novDays.slice(20).concat(decDays.slice(0, 20)).map((d) => {
            const hasCall = d.callsOnDay.length > 0;
            const daysLeft = getDaysLeft(d.dateStr);

            let bgColor = "bg-slate-200/50 dark:bg-slate-800/40 text-slate-400";
            if (hasCall) {
              if (daysLeft <= 7) bgColor = "bg-red-500 text-white font-bold ring-2 ring-red-400/40 animate-pulse";
              else if (daysLeft <= 15) bgColor = "bg-amber-500 text-slate-950 font-bold ring-2 ring-amber-400/40";
              else bgColor = "bg-indigo-600 text-white font-bold ring-2 ring-indigo-400/40";
            }

            return (
              <div
                key={d.dateStr}
                onClick={() => hasCall && setSelectedCall(d.callsOnDay[0])}
                title={hasCall ? `${d.dateStr}: ${d.callsOnDay[0].title}` : d.dateStr}
                className={`h-7 rounded flex flex-col items-center justify-center text-[10px] transition-all cursor-pointer ${bgColor} ${
                  hasCall ? "hover:scale-110 shadow-sm" : ""
                }`}
              >
                <span>{d.dayNum}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Grant Calls List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-80 overflow-y-auto pr-1">
        {filteredCalls.map((call, idx) => {
          const daysLeft = getDaysLeft(call.deadline);

          return (
            <motion.div
              key={call.id}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, delay: idx * 0.03 }}
              className="p-3.5 rounded-xl border border-slate-200/70 dark:border-slate-800/70 bg-white/60 dark:bg-slate-900/50 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-cyan-400">
                    {call.agency}
                  </span>
                  {getUrgencyBadge(daysLeft)}
                </div>

                <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 line-clamp-2 leading-snug">
                  {call.title}
                </h4>

                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                  {call.description || call.eligibility}
                </p>

                {/* Tags */}
                <div className="flex flex-wrap gap-1 mt-2">
                  {call.tags.slice(0, 3).map((tag) => (
                    <span
                      key={tag}
                      className="text-[9px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>

              {/* Bottom metadata and action */}
              <div className="mt-3 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px]">
                <div className="text-slate-600 dark:text-slate-300">
                  Ceiling: <strong className="text-indigo-600 dark:text-cyan-400">₹{call.max_amount_lakhs?.toFixed(1) || "Open"}L</strong>
                </div>

                <div className="flex items-center gap-2">
                  <a
                    href={call.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-slate-400 hover:text-indigo-600 dark:hover:text-cyan-400 flex items-center gap-1"
                  >
                    <span>Portal</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>

                  <a
                    href="/#proposals"
                    className="px-2 py-1 rounded-lg text-[10px] font-semibold bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1 shadow-sm transition-colors"
                  >
                    <span>Draft</span>
                    <ChevronRight className="w-3 h-3" />
                  </a>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Footer Insight */}
      <div className="mt-3 pt-3 border-t border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <div>
          Showing {filteredCalls.length} active opportunities
        </div>
        <div className="flex items-center gap-1 text-[11px] text-cyan-600 dark:text-cyan-400">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Polite crawler active (robots.txt compliant)</span>
        </div>
      </div>
    </div>
  );
}
