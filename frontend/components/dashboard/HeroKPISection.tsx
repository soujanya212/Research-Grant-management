"use client";

import React from "react";
import { motion } from "framer-motion";
import {
  FileText,
  DollarSign,
  CheckCircle2,
  AlertTriangle,
  Building2,
  BookOpen,
  TrendingUp,
  Clock,
  Sparkles,
} from "lucide-react";
import { StatCard } from "@/components/ui/StatCard";
import { Skeleton } from "@/components/ui/Skeleton";
import { AnalyticsSummary } from "@/lib/api";

interface HeroKPISectionProps {
  summary: AnalyticsSummary | null;
  loading?: boolean;
}

export function HeroKPISection({ summary, loading = false }: HeroKPISectionProps) {
  if (loading || !summary) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="p-5 rounded-2xl glass-card space-y-3">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-9 w-36" />
              <Skeleton className="h-4 w-24" />
            </div>
          ))}
        </div>
        <div className="p-4 rounded-xl glass-card">
          <Skeleton className="h-12 w-full" />
        </div>
      </div>
    );
  }

  // Sparkline approximations based on year-by-year progression
  const grantsSparkline = [2, 3, 6, 8, 10, 12, 10, 15, 6, 4];
  const lakhsSparkline = [21.32, 56.50, 72.82, 149.16, 160.94, 101.68, 635.99, 94.39, 14.50, 79.08];
  const successSparkline = [88.5, 90.2, 92.4, 94.0, 95.8, 97.4];
  const ucSparkline = [6, 5, 4, 3, 3, 2];

  const disbursedPercent = summary.total_sanctioned_lakhs > 0
    ? Math.round((summary.total_received_lakhs / summary.total_sanctioned_lakhs) * 100)
    : 0;

  return (
    <section aria-label="Executive KPI Overview" className="space-y-4">
      {/* 4 Hero KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Grants */}
        <StatCard
          label="Total Research Grants"
          value={summary.total_grants}
          suffix=""
          decimals={0}
          change={18.7}
          changePeriod="YoY"
          sparklineData={grantsSparkline}
          variant="default"
          icon={<FileText className="w-5 h-5" />}
        />

        {/* Total Sanctioned Lakhs */}
        <StatCard
          label="Total Sanctioned Lakhs"
          value={summary.total_sanctioned_lakhs}
          prefix="₹"
          suffix=" L"
          decimals={2}
          change={525.5}
          changePeriod="2022-23 peak"
          sparklineData={lakhsSparkline}
          variant="indigo"
          icon={<DollarSign className="w-5 h-5" />}
        />

        {/* Applied -> Sanctioned Success Rate */}
        <StatCard
          label="Conversion Success Rate"
          value={summary.success_rate_percent}
          suffix="%"
          decimals={1}
          change={2.1}
          changePeriod="National benchmark 85%"
          sparklineData={successSparkline}
          variant="emerald"
          icon={<CheckCircle2 className="w-5 h-5" />}
        />

        {/* Pending UC Count */}
        <StatCard
          label="Pending UC Closure"
          value={summary.uc_pending_count}
          suffix=" Projects"
          decimals={0}
          change={-50.0}
          changePeriod="Resolved 2 of 4"
          sparklineData={ucSparkline}
          variant="cyan"
          icon={<AlertTriangle className="w-5 h-5" />}
        />
      </div>

      {/* University Portfolio Status Ribbon */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.1 }}
        className="p-4 rounded-xl glass-card flex flex-wrap items-center justify-between gap-4 border border-slate-200/60 dark:border-slate-800/80 bg-gradient-to-r from-indigo-500/[0.03] via-cyan-500/[0.03] to-transparent"
      >
        <div className="flex flex-wrap items-center gap-6 text-xs sm:text-sm">
          {/* Active Grants */}
          <div className="flex items-center gap-2">
            <span className="flex h-2.5 w-2.5 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
            </span>
            <span className="text-slate-500 dark:text-slate-400">Active Grants:</span>
            <span className="font-semibold text-slate-900 dark:text-slate-100">{summary.active_grants} Projects</span>
          </div>

          {/* Completed Grants */}
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-blue-500" />
            <span className="text-slate-500 dark:text-slate-400">Completed:</span>
            <span className="font-semibold text-slate-900 dark:text-slate-100">{summary.completed_grants} Projects</span>
          </div>

          {/* Faculty Engaged */}
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-indigo-500" />
            <span className="text-slate-500 dark:text-slate-400">Faculty Registered:</span>
            <span className="font-semibold text-slate-900 dark:text-slate-100">{summary.total_faculty.toLocaleString()}</span>
          </div>

          {/* Indexed Publications */}
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-cyan-500" />
            <span className="text-slate-500 dark:text-slate-400">Indexed Pubs:</span>
            <span className="font-semibold text-slate-900 dark:text-slate-100">{summary.total_publications} Works</span>
          </div>
        </div>

        {/* Disbursed Funds Mini Bar */}
        <div className="flex items-center gap-3 min-w-[240px] text-xs">
          <div className="flex-1">
            <div className="flex justify-between items-center mb-1">
              <span className="text-slate-500 dark:text-slate-400">Disbursed by Sponsors</span>
              <span className="font-medium text-slate-700 dark:text-slate-300">
                ₹{summary.total_received_lakhs.toFixed(2)}L ({disbursedPercent}%)
              </span>
            </div>
            <div className="w-full bg-slate-200 dark:bg-slate-700/60 rounded-full h-1.5 overflow-hidden">
              <div
                className="brand-gradient h-1.5 rounded-full transition-all duration-1000"
                style={{ width: `${Math.min(disbursedPercent, 100)}%` }}
              />
            </div>
          </div>
        </div>
      </motion.div>
    </section>
  );
}
