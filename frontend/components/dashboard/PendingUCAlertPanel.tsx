"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  AlertTriangle,
  FileCheck,
  Send,
  Building,
  CheckCircle,
  Clock,
  ExternalLink,
  ShieldAlert,
} from "lucide-react";
import { PendingUCItem } from "@/lib/api";
import { useToast } from "@/lib/toast";

interface PendingUCAlertPanelProps {
  projects: PendingUCItem[];
  loading?: boolean;
}

export function PendingUCAlertPanel({ projects, loading = false }: PendingUCAlertPanelProps) {
  const { toast } = useToast();
  const [resolvedIds, setResolvedIds] = useState<string[]>([]);
  const [activeProjects, setActiveProjects] = useState<PendingUCItem[]>(projects);

  if (loading) {
    return (
      <div className="p-6 rounded-2xl glass-card h-[380px] flex items-center justify-center">
        <div className="animate-pulse space-y-4 w-full">
          <div className="h-6 bg-slate-200 dark:bg-slate-800 rounded w-1/3"></div>
          <div className="h-48 bg-slate-100 dark:bg-slate-800/50 rounded-xl"></div>
        </div>
      </div>
    );
  }

  const handleSendReminder = (piName: string, projectId: string) => {
    toast({
      type: "info",
      title: "Statutory Reminder Dispatched",
      message: `Automated UC clearance memo sent to ${piName} for Project ${projectId}.`,
    });
  };

  const handleGenerateForm12A = (projectId: string) => {
    toast({
      type: "success",
      title: "Form 12-A Generated",
      message: `Statutory GFR 12-A Utilization Certificate draft compiled for ${projectId}.`,
    });
  };

  const handleResolve = (projectId: string) => {
    setResolvedIds((prev) => [...prev, projectId]);
    toast({
      type: "success",
      title: "UC Marked Cleared",
      message: `Project ${projectId} cleared by Dean R&D Office and archived.`,
    });
  };

  const visibleProjects = projects.filter((p) => !resolvedIds.includes(p.project_id));
  const totalPendingLakhs = visibleProjects.reduce((sum, p) => sum + (p.sanctioned_lakhs || 0), 0);

  return (
    <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-[#FDE68A] dark:border-amber-900/50 shadow-xs relative flex flex-col justify-between">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-[#FFFBEB] text-[#D97706] border border-[#FDE68A]">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-[#142B55] dark:text-slate-100">
                Statutory Utilization Certificates (UC) Pending
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                {visibleProjects.length} Overdue
              </span>
            </div>
            <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
              Completed projects awaiting formal GFR 12-A audit certificates before sponsor accounts can be sealed.
            </p>
          </div>
        </div>

        <div className="text-right self-start sm:self-auto">
          <span className="text-[11px] text-[#64748B]">Total Encumbered Capital</span>
          <div className="font-extrabold text-sm text-[#92400E]">
            ₹{totalPendingLakhs.toFixed(2)} Lakhs
          </div>
        </div>
      </div>

      {/* Projects Warning List */}
      <div className="space-y-3 my-2">
        <AnimatePresence>
          {visibleProjects.length === 0 ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="p-8 text-center rounded-xl bg-emerald-500/5 border border-emerald-500/20"
            >
              <CheckCircle className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
              <div className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                Zero Pending Utilization Certificates!
              </div>
              <p className="text-xs text-slate-500 mt-1">
                All completed research grant audits are up to date with sponsoring ministries.
              </p>
            </motion.div>
          ) : (
            visibleProjects.map((p) => (
              <motion.div
                key={p.project_id}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="p-4 rounded-xl border border-amber-500/20 bg-white/70 dark:bg-slate-900/60 shadow-sm relative overflow-hidden"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="space-y-1 max-w-2xl">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-indigo-600 dark:text-cyan-400">
                        {p.project_id}
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        Dept: {p.dept_id}
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400">
                        Sponsor: {p.agency_id}
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 border border-red-500/20">
                        {p.uc_status}
                      </span>
                    </div>

                    <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug">
                      {p.title}
                    </h4>

                    <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-3">
                      <span>PI: <strong>{p.pi_name}</strong></span>
                      <span>•</span>
                      <span>Awarded: <strong>₹{p.sanctioned_lakhs?.toFixed(2) || "0.00"}L</strong></span>
                      <span>•</span>
                      <span>Cycle: <strong>{p.academic_year}</strong></span>
                    </div>

                    {p.remarks && (
                      <div className="text-[11px] text-amber-700 dark:text-amber-300/90 bg-amber-500/10 px-2.5 py-1 rounded-md mt-1 italic">
                        "{p.remarks}"
                      </div>
                    )}
                  </div>

                  {/* Governance Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
                    <button
                      onClick={() => handleSendReminder(p.pi_name, p.project_id)}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center gap-1.5 transition-colors"
                      title="Send automated email memo"
                    >
                      <Send className="w-3.5 h-3.5 text-indigo-500" />
                      PI Reminder
                    </button>

                    <button
                      onClick={() => handleGenerateForm12A(p.project_id)}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900/60 text-indigo-600 dark:text-cyan-400 border border-indigo-200 dark:border-indigo-800/50 flex items-center gap-1.5 transition-colors"
                      title="Generate statutory GFR Form 12-A"
                    >
                      <FileCheck className="w-3.5 h-3.5" />
                      Form 12-A
                    </button>

                    <button
                      onClick={() => handleResolve(p.project_id)}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 shadow-sm transition-colors"
                      title="Mark as audited and closed"
                    >
                      <CheckCircle className="w-3.5 h-3.5" />
                      Clear UC
                    </button>
                  </div>
                </div>
              </motion.div>
            ))
          )}
        </AnimatePresence>
      </div>

      {/* Footer Audit Advice */}
      <div className="mt-3 pt-3 border-t border-slate-200/60 dark:border-slate-800/60 flex flex-wrap items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-1.5">
          <ShieldAlert className="w-4 h-4 text-amber-500" />
          <span>Statutory compliance requirement under General Financial Rules (GFR Rule 238)</span>
        </div>
        <div className="text-[11px] text-slate-400">
          Dean R&D Audit Escrow Section
        </div>
      </div>
    </div>
  );
}
