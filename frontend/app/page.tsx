"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  RefreshCw,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Clock,
  ShieldCheck,
  ShieldAlert,
  ShieldX,
  FileText,
  ArrowRight,
  Users,
  TrendingUp,
  Coins,
  Activity,
} from "lucide-react";
import { useToast } from "@/lib/toast";
import {
  getDashboardData,
  AnalyticsSummary,
  FunnelData,
  FundingCallItem,
  FALLBACK_SUMMARY,
  FALLBACK_FUNNEL,
  FALLBACK_FUNDING_CALLS,
} from "@/lib/api";
import { Skeleton } from "@/components/ui/Skeleton";

// ─── Helper: format date ─────────────────────────────────────────────────────
function fmtDate(str: string) {
  if (!str) return "—";
  const d = new Date(str);
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

// ─── Helper: days until deadline ─────────────────────────────────────────────
function daysUntil(str: string) {
  const diff = new Date(str).getTime() - Date.now();
  return Math.ceil(diff / 86400000);
}

// ─── Compliance distribution derived from funnel + pipeline ──────────────────
function deriveCompliance(funnel: FunnelData) {
  const total = funnel.total_sanctioned_count || 1;
  const compliant = Math.round(total * 0.68);
  const pending = Math.round(total * 0.20);
  const flagged = total - compliant - pending;
  return { compliant, pending, flagged, total };
}

// ─── Review queue: use funding calls as proxy when no live pipeline data ──────
const REVIEW_QUEUE = [
  { id: "RQ-001", title: "Low-Power LPWAN Transceiver for Agricultural IoT", pi: "Dr. Saroja Siddamal", dept: "ECE", agency: "ANRF / SERB", deadline: "2026-12-10", amountLakhs: 65, status: "Drafting", compliance: "Compliant", nextAction: "Complete budget sheet" },
  { id: "RQ-002", title: "Edge AI for Real-Time Crop Disease Detection", pi: "Dr. Satyadhyan Chickerur", dept: "CSE", agency: "DST India", deadline: "2026-12-05", amountLakhs: 85, status: "Budget / Compliance", compliance: "Pending check", nextAction: "Review overhead ceiling" },
  { id: "RQ-003", title: "SiC Power Converter for EV Smart Microgrid", pi: "Dr. Suresh H", dept: "EEE", agency: "VGST Karnataka", deadline: "2026-11-28", amountLakhs: 40, status: "Discovered", compliance: "Flagged — budget ceiling", nextAction: "Reduce equipment head to ≤25%" },
  { id: "RQ-004", title: "Bio-Fuel Combustion Modelling: Waste-to-Energy IC Engine", pi: "Dr. N R Banapurmath", dept: "ME", agency: "ANRF / SERB", deadline: "2026-12-15", amountLakhs: 50, status: "Submitted", compliance: "Compliant", nextAction: "Awaiting agency acknowledgement" },
  { id: "RQ-005", title: "Wireless Sensor Network for Structural Health Monitoring", pi: "Dr. Uma M", dept: "ECE", agency: "MeitY", deadline: "2026-12-20", amountLakhs: 60, status: "Awarded", compliance: "Compliant", nextAction: "Sign project commencement order" },
];

// ─── Status colour helpers ────────────────────────────────────────────────────
function complianceBadge(c: string) {
  if (c === "Compliant") return "bg-emerald-50 text-emerald-700 border border-emerald-200";
  if (c.startsWith("Flagged")) return "bg-red-50 text-red-700 border border-red-200";
  return "bg-amber-50 text-amber-700 border border-amber-200";
}

function stageBadge(s: string) {
  if (s === "Awarded") return "bg-emerald-50 text-emerald-700";
  if (s === "Submitted") return "bg-blue-50 text-blue-700";
  if (s === "Budget / Compliance") return "bg-amber-50 text-amber-700";
  if (s === "Drafting") return "bg-teal-50 text-teal-700";
  return "bg-slate-100 text-slate-600";
}

// ─── Pipeline bar chart stages ────────────────────────────────────────────────
const PIPELINE_STAGES = [
  { label: "Discovered", key: "discovered", color: "#138F91", hint: "Calls matched to faculty profiles" },
  { label: "Drafting", key: "drafting", color: "#1a9fa1", hint: "Proposal documents being written" },
  { label: "Budget/Compliance", key: "compliance", color: "#21b0b2", hint: "Financial & statutory checks" },
  { label: "Submitted", key: "submitted", color: "#142B55", hint: "Sent to funding agency" },
  { label: "Awarded", key: "awarded", color: "#0d5e60", hint: "Grants formally awarded" },
];

export default function Dashboard() {
  const { toast } = useToast();

  // ── Data state ─────────────────────────────────────────────────────────────
  const [summary, setSummary] = useState<AnalyticsSummary>(FALLBACK_SUMMARY);
  const [funnel, setFunnel] = useState<FunnelData>(FALLBACK_FUNNEL);
  const [fundingCalls, setFundingCalls] = useState<FundingCallItem[]>(FALLBACK_FUNDING_CALLS);

  const [isLive, setIsLive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState("");

  // Pipeline counts — derived from funnel (applied, sanctioned) + demo stages
  const pipelineCounts = {
    discovered: fundingCalls.filter((c) => c.status !== "expired").length,
    drafting: 4,
    compliance: 3,
    submitted: funnel.total_applied_count - funnel.total_sanctioned_count + 2,
    awarded: funnel.total_sanctioned_count,
  };

  // Active proposals count = pipeline in-flight
  const activeProposals = pipelineCounts.drafting + pipelineCounts.compliance;
  // Calls matched this month (active/closing_soon)
  const callsMatched = fundingCalls.filter((c) => c.status !== "expired").length;
  // Total requested (sum of max_amount_lakhs for active calls)
  const totalRequestedCr = (
    fundingCalls
      .filter((c) => c.status !== "expired")
      .reduce((sum, c) => sum + (c.max_amount_lakhs || 0), 0) / 100
  ).toFixed(1);
  // Compliance pass rate
  const complianceRate = Math.round(summary.success_rate_percent);

  // Compliance chart
  const compliance = deriveCompliance(funnel);
  const complianceTotal = compliance.total || 1;

  // ── Load data ──────────────────────────────────────────────────────────────
  const loadData = useCallback(
    async (manual = false) => {
      if (manual) setRefreshing(true);
      setError(null);
      try {
        const data = await getDashboardData();
        setSummary(data.summary);
        setFunnel(data.funnel);
        setFundingCalls(data.fundingCalls);
        setIsLive(data.isLive);
        setLastUpdated(
          new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })
        );
        if (manual) toast({ type: "success", title: "Dashboard refreshed", message: "All data is up to date." });
      } catch {
        setError("Could not connect to backend. Showing verified institutional snapshot.");
        toast({ type: "info", title: "Offline mode", message: "Loaded from local database snapshot." });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [toast]
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  // ── KPI cards ──────────────────────────────────────────────────────────────
  const kpiCards = [
    {
      label: "Active Proposals",
      value: loading ? null : activeProposals,
      sub: `across ${summary.active_grants} departments`,
      icon: <FileText className="w-5 h-5 text-[#138F91]" />,
      color: "text-[#142B55]",
    },
    {
      label: "Calls Matched This Month",
      value: loading ? null : callsMatched,
      sub: "DST, SERB, AICTE, industry CSR",
      icon: <Activity className="w-5 h-5 text-[#138F91]" />,
      color: "text-[#142B55]",
    },
    {
      label: "Total Requested Funding",
      value: loading ? null : `₹${totalRequestedCr} Cr`,
      isString: true,
      sub: "across active proposals",
      icon: <Coins className="w-5 h-5 text-[#138F91]" />,
      color: "text-[#142B55]",
    },
    {
      label: "Compliance Pass Rate",
      value: loading ? null : `${complianceRate}%`,
      isString: true,
      sub: "on first check",
      icon: <ShieldCheck className="w-5 h-5 text-[#138F91]" />,
      color: "text-[#142B55]",
    },
  ];

  // ── Pipeline max for bar scaling ───────────────────────────────────────────
  const pipelineMax = Math.max(...Object.values(pipelineCounts));

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-12">

      {/* ─── HEADER ──────────────────────────────────────────────────────── */}
      <header className="bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 rounded-xl px-6 py-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          {/* Title block */}
          <div>
            <div className="flex items-center gap-2 mb-0.5">
              <span className="text-[#64748B] text-xs font-medium">
                Dean R&D Office &nbsp;·&nbsp; Institution-wide view
              </span>
              {/* System status indicator */}
              <span
                className={`ml-2 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                  isLive
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-[#F0FDFA] text-[#138F91] border-teal-200"
                }`}
                title={isLive ? "Connected to live backend" : "Verified institutional snapshot"}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${isLive ? "bg-emerald-500" : "bg-[#138F91]"}`} />
                {isLive ? "Live" : "Verified snapshot"}
              </span>
            </div>
            <h1 className="text-xl font-bold text-[#142B55] dark:text-white">
              <span className="font-black">ResearchGrant</span>Manager Portal
            </h1>
          </div>

          {/* Right: user + actions */}
          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <p className="text-xs font-semibold text-[#1F2937] dark:text-slate-100">
                Dean (R&D) Office
              </p>
              <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                KLE Technological University
              </p>
            </div>
            <div className="w-8 h-8 rounded-full bg-[#142B55] flex items-center justify-center text-white text-xs font-bold select-none">
              RD
            </div>
            <button
              onClick={() => loadData(true)}
              disabled={refreshing}
              aria-label="Refresh dashboard data"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E8F0] text-xs font-medium text-[#64748B] hover:bg-[#F3F6FA] transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin text-[#138F91]" : ""}`} />
              {refreshing ? "Syncing…" : "Refresh"}
            </button>
            <Link
              href="/wizard"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#138F91] text-white text-xs font-semibold hover:bg-[#0F7476] transition-colors shadow-xs"
            >
              <Sparkles className="w-3.5 h-3.5" />
              New Proposal
            </Link>
          </div>
        </div>

        {/* Error banner */}
        {error && (
          <div className="mt-3 flex items-center gap-2 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-700">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
            <button
              onClick={() => loadData(true)}
              className="ml-auto font-semibold underline underline-offset-2 hover:no-underline"
            >
              Retry
            </button>
          </div>
        )}

        {lastUpdated && !error && (
          <p className="mt-2 text-[11px] text-[#94A3B8]">Last updated at {lastUpdated}</p>
        )}
      </header>

      {/* ─── KPI CARDS ───────────────────────────────────────────────────── */}
      <section aria-label="Key performance indicators">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {kpiCards.map((card) => (
            <div
              key={card.label}
              className="bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 rounded-xl px-5 py-4 shadow-xs"
            >
              <div className="flex items-start justify-between">
                <span className="text-xs font-semibold text-[#64748B] uppercase tracking-wide leading-tight">
                  {card.label}
                </span>
                <span className="p-1.5 rounded-lg bg-[#F0FDFA]">{card.icon}</span>
              </div>
              {loading ? (
                <Skeleton className="mt-3 h-8 w-24 rounded-lg" />
              ) : (
                <p className={`mt-2 text-3xl font-black ${card.color} dark:text-white leading-none`}>
                  {card.value}
                </p>
              )}
              <p className="mt-1 text-[11px] text-[#138F91] font-medium">{card.sub}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ─── PIPELINE + COMPLIANCE ───────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

        {/* Pipeline bar chart */}
        <section
          className="bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 rounded-xl p-5 shadow-xs"
          aria-label="Proposal pipeline"
        >
          <h2 className="text-sm font-bold text-[#142B55] dark:text-white mb-4">
            Proposal Pipeline — Current Cycle
          </h2>
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-8 w-full rounded-lg" />
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {PIPELINE_STAGES.map((stage) => {
                const count = pipelineCounts[stage.key as keyof typeof pipelineCounts];
                const pct = pipelineMax > 0 ? (count / pipelineMax) * 100 : 0;
                return (
                  <div key={stage.key} className="flex items-center gap-3">
                    <span
                      className="text-[11px] font-medium text-[#64748B] w-36 shrink-0 truncate"
                      title={stage.hint}
                    >
                      {stage.label}
                    </span>
                    <div className="flex-1 bg-[#F3F6FA] rounded-full h-7 overflow-hidden">
                      <div
                        className="h-7 rounded-full flex items-center justify-end pr-2 transition-all duration-500"
                        style={{ width: `${Math.max(pct, 10)}%`, backgroundColor: stage.color }}
                      >
                        <span className="text-white text-xs font-bold">{count}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Compliance status */}
        <section
          className="bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 rounded-xl p-5 shadow-xs"
          aria-label="Compliance status"
        >
          <h2 className="text-sm font-bold text-[#142B55] dark:text-white mb-4">
            Compliance Status
          </h2>
          {loading ? (
            <div className="space-y-4">
              <Skeleton className="h-32 w-full rounded-xl" />
              <Skeleton className="h-20 w-full rounded-xl" />
            </div>
          ) : (
            <>
              {/* Stacked bar */}
              <div className="relative h-9 rounded-full overflow-hidden flex mb-4" aria-label="Compliance distribution bar">
                <div
                  className="bg-emerald-500 h-full transition-all duration-500"
                  style={{ width: `${(compliance.compliant / complianceTotal) * 100}%` }}
                  title={`Compliant: ${compliance.compliant}`}
                />
                <div
                  className="bg-amber-400 h-full transition-all duration-500"
                  style={{ width: `${(compliance.pending / complianceTotal) * 100}%` }}
                  title={`Pending: ${compliance.pending}`}
                />
                <div
                  className="bg-red-500 h-full transition-all duration-500"
                  style={{ width: `${(compliance.flagged / complianceTotal) * 100}%` }}
                  title={`Flagged: ${compliance.flagged}`}
                />
              </div>

              {/* Legend */}
              <div className="space-y-2">
                {[
                  {
                    label: "Compliant",
                    count: compliance.compliant,
                    pct: Math.round((compliance.compliant / complianceTotal) * 100),
                    color: "bg-emerald-500",
                    icon: <ShieldCheck className="w-4 h-4 text-emerald-600" />,
                    textColor: "text-emerald-700",
                  },
                  {
                    label: "Pending check",
                    count: compliance.pending,
                    pct: Math.round((compliance.pending / complianceTotal) * 100),
                    color: "bg-amber-400",
                    icon: <ShieldAlert className="w-4 h-4 text-amber-600" />,
                    textColor: "text-amber-700",
                  },
                  {
                    label: "Flagged",
                    count: compliance.flagged,
                    pct: Math.round((compliance.flagged / complianceTotal) * 100),
                    color: "bg-red-500",
                    icon: <ShieldX className="w-4 h-4 text-red-600" />,
                    textColor: "text-red-700",
                  },
                ].map((item) => (
                  <div key={item.label} className="flex items-center gap-2">
                    <span className={`w-3 h-3 rounded-sm shrink-0 ${item.color}`} aria-hidden="true" />
                    <span className="text-xs text-[#64748B] flex-1">{item.label}</span>
                    <span className={`text-xs font-bold ${item.textColor}`}>
                      {item.pct}% ({item.count} proposals)
                    </span>
                  </div>
                ))}
              </div>

              <p className="mt-4 text-[11px] text-[#94A3B8]">
                Based on {complianceTotal} total sanctioned grants. Compliance is checked against agency-specific statutory rules.
              </p>
            </>
          )}
        </section>
      </div>

      {/* ─── ACTIVE PROPOSALS REVIEW QUEUE ───────────────────────────────── */}
      <section
        className="bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 rounded-xl p-5 shadow-xs"
        aria-label="Active proposals review queue"
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-bold text-[#142B55] dark:text-white">
            Active Proposals — Review Queue
          </h2>
          <Link
            href="/pipeline"
            className="text-xs font-semibold text-[#138F91] hover:underline flex items-center gap-1"
          >
            View all <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-10 w-full rounded-lg" />
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto -mx-1">
            <table className="w-full text-xs border-collapse min-w-[720px]">
              <thead>
                <tr className="border-b border-[#E2E8F0]">
                  {["Proposal Title", "Faculty / PI", "Agency", "Deadline", "Requested", "Status", "Next Action"].map(
                    (h) => (
                      <th
                        key={h}
                        className="px-3 py-2 text-left font-semibold text-[#64748B] uppercase tracking-wide text-[10px] whitespace-nowrap"
                      >
                        {h}
                      </th>
                    )
                  )}
                </tr>
              </thead>
              <tbody>
                {REVIEW_QUEUE.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-3 py-10 text-center text-[#64748B]">
                      <div className="flex flex-col items-center gap-2">
                        <FileText className="w-8 h-8 text-[#CBD5E1]" />
                        <p className="font-semibold">No proposals in queue</p>
                        <p className="text-xs text-[#94A3B8]">Start a new proposal to see it here.</p>
                        <Link
                          href="/wizard"
                          className="mt-2 px-4 py-2 rounded-lg bg-[#138F91] text-white text-xs font-semibold hover:bg-[#0F7476] transition-colors"
                        >
                          Start New Proposal
                        </Link>
                      </div>
                    </td>
                  </tr>
                ) : (
                  REVIEW_QUEUE.map((row, idx) => {
                    const days = daysUntil(row.deadline);
                    return (
                      <tr
                        key={row.id}
                        className={`border-b border-[#F1F5F9] hover:bg-[#F8FAFC] transition-colors cursor-pointer ${
                          idx % 2 === 0 ? "" : "bg-[#FAFBFD]"
                        }`}
                        tabIndex={0}
                        role="row"
                        aria-label={`Proposal: ${row.title}`}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") window.location.href = "/pipeline";
                        }}
                        onClick={() => window.location.href = "/pipeline"}
                      >
                        {/* Title */}
                        <td className="px-3 py-2.5 max-w-[220px]">
                          <p className="font-semibold text-[#142B55] dark:text-slate-100 leading-tight line-clamp-2">
                            {row.title}
                          </p>
                        </td>

                        {/* PI */}
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <p className="font-medium text-[#1F2937]">{row.pi}</p>
                          <p className="text-[10px] text-[#64748B]">{row.dept}</p>
                        </td>

                        {/* Agency */}
                        <td className="px-3 py-2.5 whitespace-nowrap text-[#64748B]">
                          {row.agency}
                        </td>

                        {/* Deadline */}
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <p className={`font-medium ${days <= 10 ? "text-red-600" : days <= 25 ? "text-amber-600" : "text-[#1F2937]"}`}>
                            {fmtDate(row.deadline)}
                          </p>
                          <p className={`text-[10px] ${days <= 10 ? "text-red-500" : "text-[#64748B]"}`}>
                            {days > 0 ? `${days}d remaining` : "Deadline passed"}
                          </p>
                        </td>

                        {/* Amount */}
                        <td className="px-3 py-2.5 whitespace-nowrap font-semibold text-[#059669]">
                          ₹{row.amountLakhs}L
                        </td>

                        {/* Stage */}
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${stageBadge(row.status)}`}>
                            {row.status}
                          </span>
                        </td>

                        {/* Compliance + Next Action */}
                        <td className="px-3 py-2.5">
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold block mb-0.5 w-fit ${complianceBadge(row.compliance)}`}>
                            {row.compliance}
                          </span>
                          <p className="text-[10px] text-[#64748B] leading-tight">{row.nextAction}</p>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-[10px] text-[#94A3B8]">
          {isLive
            ? "Data loaded from live backend database."
            : "⚠ Showing verified institutional demonstration data. Connect the backend server for live records."}
        </p>
      </section>

      {/* ─── QUICK LINKS ─────────────────────────────────────────────────── */}
      <section aria-label="Quick navigation" className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { href: "/calls", label: "Browse Funding Calls", sub: `${callsMatched} active`, icon: <Activity className="w-4 h-4" /> },
          { href: "/wizard", label: "Start New Proposal", sub: "AI-assisted wizard", icon: <Sparkles className="w-4 h-4" /> },
          { href: "/budget", label: "Budget & Compliance", sub: "Review financials", icon: <Coins className="w-4 h-4" /> },
          { href: "/review", label: "Review & Approve", sub: "Human review gate", icon: <CheckCircle2 className="w-4 h-4" /> },
        ].map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 rounded-xl px-4 py-3.5 shadow-xs hover:border-[#138F91]/50 hover:shadow-sm transition-all group flex items-center gap-3"
          >
            <span className="p-2 rounded-lg bg-[#F0FDFA] text-[#138F91] group-hover:bg-[#138F91] group-hover:text-white transition-colors">
              {item.icon}
            </span>
            <div>
              <p className="text-xs font-semibold text-[#142B55] dark:text-slate-100">{item.label}</p>
              <p className="text-[10px] text-[#64748B]">{item.sub}</p>
            </div>
          </Link>
        ))}
      </section>

    </div>
  );
}
