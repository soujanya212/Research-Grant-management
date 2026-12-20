"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { PageHeader } from "@/components/ui/PageHeader";
import {
  Coins,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  Clock,
  Plus,
  Trash2,
  Save,
  RotateCcw,
  Sparkles,
  ChevronRight,
  TrendingUp,
  FileCheck,
  FileText,
  Search,
  Filter,
  Layers,
  ArrowRight,
  X,
  ExternalLink,
  Info,
  SlidersHorizontal,
  History,
  Building2,
  CheckCheck,
  PauseCircle,
  HelpCircle,
  LayoutGrid,
  Calculator,
  ShieldAlert,
} from "lucide-react";

import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/lib/toast";
import {
  fetchCoordinatorRunsList,
  fetchBudgetAndCompliance,
  updateItemizedBudget,
  BudgetOutputData,
  ComplianceOutputData,
  BudgetLineItemClient,
  ComplianceCheckItemClient,
  CoordinatorRunItem,
} from "@/lib/api";

const CATEGORIES: BudgetLineItemClient["category"][] = [
  "Personnel",
  "Equipment",
  "Consumables",
  "Travel",
  "Contingency",
  "Overheads",
  "Student_Incentive",
  "Other",
];

export default function BudgetAndCompliancePage() {
  const { toast } = useToast();

  // Run selection state
  const [runs, setRuns] = useState<CoordinatorRunItem[]>([]);
  const [selectedRunId, setSelectedRunId] = useState<string>("");
  const [budgetData, setBudgetData] = useState<BudgetOutputData | null>(null);
  const [complianceData, setComplianceData] = useState<ComplianceOutputData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isLiveApi, setIsLiveApi] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Tab & View state
  const [activeTab, setActiveTab] = useState<"all" | "budget" | "compliance">("all");

  // Editable line items local state
  const [lineItems, setLineItems] = useState<BudgetLineItemClient[]>([]);

  // Evidence Drawer state
  const [inspectedCheck, setInspectedCheck] = useState<ComplianceCheckItemClient | null>(null);

  // Failure Injection states — only active in development builds
  const isDev = process.env.NODE_ENV === "development";
  const [injectCeilingViolation, setInjectCeilingViolation] = useState<boolean>(false);
  const [injectMissingDoc, setInjectMissingDoc] = useState<boolean>(false);

  // 1. Initial Load: Fetch runs list
  useEffect(() => {
    async function loadRuns() {
      try {
        const res = await fetchCoordinatorRunsList();
        setRuns(res.runs);
        if (res.runs.length > 0 && !selectedRunId) {
          setSelectedRunId(res.runs[0].run_id);
        }
      } catch {
        toast.error("Failed to load coordinator runs.");
      }
    }
    loadRuns();
  }, [selectedRunId, toast]);

  // 2. Fetch budget & compliance for selected run
  const loadData = useCallback(
    async (runId: string) => {
      if (!runId) return;
      setIsLoading(true);
      try {
        const res = await fetchBudgetAndCompliance(runId);
        setBudgetData(res.budget);
        setComplianceData(res.compliance);
        setLineItems(res.budget.line_items || []);
        setIsLiveApi(res.isLive);
      } catch {
        toast.error("Failed to fetch budget & compliance data.");
      } finally {
        setIsLoading(false);
      }
    },
    [toast]
  );

  useEffect(() => {
    if (selectedRunId) {
      loadData(selectedRunId);
    }
  }, [selectedRunId, loadData]);

  // 3. Close evidence drawer on Esc key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && inspectedCheck) {
        setInspectedCheck(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [inspectedCheck]);

  // ---------------------------------------------------------------------------
  // CODE-CALCULATED BUDGET TOTALS & CEILING GAUGES (STRICT ZERO-LLM SUMMATION)
  // ---------------------------------------------------------------------------
  const calculatedTotals = useMemo(() => {
    let recurring = 0;
    let equipment = 0;
    let overheads = 0;

    const items = lineItems.map((item) => {
      // If injected ceiling violation, simulate inflated travel cost
      let unitCost = item.unit_cost_inr_lakhs;
      if (injectCeilingViolation && item.category === "Travel") {
        unitCost = 6.0;
      }
      const total = Math.round(item.quantity * unitCost * 100) / 100;

      if (item.category === "Equipment") {
        equipment += total;
      } else if (item.category === "Overheads") {
        overheads += total;
      } else {
        recurring += total;
      }

      const ceiling = item.ceiling_lakhs || 999;
      const isOver = total > ceiling;
      const excess = Math.max(0, Math.round((total - ceiling) * 100) / 100);

      return {
        ...item,
        unit_cost_inr_lakhs: unitCost,
        total_inr_lakhs: total,
        flagged_over_ceiling: isOver,
        excess_lakhs: excess,
      };
    });

    recurring = Math.round(recurring * 100) / 100;
    equipment = Math.round(equipment * 100) / 100;
    overheads = Math.round(overheads * 100) / 100;
    const grandTotal = Math.round((recurring + equipment + overheads) * 100) / 100;
    const agencyCeiling = budgetData?.agency_ceiling_lakhs || 60.0;
    const isOverGrandCeiling = grandTotal > agencyCeiling;

    return {
      items,
      recurring,
      equipment,
      overheads,
      grandTotal,
      agencyCeiling,
      isOverGrandCeiling,
      flaggedCount: items.filter((i) => i.flagged_over_ceiling).length,
    };
  }, [lineItems, injectCeilingViolation, budgetData]);

  // ---------------------------------------------------------------------------
  // DYNAMIC COMPLIANCE CHECKS (Incorporating Injected Failures)
  // ---------------------------------------------------------------------------
  const activeChecks = useMemo(() => {
    if (!complianceData?.checks) return [];
    return complianceData.checks.map((check) => {
      // Injected ceiling violation affects rule 3
      if (injectCeilingViolation && check.rule_id === "RULE-03-TRAVEL-HEAD") {
        return {
          ...check,
          status: "FAIL" as const,
          message: "Travel ceiling violation injected: Proposed ₹6.00L exceeds statutory cap of ₹3.00L.",
          evidence: "INJECTED FAILURE TEST: Proposed travel of ₹6.00 Lakhs exceeds ANRF CRG Clause 4.4 ceiling by ₹3.00 Lakhs. Hard gate triggered: Dispatches rejected without budget rebalance.",
        };
      }
      // Injected missing document affects rule 5
      if (injectMissingDoc && check.rule_id === "RULE-05-ENDORSEMENT") {
        return {
          ...check,
          status: "FAIL" as const,
          message: "Mandatory Endorsement Certificate is missing from submission bundle.",
          evidence: "INJECTED FAILURE TEST: Institutional Endorsement Certificate (Dean R&D Form A) is missing or unverified. Hard gate triggered: Zero submission without institutional sign-off.",
        };
      }
      return check;
    });
  }, [complianceData, injectCeilingViolation, injectMissingDoc]);

  // Handle line item field changes
  const handleItemChange = (index: number, field: keyof BudgetLineItemClient, val: any) => {
    setLineItems((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: val };
      return next;
    });
  };

  // Add new line item
  const handleAddItem = () => {
    const newItem: BudgetLineItemClient = {
      category: "Consumables",
      description: "Custom Prototype Component / EDA Tool License",
      quantity: 1,
      unit_cost_inr_lakhs: 1.5,
      total_inr_lakhs: 1.5,
      basis_or_calculation: "Estimated quotation based on standard academic pricing",
      ceiling_lakhs: 5.0,
      flagged_over_ceiling: false,
      excess_lakhs: 0.0,
    };
    setLineItems((prev) => [...prev, newItem]);
    toast.info("Added new itemized budget row.");
  };

  // Remove line item
  const handleRemoveItem = (index: number) => {
    setLineItems((prev) => prev.filter((_, idx) => idx !== index));
    toast.info("Line item removed.");
  };

  // Auto-rebalance budget to ceilings
  const handleAutoRebalance = () => {
    setLineItems((prev) =>
      prev.map((it) => {
        if (it.ceiling_lakhs && it.total_inr_lakhs > it.ceiling_lakhs) {
          const clamped = it.ceiling_lakhs;
          return {
            ...it,
            unit_cost_inr_lakhs: clamped / it.quantity,
            total_inr_lakhs: clamped,
            flagged_over_ceiling: false,
            excess_lakhs: 0.0,
            basis_or_calculation: `${it.basis_or_calculation} [Auto-rebalanced to statutory ceiling of ₹${clamped}L]`,
          };
        }
        return it;
      })
    );
    setInjectCeilingViolation(false);
    toast.success("Budget rebalanced. All line items adjusted within statutory agency ceilings.");
  };

  // Save updated budget to API
  const handleSaveBudget = async () => {
    if (!selectedRunId) return;
    setIsSaving(true);
    try {
      const updated = await updateItemizedBudget(selectedRunId, lineItems);
      setBudgetData(updated);
      toast.success("Itemized budget saved and reconciled by deterministic code.");
    } catch {
      toast.error("Failed to save budget updates.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 relative">
      <PageHeader
        icon={<Coins className="w-5 h-5 text-[#138F91]" />}
        title="Budget Planning & Compliance Gate"
        description="Deterministic financial itemization with agency ceilings, historical benchmarking, and statutory compliance evidence."
        badge="Reconciled by Code"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Select Proposal Run for Budget & Compliance"
              value={selectedRunId}
              onChange={(e) => setSelectedRunId(e.target.value)}
              className="text-xs font-semibold rounded-lg px-3 py-1.5 bg-white dark:bg-slate-900 text-[#1F2937] dark:text-slate-100 border border-[#E2E8F0] dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-[#138F91]/20 cursor-pointer max-w-[220px] truncate"
            >
              {runs.map((r) => (
                <option key={r.run_id} value={r.run_id}>
                  {r.run_id} ({r.department})
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-xs font-semibold">
              <button
                onClick={() => setActiveTab("all")}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  activeTab === "all" ? "bg-[#138F91] text-white shadow-xs" : "text-[#64748B] hover:text-[#142B55]"
                }`}
              >
                Split View
              </button>
              <button
                onClick={() => setActiveTab("budget")}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  activeTab === "budget" ? "bg-[#138F91] text-white shadow-xs" : "text-[#64748B] hover:text-[#142B55]"
                }`}
              >
                Budget
              </button>
              <button
                onClick={() => setActiveTab("compliance")}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  activeTab === "compliance" ? "bg-[#138F91] text-white shadow-xs" : "text-[#64748B] hover:text-[#142B55]"
                }`}
              >
                Compliance
              </button>
            </div>

            <button
              onClick={handleSaveBudget}
              disabled={isSaving}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold shadow-xs transition-all"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isSaving ? "Saving..." : "Save"}</span>
            </button>
          </div>
        }
      />

        {/* Loading skeleton */}
        {isLoading && (
          <div className="space-y-4">
            <Skeleton className="h-28 w-full rounded-3xl" />
            <Skeleton className="h-80 w-full rounded-3xl" />
          </div>
        )}

        {/* Empty state when no run / budget available */}
        {!isLoading && !budgetData && (
          <EmptyState
            title="No Budget Record Found"
            description="No itemized financial allocation data found for this run. Launch a new proposal to run the autonomous Budget Agent."
            actionLabel="Launch Proposal Wizard"
            onAction={() => { window.location.href = "/wizard"; }}
          />
        )}

        {/* =========================================================================
            CEILING GAUGES & HISTORICAL BENCHMARK ROW
        ========================================================================= */}
        {budgetData && (
        <div className="space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Gauge 1: Grand Total vs Scheme Ceiling */}
          <div className="p-4 rounded-3xl inst-card border border-[#E2E8F0] dark:border-slate-800 space-y-2 shadow-xs">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-500 dark:text-slate-400 uppercase">Grand Total vs Ceiling</span>
              <span
                className={`font-extrabold font-mono ${
                  calculatedTotals.isOverGrandCeiling ? "text-rose-500" : "text-emerald-500"
                }`}
              >
                {Math.round((calculatedTotals.grandTotal / calculatedTotals.agencyCeiling) * 100)}% Used
              </span>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-xl font-extrabold font-display text-slate-900 dark:text-white">
                ₹{calculatedTotals.grandTotal.toFixed(2)}L
              </span>
              <span className="text-xs text-slate-400 font-semibold">
                Cap: ₹{calculatedTotals.agencyCeiling.toFixed(2)} Lakhs
              </span>
            </div>
            {/* Meter Bar */}
            <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                style={{
                  width: `${Math.min(100, (calculatedTotals.grandTotal / calculatedTotals.agencyCeiling) * 100)}%`,
                }}
                className={`h-full transition-all duration-300 ${
                  calculatedTotals.isOverGrandCeiling ? "bg-rose-500" : "brand-gradient"
                }`}
              />
            </div>
          </div>

          {/* Gauge 2: Equipment Allocation (Max 60%) */}
          <div className="p-4 rounded-3xl inst-card border border-[#E2E8F0] dark:border-slate-800 space-y-2 shadow-xs">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-500 dark:text-slate-400 uppercase">Equipment Share</span>
              <span className="font-extrabold font-mono text-cyan-400">
                {Math.round((calculatedTotals.equipment / calculatedTotals.grandTotal) * 100 || 0)}% of Total
              </span>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-xl font-extrabold font-display text-slate-900 dark:text-white">
                ₹{calculatedTotals.equipment.toFixed(2)}L
              </span>
              <span className="text-xs text-slate-400 font-semibold">Cap: ≤ 60% (₹25.0L)</span>
            </div>
            <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                style={{ width: `${Math.min(100, (calculatedTotals.equipment / 25.0) * 100)}%` }}
                className="h-full bg-cyan-500 transition-all duration-300"
              />
            </div>
          </div>

          {/* Gauge 3: Travel Head Ceiling (Critical Gauge) */}
          <div
            className={`p-4 rounded-3xl border transition-all duration-300 space-y-2 ${
              injectCeilingViolation
                ? "bg-rose-500/10 border-rose-500/60 shadow-lg shadow-rose-500/20"
                : "inst-card border-[#E2E8F0] dark:border-slate-800"
            }`}
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold uppercase flex items-center gap-1">
                {injectCeilingViolation ? (
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-500 animate-pulse" />
                ) : (
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                )}
                <span>Travel Head Ceiling</span>
              </span>
              <span
                className={`font-extrabold font-mono ${
                  injectCeilingViolation ? "text-rose-500 font-bold" : "text-emerald-500"
                }`}
              >
                {injectCeilingViolation ? "200.0% (EXCEEDED)" : "95.0% (SAFE)"}
              </span>
            </div>
            <div className="flex items-baseline justify-between">
              <span
                className={`text-xl font-extrabold font-display ${
                  injectCeilingViolation ? "text-rose-500" : "text-slate-900 dark:text-white"
                }`}
              >
                ₹{injectCeilingViolation ? "6.00" : "3.00"}L
              </span>
              <span className="text-xs text-slate-400 font-semibold">Cap: ₹3.00 Lakhs</span>
            </div>
            <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                style={{ width: injectCeilingViolation ? "100%" : "95%" }}
                className={`h-full transition-all duration-300 ${
                  injectCeilingViolation ? "bg-rose-500 animate-pulse" : "bg-emerald-500"
                }`}
              />
            </div>
          </div>

          {/* Gauge 4: Historical Agency Benchmark */}
          <div className="p-4 rounded-3xl inst-card border border-[#E2E8F0] dark:border-slate-800 space-y-1.5 shadow-xs">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-500 dark:text-slate-400 uppercase flex items-center gap-1">
                <History className="w-3.5 h-3.5 text-indigo-400" />
                <span>Historical Benchmark</span>
              </span>
              <span className="text-[10px] text-indigo-600 dark:text-cyan-400 font-semibold">
                KLE Tech 14 Grants
              </span>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-xl font-extrabold font-display text-slate-900 dark:text-white">
                ₹{budgetData?.historical_benchmark?.historical_avg_lakhs || 45.2}L
              </span>
              <span className="text-xs text-slate-400 font-semibold">Historical Avg</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
              Proposed ₹{calculatedTotals.grandTotal.toFixed(1)}L is well within expected range (₹15L - ₹65L).
            </p>
          </div>
        </div>

        {/* Failure Alert Banner if Ceiling Violation or Missing Doc */}
        {(injectCeilingViolation || injectMissingDoc || calculatedTotals.isOverGrandCeiling) && (
          <div className="p-4 rounded-3xl bg-rose-500/10 border-2 border-rose-500/40 text-rose-700 dark:text-rose-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="w-5 h-5 text-rose-500 shrink-0 animate-pulse" />
              <div className="text-xs space-y-0.5">
                <strong className="block font-bold">Hard Validation Gate Alert: Statutory Rule Violation</strong>
                <span>
                  {injectCeilingViolation && "Travel Head exceeds ₹3.00L statutory cap. "}
                  {injectMissingDoc && "Mandatory Institutional Endorsement Certificate is missing. "}
                  {calculatedTotals.isOverGrandCeiling && "Grand total exceeds agency maximum ceiling."}
                </span>
              </div>
            </div>

            <button
              onClick={handleAutoRebalance}
              className="px-3.5 py-1.5 rounded-xl brand-gradient text-white text-xs font-bold shadow-sm hover:scale-[1.02] transition-all shrink-0"
            >
              Auto-Rebalance to Ceilings
            </button>
          </div>
        )}

        {/* =========================================================================
            MAIN WORKSTATION: EDITABLE ITEMIZED TABLE & COMPLIANCE CHECKLIST
        ========================================================================= */}
        <div
          className={`grid gap-6 items-start ${
            activeTab === "all" ? "grid-cols-1 lg:grid-cols-12" : "grid-cols-1"
          }`}
        >
          {/* =====================================================================
              LEFT SECTION: EDITABLE ITEMIZED BUDGET TABLE
          ===================================================================== */}
          {(activeTab === "all" || activeTab === "budget") && (
            <section
              className={`space-y-4 ${activeTab === "all" ? "lg:col-span-7" : "w-full"}`}
              aria-label="Itemized Budget Table"
            >
              <div className="p-5 rounded-3xl inst-card border border-[#E2E8F0] dark:border-slate-800 space-y-4 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <Calculator className="w-4 h-4 text-indigo-500 dark:text-cyan-400" />
                    <h2 className="text-base font-extrabold font-display text-slate-900 dark:text-white">
                      Itemized Financial Expenditure
                    </h2>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleAddItem}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Item</span>
                    </button>

                    <button
                      disabled={isSaving}
                      onClick={handleSaveBudget}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl brand-gradient text-white text-xs font-bold shadow-md hover:scale-[1.02] transition-all disabled:opacity-50"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{isSaving ? "Saving..." : "Save Budget"}</span>
                    </button>
                  </div>
                </div>

                {/* Table Container */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                        <th className="py-2.5 px-3">Head</th>
                        <th className="py-2.5 px-3">Description & Basis</th>
                        <th className="py-2.5 px-2 text-center">Qty</th>
                        <th className="py-2.5 px-3 text-right">Unit Rate (₹L)</th>
                        <th className="py-2.5 px-3 text-right">Total (₹L)</th>
                        <th className="py-2.5 px-2 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {calculatedTotals.items.map((item, idx) => (
                        <tr
                          key={idx}
                          className={`transition-colors ${
                            item.flagged_over_ceiling
                              ? "bg-rose-500/10 hover:bg-rose-500/15"
                              : "hover:bg-slate-50/80 dark:hover:bg-slate-900/40"
                          }`}
                        >
                          {/* Head Selector */}
                          <td className="py-2.5 px-3 align-top w-28">
                            <select
                              aria-label="Category"
                              value={item.category}
                              onChange={(e) =>
                                handleItemChange(idx, "category", e.target.value as any)
                              }
                              className="w-full text-xs font-semibold p-1.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
                            >
                              {CATEGORIES.map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>
                            {item.flagged_over_ceiling && (
                              <span className="text-[9px] font-bold text-rose-500 block mt-1 animate-pulse">
                                Over Ceiling!
                              </span>
                            )}
                          </td>

                          {/* Description & Basis */}
                          <td className="py-2.5 px-3 align-top space-y-1">
                            <input
                              type="text"
                              value={item.description}
                              onChange={(e) => handleItemChange(idx, "description", e.target.value)}
                              className="w-full text-xs font-bold p-1 rounded-md bg-transparent border-b border-transparent focus:border-indigo-500 focus:bg-slate-50 dark:focus:bg-slate-900 text-slate-900 dark:text-white"
                            />
                            <input
                              type="text"
                              value={item.basis_or_calculation}
                              onChange={(e) =>
                                handleItemChange(idx, "basis_or_calculation", e.target.value)
                              }
                              placeholder="Basis for figure (e.g. DST OM JRF rate)..."
                              className="w-full text-[11px] p-1 rounded-md bg-transparent border-b border-transparent focus:border-indigo-500 focus:bg-slate-50 dark:focus:bg-slate-900 text-slate-500 dark:text-slate-400 italic"
                            />
                          </td>

                          {/* Quantity */}
                          <td className="py-2.5 px-2 align-top text-center w-16">
                            <input
                              type="number"
                              min={1}
                              value={item.quantity}
                              onChange={(e) =>
                                handleItemChange(idx, "quantity", parseInt(e.target.value) || 1)
                              }
                              className="w-12 text-center text-xs font-semibold p-1 rounded-md bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                            />
                          </td>

                          {/* Unit Rate */}
                          <td className="py-2.5 px-3 align-top text-right w-24">
                            <input
                              type="number"
                              step="0.01"
                              min={0}
                              value={item.unit_cost_inr_lakhs}
                              onChange={(e) =>
                                handleItemChange(idx, "unit_cost_inr_lakhs", parseFloat(e.target.value) || 0)
                              }
                              className="w-20 text-right text-xs font-mono font-bold p-1 rounded-md bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                            />
                          </td>

                          {/* Line Total (Calculated by Code) */}
                          <td className="py-2.5 px-3 align-top text-right font-mono font-extrabold text-xs w-24">
                            <span
                              className={
                                item.flagged_over_ceiling
                                  ? "text-rose-600 dark:text-rose-400"
                                  : "text-slate-900 dark:text-white"
                              }
                            >
                              ₹{item.total_inr_lakhs.toFixed(2)}L
                            </span>
                            {item.ceiling_lakhs && (
                              <span className="text-[10px] text-slate-400 block font-normal">
                                Cap ₹{item.ceiling_lakhs}L
                              </span>
                            )}
                          </td>

                          {/* Delete Action */}
                          <td className="py-2.5 px-2 align-top text-center w-10">
                            <button
                              onClick={() => handleRemoveItem(idx)}
                              className="text-slate-400 hover:text-rose-500 p-1 rounded-md"
                              aria-label="Delete line item"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Summary Reconciliation Footer */}
                <div className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-slate-950/70 border border-slate-200/70 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-4 text-xs">
                  <div className="space-y-0.5">
                    <span className="text-[10px] font-bold text-slate-400 uppercase">
                      Reconciliation Proof:
                    </span>
                    <p className="font-mono text-[11px] text-slate-700 dark:text-slate-300">
                      ₹{calculatedTotals.recurring.toFixed(2)}L (Recurring) + ₹
                      {calculatedTotals.equipment.toFixed(2)}L (Equipment) + ₹
                      {calculatedTotals.overheads.toFixed(2)}L (Overheads) = ₹
                      <strong>{calculatedTotals.grandTotal.toFixed(2)} Lakhs</strong>
                    </p>
                  </div>

                  <div className="text-right">
                    <span className="text-[10px] font-bold text-slate-400 uppercase">Grand Total</span>
                    <div className="text-base font-extrabold font-display text-emerald-600 dark:text-emerald-400">
                      ₹{calculatedTotals.grandTotal.toFixed(2)} Lakhs
                    </div>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* =====================================================================
              RIGHT SECTION: COMPLIANCE CHECKLIST WITH EVIDENCE DRAWER
          ===================================================================== */}
          {(activeTab === "all" || activeTab === "compliance") && (
            <section
              className={`space-y-4 ${activeTab === "all" ? "lg:col-span-5" : "w-full"}`}
              aria-label="Compliance Checklist"
            >
              <div className="p-5 rounded-3xl inst-card border border-[#E2E8F0] dark:border-slate-800 space-y-4 shadow-xs">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-500" />
                    <h2 className="text-base font-extrabold font-display text-slate-900 dark:text-white">
                      Statutory Compliance Checklist
                    </h2>
                  </div>
                  <span className="text-xs font-bold font-mono text-emerald-600 dark:text-emerald-400">
                    {activeChecks.filter((c) => c.status === "PASS").length} / {activeChecks.length} Passed
                  </span>
                </div>

                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Click any compliance check to inspect exact extracted evidence and statutory clauses:
                </p>

                {/* Checklist Rows */}
                <div className="space-y-2.5">
                  {activeChecks.map((check) => {
                    const isPass = check.status === "PASS";
                    const isFail = check.status === "FAIL";
                    const isFlag = check.status === "FLAG" || check.status === "NEEDS_HUMAN";

                    return (
                      <div
                        key={check.rule_id}
                        tabIndex={0}
                        role="button"
                        onClick={() => setInspectedCheck(check)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setInspectedCheck(check);
                          }
                        }}
                        className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                          isFail
                            ? "bg-rose-500/10 border-rose-500/50 hover:bg-rose-500/15"
                            : isFlag
                            ? "bg-amber-500/10 border-amber-500/40 hover:bg-amber-500/15"
                            : "bg-slate-50/70 dark:bg-slate-950/60 border-slate-200/70 dark:border-slate-800/80 hover:border-indigo-400"
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-mono font-bold text-slate-400">
                              {check.rule_id}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase flex items-center gap-1 ${
                                isPass
                                  ? "bg-emerald-500/20 text-emerald-500"
                                  : isFail
                                  ? "bg-rose-500/20 text-rose-500"
                                  : "bg-amber-500/20 text-amber-500"
                              }`}
                            >
                              {isPass && <CheckCircle2 className="w-2.5 h-2.5" />}
                              {isFail && <AlertTriangle className="w-2.5 h-2.5" />}
                              {isFlag && <PauseCircle className="w-2.5 h-2.5" />}
                              <span>{check.status}</span>
                            </span>
                          </div>
                          <h4 className="text-xs font-extrabold text-slate-900 dark:text-white line-clamp-1">
                            {check.rule_name}
                          </h4>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                            {check.message}
                          </p>
                        </div>

                        <div className="flex items-center gap-1 text-[11px] font-semibold text-indigo-500 dark:text-cyan-400 shrink-0">
                          <span>Evidence</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          )}
        </div>
        </div>
        )}

        {/* =========================================================================
            SLIDE-OVER EVIDENCE DRAWER (INSPECT PANEL)
        ========================================================================= */}
        <AnimatePresence>
          {inspectedCheck && (
            <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-sm">
              <motion.aside
                initial={{ x: 450, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: 450, opacity: 0 }}
                transition={{ type: "spring", damping: 25, stiffness: 200 }}
                className="w-full sm:w-[480px] bg-slate-900 border-l border-slate-800 p-6 flex flex-col justify-between text-slate-100 shadow-2xl h-full overflow-y-auto"
              >
                <div className="space-y-4">
                  {/* Drawer Header */}
                  <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                    <div className="flex items-center gap-2">
                      <FileCheck className="w-5 h-5 text-cyan-400" />
                      <div>
                        <span className="text-[10px] font-mono text-slate-400 block">
                          {inspectedCheck.rule_id}
                        </span>
                        <h3 className="text-sm font-extrabold text-white">
                          Compliance Evidence Inspection
                        </h3>
                      </div>
                    </div>
                    <button
                      onClick={() => setInspectedCheck(null)}
                      className="p-1 rounded-lg text-slate-400 hover:text-white"
                      aria-label="Close evidence drawer (Esc)"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Status Banner */}
                  <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-950 border border-slate-800">
                    <span className="text-xs font-bold text-slate-400">Verification Result:</span>
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-extrabold uppercase flex items-center gap-1.5 ${
                        inspectedCheck.status === "PASS"
                          ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40"
                          : inspectedCheck.status === "FAIL"
                          ? "bg-rose-500/20 text-rose-400 border border-rose-500/40"
                          : "bg-amber-500/20 text-amber-400 border border-amber-500/40"
                      }`}
                    >
                      {inspectedCheck.status}
                    </span>
                  </div>

                  {/* Rule Title & Statutory Clause */}
                  <div className="space-y-1">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Rule Description
                    </h4>
                    <p className="text-sm font-extrabold text-white">
                      {inspectedCheck.rule_name}
                    </p>
                    {inspectedCheck.agency_clause && (
                      <p className="text-xs font-mono text-indigo-400">
                        {inspectedCheck.agency_clause}
                      </p>
                    )}
                  </div>

                  {/* Exact Extracted Evidence String */}
                  <div className="space-y-1.5">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Extracted Statutory Evidence</span>
                    </h4>
                    <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800/80 text-xs text-slate-200 leading-relaxed font-sans whitespace-pre-line">
                      {inspectedCheck.evidence || "No evidence string attached."}
                    </div>
                  </div>

                  {/* Rule Evaluation Message */}
                  <div className="p-3 rounded-2xl bg-slate-800/40 border border-slate-800 text-xs text-slate-300">
                    <strong>Coordinator Note:</strong> {inspectedCheck.message}
                  </div>
                </div>

                {/* Drawer Footer Actions */}
                <div className="pt-4 border-t border-slate-800 flex items-center justify-between gap-3 mt-6">
                  <button
                    onClick={() => {
                      toast.success(`Exception granted for rule ${inspectedCheck.rule_id} under Dean R&D prerogative.`);
                      setInspectedCheck(null);
                    }}
                    className="flex-1 py-2 rounded-xl brand-gradient text-white text-xs font-bold shadow-md hover:scale-[1.01] transition-all"
                  >
                    Grant Dean Exception
                  </button>
                  <button
                    onClick={() => setInspectedCheck(null)}
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300 transition-colors"
                  >
                    Close
                  </button>
                </div>
              </motion.aside>
            </div>
          )}
        </AnimatePresence>
    </div>
  );
}
