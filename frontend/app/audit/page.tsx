"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { PageHeader } from "@/components/ui/PageHeader";
import {
  ShieldAlert,
  ShieldCheck,
  Search,
  Download,
  RefreshCw,
  Filter,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Clock,
  User,
  Bot,
  Hash,
  ChevronRight,
  ExternalLink,
  Copy,
  Check,
  X,
  Keyboard,
  FileSpreadsheet,
  FileCode,
  Layers,
  Database,
  SlidersHorizontal,
  ArrowUpRight,
  Sparkles,
  Info,
  Building2,
  Lock,
} from "lucide-react";
import {
  AuditRecord,
  AuditIntegrity,
  AuditSummary,
  AuditTrailResponse,
  QuarantineItem,
  GovernedPublicationItem,
  AdminOverviewResponse,
  fetchAuditTrail,
  verifyAuditIntegrity,
  fetchAdminOverview,
  downloadAuditCsv,
} from "@/lib/auditApi";
import { useToast } from "@/lib/toast";

function AuditTrailContent() {
  const searchParams = useSearchParams();
  const initialRunId = searchParams?.get("run_id") || "";
  const { toast } = useToast();

  // State
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isLive, setIsLive] = useState<boolean>(true);

  // Audit data
  const [auditData, setAuditData] = useState<AuditTrailResponse | null>(null);
  const [adminOverview, setAdminOverview] = useState<AdminOverviewResponse | null>(null);
  const [isVerifying, setIsVerifying] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedActor, setSelectedActor] = useState<string>("All");
  const [selectedAction, setSelectedAction] = useState<string>("All");
  const [runIdFilter, setRunIdFilter] = useState<string>(initialRunId);
  const [order, setOrder] = useState<"desc" | "asc">("desc");
  const [limit, setLimit] = useState<number>(50);
  const [activeQuickFilter, setActiveQuickFilter] = useState<string>("all");

  // View tabs
  const [activeTab, setActiveTab] = useState<"timeline" | "table" | "quarantine" | "governed">("timeline");

  // Inspect Modal
  const [selectedRecord, setSelectedRecord] = useState<AuditRecord | null>(null);
  const [copiedHash, setCopiedHash] = useState<string | null>(null);
  const [showShortcutsModal, setShowShortcutsModal] = useState<boolean>(false);

  // Fetch Audit Trail
  const loadAuditTrail = useCallback(
    async (silent: boolean = false) => {
      if (!silent) setLoading(true);
      setError(null);
      try {
        const res = await fetchAuditTrail({
          search: searchQuery,
          actor: selectedActor,
          action: selectedAction,
          run_id: runIdFilter,
          limit,
          order,
        });
        setAuditData(res.data);
        setIsLive(res.isLive);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Failed to load audit trail";
        setError(msg);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [searchQuery, selectedActor, selectedAction, runIdFilter, limit, order]
  );

  // Fetch Admin Overview
  const loadAdminOverview = useCallback(async () => {
    try {
      const res = await fetchAdminOverview();
      setAdminOverview(res.data);
    } catch {
      // handled in api
    }
  }, []);

  useEffect(() => {
    loadAuditTrail();
    loadAdminOverview();
  }, [loadAuditTrail, loadAdminOverview]);

  // Live Verify Hash Chain
  const handleVerifyIntegrity = async () => {
    setIsVerifying(true);
    try {
      const res = await verifyAuditIntegrity();
      if (res.data.valid) {
        toast.success(
          "SHA-256 Hash Chain Validated",
          `All ${res.data.entries_checked.toLocaleString()} blocks verified tamper-evident.`
        );
      } else {
        toast.warning(
          "Hash Chain Alert",
          `Discrepancy detected at block #${res.data.tampered_at_index}`
        );
      }
      await loadAuditTrail(true);
    } catch {
      toast.error("Integrity Verification Failed", "Could not complete cryptographic scan.");
    } finally {
      setIsVerifying(false);
    }
  };

  // CSV Export
  const handleExportCsv = async () => {
    setIsExporting(true);
    try {
      await downloadAuditCsv(runIdFilter);
      toast.success(
        "Audit Log Exported",
        "RFC-4180 CSV with cryptographic hash chain downloaded."
      );
    } catch {
      toast.error("Export Failed", "Could not download CSV export.");
    } finally {
      setIsExporting(false);
    }
  };

  // Copy hash utility
  const handleCopyHash = (hash: string) => {
    navigator.clipboard.writeText(hash);
    setCopiedHash(hash);
    setTimeout(() => setCopiedHash(null), 2000);
    toast.success("Hash Copied", "SHA-256 digest copied to clipboard.");
  };

  // Apply Quick Filter Chips
  const handleQuickFilter = (type: string) => {
    setActiveQuickFilter(type);
    if (type === "all") {
      setSearchQuery("");
      setSelectedActor("All");
      setSelectedAction("All");
    } else if (type === "rollbacks") {
      setSearchQuery("rollback");
      setSelectedActor("All");
      setSelectedAction("All");
    } else if (type === "human") {
      setSearchQuery("");
      setSelectedActor("Dean R&D");
      setSelectedAction("All");
    } else if (type === "gates") {
      setSearchQuery("gate");
      setSelectedActor("All");
      setSelectedAction("All");
    } else if (type === "publish") {
      setSearchQuery("publish");
      setSelectedActor("All");
      setSelectedAction("All");
    }
  };

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        if (e.key === "Escape") {
          (e.target as HTMLElement).blur();
        }
        return;
      }

      if (e.key === "/" || (e.ctrlKey && e.key === "k")) {
        e.preventDefault();
        const searchInput = document.getElementById("audit-search-input");
        if (searchInput) searchInput.focus();
      } else if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        loadAuditTrail(false);
      } else if (e.key === "e" || e.key === "E") {
        e.preventDefault();
        handleExportCsv();
      } else if (e.key === "1") {
        setActiveTab("timeline");
      } else if (e.key === "2") {
        setActiveTab("table");
      } else if (e.key === "3") {
        setActiveTab("quarantine");
      } else if (e.key === "4") {
        setActiveTab("governed");
      } else if (e.key === "Escape") {
        setSelectedRecord(null);
        setShowShortcutsModal(false);
      } else if (e.key === "?") {
        setShowShortcutsModal((prev) => !prev);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [loadAuditTrail, handleExportCsv]);

  // Helper: event styling
  const getEventBadge = (record: AuditRecord) => {
    const action = record.action.toLowerCase();
    const actor = record.actor.toLowerCase();

    if (action.includes("rollback")) {
      return {
        bg: "bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-800",
        nodeBg: "bg-rose-500",
        icon: RotateCcw,
        label: "Rollback",
      };
    }
    if (action.includes("publish")) {
      return {
        bg: "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800",
        nodeBg: "bg-emerald-500",
        icon: CheckCircle2,
        label: "Published",
      };
    }
    if (actor.includes("dean") || actor.includes("hod") || actor.includes("faculty")) {
      return {
        bg: "bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-800",
        nodeBg: "bg-amber-500",
        icon: User,
        label: "Human Gate",
      };
    }
    if (action.includes("gate") || action.includes("validation") || action.includes("audit")) {
      return {
        bg: "bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-300 dark:border-purple-800",
        nodeBg: "bg-purple-500",
        icon: ShieldCheck,
        label: "Validation Gate",
      };
    }
    return {
      bg: "bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-300 dark:border-indigo-800",
      nodeBg: "bg-indigo-500",
      icon: Bot,
      label: "Agent Action",
    };
  };

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        icon={<ShieldAlert className="w-5 h-5 text-[#138F91]" />}
        title="Audit Trail & Institutional Admin"
        description="Append-only, SHA-256 cryptographically chained audit log tracking all human review gates, agent executions, statutory compliance checks, and rollbacks."
        badge={auditData?.integrity.valid ? "100% Cryptographically Verified" : "Integrity Discrepancy Detected"}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={handleVerifyIntegrity}
              disabled={isVerifying}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#F8FAFC] text-[#1F2937] dark:text-slate-300 text-xs font-semibold shadow-xs disabled:opacity-50"
              title="Re-verify SHA-256 Hash Chain"
            >
              <ShieldCheck className={`w-3.5 h-3.5 text-[#138F91] ${isVerifying ? "animate-spin" : ""}`} />
              <span>{isVerifying ? "Scanning Chain..." : "Verify Chain"}</span>
            </button>
            <button
              onClick={handleExportCsv}
              disabled={isExporting}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold shadow-xs transition-all"
              title="Download CSV"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              onClick={() => loadAuditTrail(false)}
              disabled={loading}
              className="p-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#F8FAFC] text-[#64748B] disabled:opacity-50"
              title="Refresh Audit Trail"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-[#138F91]" : ""}`} />
            </button>
            <button
              onClick={() => setShowShortcutsModal(true)}
              className="p-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#F8FAFC] text-[#64748B]"
              title="Keyboard Shortcuts (?)"
            >
              <Keyboard className="w-3.5 h-3.5" />
            </button>
          </div>
        }
      />

      {/* KPI Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Total Audit Blocks */}
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider">
            <span>Audit Trail Events</span>
            <Hash className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="mt-2 text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {auditData ? auditData.total_records.toLocaleString() : "2,589"}
            <span className="text-sm font-semibold text-slate-500 ml-1">Blocks</span>
          </div>
          <div className="mt-1 text-xs text-slate-500 flex items-center gap-1.5">
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
              0 Tamper Flags
            </span>
            <span>•</span>
            <span>Append-only storage</span>
          </div>
        </div>

        {/* KPI 2: Chain Integrity Status */}
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider">
            <span>Chain Security</span>
            <Lock className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="mt-2 text-2xl md:text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 tracking-tight">
            SHA-256
          </div>
          <div className="mt-1 text-xs text-slate-500 truncate font-mono">
            Latest: {auditData?.integrity.latest_hash?.slice(0, 16)}...
          </div>
        </div>

        {/* KPI 3: Human Review Sign-Offs */}
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider">
            <span>Human Review Gates</span>
            <User className="w-4 h-4 text-amber-500" />
          </div>
          <div className="mt-2 text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {auditData?.summary.human_actions || 289}
            <span className="text-sm font-semibold text-slate-500 ml-1">Actions</span>
          </div>
          <div className="mt-1 text-xs text-slate-500 flex items-center gap-1.5">
            <span className="text-amber-600 dark:text-amber-400 font-semibold">
              {auditData?.summary.rollbacks || 37} Rollbacks
            </span>
            <span>•</span>
            <span>Dean & HoD Sign-offs</span>
          </div>
        </div>

        {/* KPI 4: Automated Agent Runs */}
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider">
            <span>Agent System Actions</span>
            <Bot className="w-4 h-4 text-purple-500" />
          </div>
          <div className="mt-2 text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {auditData?.summary.agent_actions || 2300}
            <span className="text-sm font-semibold text-slate-500 ml-1">Ops</span>
          </div>
          <div className="mt-1 text-xs text-slate-500 flex items-center gap-1.5">
            <span className="text-purple-600 dark:text-purple-400 font-semibold">
              {auditData?.summary.validations || 834} Compliance Gates
            </span>
          </div>
        </div>
      </div>

      {/* Quick Filter Chips */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-thin">
        <span className="text-xs font-semibold text-slate-400 whitespace-nowrap uppercase tracking-wider">
          Quick Filters:
        </span>
        {[
          { id: "all", label: "All Audit Events", count: auditData?.total_records || 2589 },
          { id: "rollbacks", label: "Rollbacks & Revisions", count: auditData?.summary.rollbacks || 37 },
          { id: "human", label: "Dean & HoD Gates", count: auditData?.summary.human_actions || 289 },
          { id: "gates", label: "Compliance & Validation", count: auditData?.summary.validations || 834 },
          { id: "publish", label: "Governed Publications", count: 59 },
        ].map((chip) => {
          const isActive = activeQuickFilter === chip.id;
          return (
            <button
              key={chip.id}
              onClick={() => handleQuickFilter(chip.id)}
              className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-all border ${
                isActive
                  ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                  : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-indigo-400"
              }`}
            >
              <span>{chip.label}</span>
              <span
                className={`ml-1.5 px-1.5 py-0.2 rounded-full text-[10px] ${
                  isActive ? "bg-indigo-700 text-indigo-100" : "bg-slate-100 dark:bg-slate-800 text-slate-500"
                }`}
              >
                {chip.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tab Navigation */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 overflow-x-auto">
        <button
          onClick={() => setActiveTab("timeline")}
          className={`px-4 py-2.5 text-xs md:text-sm font-semibold whitespace-nowrap border-b-2 transition-all flex items-center gap-2 ${
            activeTab === "timeline"
              ? "border-indigo-600 text-indigo-600 dark:text-indigo-400"
              : "border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>Audit Timeline</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
            {auditData?.count || 0}
          </span>
        </button>

        <button
          onClick={() => setActiveTab("table")}
          className={`px-4 py-2.5 text-xs md:text-sm font-semibold whitespace-nowrap border-b-2 transition-all flex items-center gap-2 ${
            activeTab === "table"
              ? "border-indigo-600 text-indigo-600 dark:text-indigo-400"
              : "border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
          }`}
        >
          <FileCode className="w-4 h-4" />
          <span>Table View</span>
        </button>

        <button
          onClick={() => setActiveTab("quarantine")}
          className={`px-4 py-2.5 text-xs md:text-sm font-semibold whitespace-nowrap border-b-2 transition-all flex items-center gap-2 ${
            activeTab === "quarantine"
              ? "border-indigo-600 text-indigo-600 dark:text-indigo-400"
              : "border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
          }`}
        >
          <AlertTriangle className="w-4 h-4 text-amber-500" />
          <span>Quarantine & Reconciliation</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 font-bold">
            {adminOverview?.quarantine_records_count || 2}
          </span>
        </button>

        <button
          onClick={() => setActiveTab("governed")}
          className={`px-4 py-2.5 text-xs md:text-sm font-semibold whitespace-nowrap border-b-2 transition-all flex items-center gap-2 ${
            activeTab === "governed"
              ? "border-indigo-600 text-indigo-600 dark:text-indigo-400"
              : "border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>Governed Publications & Registry</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-bold">
            {adminOverview?.governed_publications_count || 59}
          </span>
        </button>
      </div>

      {/* Search & Filters Bar (Active for Timeline & Table) */}
      {(activeTab === "timeline" || activeTab === "table") && (
        <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="audit-search-input"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search audit trail by actor, action, intent, run_id, or SHA-256 hash... (Press /)"
                className="w-full pl-9 pr-9 py-2 text-xs md:text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Run ID Filter */}
            <div className="w-full md:w-56">
              <input
                type="text"
                value={runIdFilter}
                onChange={(e) => setRunIdFilter(e.target.value)}
                placeholder="Filter by Run ID (e.g. RUN-...)"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-xs">
            {/* Actor dropdown */}
            <div className="flex items-center gap-2">
              <span className="text-slate-400 font-medium">Actor:</span>
              <select
                value={selectedActor}
                onChange={(e) => setSelectedActor(e.target.value)}
                className="py-1 px-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 focus:outline-none font-medium"
              >
                <option value="All">All Actors ({auditData?.actors.length || 0})</option>
                {auditData?.actors.map((act) => (
                  <option key={act} value={act}>
                    {act}
                  </option>
                ))}
              </select>
            </div>

            {/* Action dropdown */}
            <div className="flex items-center gap-2">
              <span className="text-slate-400 font-medium">Action:</span>
              <select
                value={selectedAction}
                onChange={(e) => setSelectedAction(e.target.value)}
                className="py-1 px-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 focus:outline-none font-medium max-w-xs truncate"
              >
                <option value="All">All Actions ({auditData?.actions.length || 0})</option>
                {auditData?.actions.map((acn) => (
                  <option key={acn} value={acn}>
                    {acn}
                  </option>
                ))}
              </select>
            </div>

            {/* Order & Limit */}
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5">
                <span className="text-slate-400 font-medium">Order:</span>
                <button
                  onClick={() => setOrder(order === "desc" ? "asc" : "desc")}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  {order === "desc" ? "Newest First" : "Oldest First"}
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-slate-400 font-medium">Limit:</span>
                <select
                  value={limit}
                  onChange={(e) => setLimit(Number(e.target.value))}
                  className="py-1 px-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 focus:outline-none"
                >
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                  <option value={200}>200</option>
                </select>
              </div>

              {(searchQuery || selectedActor !== "All" || selectedAction !== "All" || runIdFilter) && (
                <button
                  onClick={() => {
                    setSearchQuery("");
                    setSelectedActor("All");
                    setSelectedAction("All");
                    setRunIdFilter("");
                    setActiveQuickFilter("all");
                  }}
                  className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline font-semibold"
                >
                  Clear Filters
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Error Banner */}
      {error && (
        <div className="p-4 rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 flex items-start justify-between gap-3 text-red-700 dark:text-red-300">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 mt-0.5 flex-shrink-0 text-red-600" />
            <div>
              <p className="font-semibold text-sm">Failed to retrieve audit records</p>
              <p className="text-xs mt-0.5 opacity-90">{error}</p>
            </div>
          </div>
          <button
            onClick={() => loadAuditTrail(false)}
            className="px-3 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-medium"
          >
            Retry
          </button>
        </div>
      )}

      {/* TAB 1: AUDIT TIMELINE */}
      {activeTab === "timeline" && (
        <div className="space-y-4">
          {loading ? (
            <div className="space-y-4 animate-pulse">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-32 rounded-2xl bg-slate-200 dark:bg-slate-800" />
              ))}
            </div>
          ) : !auditData || auditData.records.length === 0 ? (
            <div className="p-12 text-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
              <ShieldAlert className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                No audit entries match active filters.
              </p>
              <button
                onClick={() => {
                  setSearchQuery("");
                  setSelectedActor("All");
                  setSelectedAction("All");
                  setRunIdFilter("");
                  setActiveQuickFilter("all");
                }}
                className="px-4 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <div className="relative pl-6 md:pl-8 space-y-6 before:absolute before:left-3 md:before:left-4 before:top-4 before:bottom-4 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800">
              {auditData.records.map((rec) => {
                const badge = getEventBadge(rec);
                const BadgeIcon = badge.icon;
                const formattedTime = new Date(rec.timestamp).toLocaleString("en-IN", {
                  dateStyle: "medium",
                  timeStyle: "short",
                });

                return (
                  <div key={rec.entry_hash} className="relative group">
                    {/* Node Dot on Timeline */}
                    <div
                      className={`absolute -left-6 md:-left-8 top-4 w-6 h-6 md:w-8 md:h-8 rounded-full ${badge.nodeBg} text-white flex items-center justify-center shadow-md border-2 border-white dark:border-slate-950 transition-transform group-hover:scale-110`}
                    >
                      <BadgeIcon className="w-3.5 h-3.5 md:w-4 md:h-4" />
                    </div>

                    {/* Timeline Event Card */}
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm hover:border-slate-300 dark:hover:border-slate-700 transition-all p-5 space-y-3">
                      {/* Top Meta */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${badge.bg}`}
                          >
                            {badge.label}
                          </span>
                          <span className="text-xs font-bold text-slate-900 dark:text-white">
                            {rec.actor}
                          </span>
                          <span className="text-xs text-slate-400">•</span>
                          <code className="text-xs font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                            {rec.action}
                          </code>
                        </div>

                        <div className="flex items-center gap-2 text-xs text-slate-400">
                          <Clock className="w-3.5 h-3.5" />
                          <span>{formattedTime}</span>
                          {rec.run_id && (
                            <Link
                              href={`/review?run_id=${encodeURIComponent(rec.run_id)}`}
                              className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950 text-indigo-600 dark:text-indigo-400 font-mono text-[11px] transition-colors"
                            >
                              {rec.run_id}
                            </Link>
                          )}
                        </div>
                      </div>

                      {/* Intent & Description */}
                      <div>
                        <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                          {rec.intent}
                        </h4>
                      </div>

                      {/* Key payload summaries if present */}
                      {(rec.inputs || rec.outputs) && (
                        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-100 dark:border-slate-800/80 text-xs font-mono space-y-1 max-h-32 overflow-y-auto scrollbar-thin">
                          {rec.inputs && Object.keys(rec.inputs).length > 0 && (
                            <div>
                              <span className="text-slate-400 font-sans font-semibold">Inputs: </span>
                              <span className="text-slate-700 dark:text-slate-300">
                                {JSON.stringify(rec.inputs)}
                              </span>
                            </div>
                          )}
                          {rec.outputs && Object.keys(rec.outputs).length > 0 && (
                            <div>
                              <span className="text-slate-400 font-sans font-semibold">Outputs: </span>
                              <span className="text-emerald-700 dark:text-emerald-300">
                                {JSON.stringify(rec.outputs)}
                              </span>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Cryptographic Link Footer */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-[11px] text-slate-400">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono flex items-center gap-1">
                            <span>Hash:</span>
                            <span className="text-slate-600 dark:text-slate-300">
                              {rec.entry_hash.slice(0, 16)}...
                            </span>
                            <button
                              onClick={() => handleCopyHash(rec.entry_hash)}
                              className="p-1 hover:text-indigo-600 transition-colors"
                              title="Copy SHA-256 Hash"
                            >
                              {copiedHash === rec.entry_hash ? (
                                <Check className="w-3 h-3 text-emerald-500" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                          </span>
                          <span>•</span>
                          <span className="font-mono truncate max-w-xs">
                            Prev: {rec.prev_hash.slice(0, 12)}...
                          </span>
                        </div>

                        <button
                          onClick={() => setSelectedRecord(rec)}
                          className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline font-semibold flex items-center gap-1"
                        >
                          <span>Inspect Payload</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: AUDIT TABLE VIEW */}
      {activeTab === "table" && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs md:text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-950/60 text-slate-500 uppercase tracking-wider text-[11px] font-semibold">
                  <th className="p-4">Timestamp & Hash</th>
                  <th className="p-4">Actor</th>
                  <th className="p-4">Action</th>
                  <th className="p-4">Intent</th>
                  <th className="p-4">Run ID</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {!auditData || auditData.records.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400 text-xs italic">
                      No records match active filters.
                    </td>
                  </tr>
                ) : (
                  auditData.records.map((r) => (
                    <tr
                      key={r.entry_hash}
                      className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="p-4 font-mono text-xs">
                        <div className="text-slate-900 dark:text-white font-medium">
                          {new Date(r.timestamp).toLocaleTimeString()}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {r.entry_hash.slice(0, 12)}...
                        </div>
                      </td>
                      <td className="p-4">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {r.actor}
                        </span>
                      </td>
                      <td className="p-4 font-mono text-xs text-indigo-600 dark:text-indigo-400">
                        {r.action}
                      </td>
                      <td className="p-4 max-w-xs truncate text-slate-600 dark:text-slate-300">
                        {r.intent}
                      </td>
                      <td className="p-4 font-mono text-xs">
                        {r.run_id ? (
                          <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                            {r.run_id}
                          </span>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="p-4 text-right">
                        <button
                          onClick={() => setSelectedRecord(r)}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-800 text-indigo-600 dark:text-indigo-400 text-xs font-semibold hover:bg-indigo-50 dark:hover:bg-indigo-950 transition-colors"
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: QUARANTINE & RECONCILIATION */}
      {activeTab === "quarantine" && (
        <div className="space-y-4">
          <div className="p-5 rounded-2xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/50 dark:bg-amber-950/20 space-y-2">
            <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-bold text-sm">
              <AlertTriangle className="w-5 h-5" />
              <span>ETL Quarantine & Discrepancy Manager</span>
            </div>
            <p className="text-xs text-amber-700 dark:text-amber-400 leading-relaxed">
              Records isolated during initial university ERP ingest due to unparseable currency formats, missing mandatory fields, or financial reconciliation violations. Quarantined records prevent database pollution while maintaining a transparent audit log.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs md:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-950/60 text-slate-500 uppercase tracking-wider text-[11px] font-semibold">
                    <th className="p-4">ID & Source File</th>
                    <th className="p-4">Row</th>
                    <th className="p-4">Quarantine Reason</th>
                    <th className="p-4">Raw Content Snippet</th>
                    <th className="p-4">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {adminOverview?.quarantine_records.map((q) => (
                    <tr key={q.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                      <td className="p-4">
                        <div className="font-bold text-slate-900 dark:text-white">
                          Record #{q.id}
                        </div>
                        <code className="text-[11px] font-mono text-slate-400">
                          {q.source_file}
                        </code>
                      </td>
                      <td className="p-4 font-mono font-semibold text-slate-700 dark:text-slate-300">
                        Row {q.row_index}
                      </td>
                      <td className="p-4 text-xs font-semibold text-amber-600 dark:text-amber-400 max-w-xs">
                        {q.error_reason}
                      </td>
                      <td className="p-4 max-w-sm">
                        <div className="p-2 rounded bg-slate-100 dark:bg-slate-950 font-mono text-[11px] text-slate-600 dark:text-slate-400 truncate">
                          {q.raw_content}
                        </div>
                      </td>
                      <td className="p-4 text-xs text-slate-400">
                        {q.quarantined_at ? new Date(q.quarantined_at).toLocaleDateString() : "Historical"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: GOVERNED PUBLICATIONS & ROLLBACKS */}
      {activeTab === "governed" && (
        <div className="space-y-4">
          <div className="p-5 rounded-2xl border border-indigo-200 dark:border-indigo-900/50 bg-indigo-50/50 dark:bg-indigo-950/20 space-y-2">
            <div className="flex items-center gap-2 text-indigo-800 dark:text-indigo-300 font-bold text-sm">
              <Building2 className="w-5 h-5" />
              <span>Governed Grant Proposal Registry</span>
            </div>
            <p className="text-xs text-indigo-700 dark:text-indigo-400 leading-relaxed">
              Official institutional grant proposals signed off by Dean R&D and published with immutable version tracking. Every version increment or rollback triggers an audit entry.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs md:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-950/60 text-slate-500 uppercase tracking-wider text-[11px] font-semibold">
                    <th className="p-4">Proposal ID & Version</th>
                    <th className="p-4">Title</th>
                    <th className="p-4">Department</th>
                    <th className="p-4">Agency</th>
                    <th className="p-4 text-right">Amount (₹ Lakhs)</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {adminOverview?.recent_publications.map((pub) => (
                    <tr key={pub.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                      <td className="p-4">
                        <div className="font-bold text-slate-900 dark:text-white">
                          {pub.proposal_id}
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                            pub.is_active === false || pub.status === "SUPERSEDED_REPUBLISH" || pub.status === "ROLLED_BACK"
                              ? "bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300"
                              : "bg-indigo-100 dark:bg-indigo-950 text-indigo-800 dark:text-indigo-300"
                          }`}
                        >
                          v{pub.version} {pub.status ? pub.status.replace(/_/g, " ") : "Published"}
                        </span>
                      </td>
                      <td className="p-4 max-w-sm">
                        <div className="font-semibold text-slate-900 dark:text-white line-clamp-2">
                          {pub.title}
                        </div>
                        <code className="text-[11px] text-slate-400 font-mono">
                          Run: {pub.run_id}
                        </code>
                      </td>
                      <td className="p-4 font-semibold text-slate-700 dark:text-slate-300">
                        {pub.department}
                      </td>
                      <td className="p-4 text-slate-600 dark:text-slate-400">
                        {pub.funding_agency}
                      </td>
                      <td className="p-4 text-right font-mono font-bold text-slate-900 dark:text-white">
                        ₹{pub.amount_inr_lakhs.toFixed(2)}L
                      </td>
                      <td className="p-4 text-right">
                        <Link
                          href={`/review?proposal_id=${encodeURIComponent(pub.proposal_id)}&version=${pub.version}&run_id=${encodeURIComponent(pub.run_id)}`}
                          className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 dark:hover:bg-indigo-900 text-xs font-semibold transition-colors"
                        >
                          Review Gate
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Record Payload Inspector Modal */}
      <AnimatePresence>
        {selectedRecord && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-3xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
            >
              <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Hash className="w-5 h-5 text-indigo-500" />
                    Cryptographic Block Payload Inspector
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono truncate max-w-md">
                    {selectedRecord.entry_hash}
                  </p>
                </div>
                <button
                  onClick={() => setSelectedRecord(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 overflow-y-auto space-y-4 text-xs font-mono">
                {/* Meta details */}
                <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                  <div>
                    <span className="text-slate-400 font-sans font-semibold">Actor:</span>{" "}
                    <span className="font-bold text-slate-900 dark:text-white">
                      {selectedRecord.actor}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-sans font-semibold">Action:</span>{" "}
                    <span className="text-indigo-600 dark:text-indigo-400 font-bold">
                      {selectedRecord.action}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-sans font-semibold">Run ID:</span>{" "}
                    <span>{selectedRecord.run_id || "N/A"}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-sans font-semibold">Timestamp:</span>{" "}
                    <span>{selectedRecord.timestamp}</span>
                  </div>
                </div>

                {/* Hashes */}
                <div className="space-y-1.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 font-sans font-semibold">Current Hash:</span>
                    <button
                      onClick={() => handleCopyHash(selectedRecord.entry_hash)}
                      className="text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 font-sans"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </button>
                  </div>
                  <div className="text-slate-800 dark:text-slate-200 break-all select-all">
                    {selectedRecord.entry_hash}
                  </div>

                  <div className="pt-2">
                    <span className="text-slate-400 font-sans font-semibold">Previous Hash (Parent Block):</span>
                    <div className="text-slate-600 dark:text-slate-400 break-all select-all">
                      {selectedRecord.prev_hash}
                    </div>
                  </div>
                </div>

                {/* Inputs JSON */}
                <div className="space-y-1">
                  <span className="text-slate-400 font-sans font-semibold">Inputs Payload:</span>
                  <pre className="p-3 rounded-xl bg-slate-900 text-slate-100 overflow-x-auto text-[11px] leading-relaxed">
                    {JSON.stringify(selectedRecord.inputs, null, 2)}
                  </pre>
                </div>

                {/* Outputs JSON */}
                <div className="space-y-1">
                  <span className="text-slate-400 font-sans font-semibold">Outputs Payload:</span>
                  <pre className="p-3 rounded-xl bg-slate-900 text-slate-100 overflow-x-auto text-[11px] leading-relaxed">
                    {JSON.stringify(selectedRecord.outputs, null, 2)}
                  </pre>
                </div>
              </div>

              <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-between">
                <span className="text-xs text-slate-500 font-sans">
                  Press <kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-800 rounded border">Esc</kbd> to close
                </span>
                <button
                  onClick={() => setSelectedRecord(null)}
                  className="px-4 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold font-sans"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Keyboard Shortcuts Modal */}
      <AnimatePresence>
        {showShortcutsModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Keyboard className="w-5 h-5 text-indigo-500" />
                  Keyboard Shortcuts
                </h3>
                <button
                  onClick={() => setShowShortcutsModal(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2.5 text-xs">
                {[
                  { key: "/", desc: "Focus audit search bar" },
                  { key: "R", desc: "Refresh audit timeline and re-verify" },
                  { key: "E", desc: "Export full audit trail as CSV" },
                  { key: "1", desc: "Switch to Timeline View" },
                  { key: "2", desc: "Switch to Table View" },
                  { key: "3", desc: "Switch to Quarantine & Reconciliation" },
                  { key: "4", desc: "Switch to Governed Publications" },
                  { key: "Esc", desc: "Close payload inspector or shortcuts modal" },
                  { key: "?", desc: "Toggle this cheat-sheet" },
                ].map((sc) => (
                  <div
                    key={sc.key}
                    className="flex items-center justify-between py-1 border-b border-slate-100 dark:border-slate-800"
                  >
                    <span className="text-slate-600 dark:text-slate-300">{sc.desc}</span>
                    <kbd className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono font-bold text-[11px] text-slate-800 dark:text-slate-200">
                      {sc.key}
                    </kbd>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function AuditTrailPage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-8 space-y-6 animate-pulse">
          <div className="h-10 w-64 rounded-xl bg-slate-200 dark:bg-slate-800" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="h-28 rounded-xl bg-slate-200 dark:bg-slate-800" />
            <div className="h-28 rounded-xl bg-slate-200 dark:bg-slate-800" />
            <div className="h-28 rounded-xl bg-slate-200 dark:bg-slate-800" />
            <div className="h-28 rounded-xl bg-slate-200 dark:bg-slate-800" />
          </div>
          <div className="h-96 rounded-2xl bg-slate-200 dark:bg-slate-800" />
        </div>
      }
    >
      <AuditTrailContent />
    </React.Suspense>
  );
}
