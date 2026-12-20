"use client";

import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { PageHeader } from "@/components/ui/PageHeader";
import { GitBranch,
  Filter,
  Search,
  RefreshCw,
  Plus,
  ArrowRight,
  ArrowLeft,
  Calendar,
  DollarSign,
  User,
  Building2,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ExternalLink,
  ShieldAlert,
  ShieldCheck,
  FileText,
  Sparkles,
  Layers,
  ChevronRight,
  Info,
  X,
  Keyboard,
  Award,
} from "lucide-react";
import { useThemeContext } from "@/lib/theme";
import { useToast } from "@/lib/toast";
import {
  PipelineCardItem,
  PipelineStage,
  FALLBACK_PIPELINE_CARDS,
  fetchPipelineCards,
  movePipelineCard,
} from "@/lib/api";
import { DeadlineChip } from "@/components/ui/DeadlineChip";
import { ComplianceRing } from "@/components/ui/ComplianceRing";
import { StatusBadge, GrantStatus } from "@/components/ui/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";

interface ColumnDef {
  id: PipelineStage;
  title: string;
  badge: GrantStatus;
  color: string;
  borderColor: string;
  bgLight: string;
  bgDark: string;
  description: string;
}

const STAGES: ColumnDef[] = [
  {
    id: "discovered",
    title: "1. Discovered",
    badge: "APPLIED",
    color: "#3B82F6",
    borderColor: "border-blue-500/30",
    bgLight: "bg-blue-500/[0.03]",
    bgDark: "dark:bg-blue-950/20",
    description: "Verified national grant opportunities matched to faculty research profiles",
  },
  {
    id: "drafting",
    title: "2. Drafting",
    badge: "IN_PROGRESS",
    color: "#6366F1",
    borderColor: "border-indigo-500/30",
    bgLight: "bg-indigo-500/[0.03]",
    bgDark: "dark:bg-indigo-950/20",
    description: "Literature review clustering, methodology, workplan, and narrative synthesis",
  },
  {
    id: "compliance",
    title: "3. Compliance",
    badge: "WAITING_HUMAN_APPROVAL",
    color: "#F59E0B",
    borderColor: "border-amber-500/30",
    bgLight: "bg-amber-500/[0.03]",
    bgDark: "dark:bg-amber-950/20",
    description: "Algorithmic budget ceiling calculations and statutory checklist verification",
  },
  {
    id: "review",
    title: "4. Review",
    badge: "PLAN_LOCKED",
    color: "#8B5CF6",
    borderColor: "border-purple-500/30",
    bgLight: "bg-purple-500/[0.03]",
    bgDark: "dark:bg-purple-950/20",
    description: "Human Review Gate sign-off: Dean R&D, HoD peer endorsement & Research Office",
  },
  {
    id: "submitted",
    title: "5. Submitted",
    badge: "PUBLISHED",
    color: "#10B981",
    borderColor: "border-emerald-500/30",
    bgLight: "bg-emerald-500/[0.03]",
    bgDark: "dark:bg-emerald-950/20",
    description: "Cryptographically hashed PDF/DOCX/ZIP submitted to sponsor portal",
  },
];

export default function FundingPipelinePage() {
  const { role } = useThemeContext();
  const { toast } = useToast();

  // Cards & Server State
  const [cards, setCards] = useState<PipelineCardItem[]>(FALLBACK_PIPELINE_CARDS);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isLive, setIsLive] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("ALL");
  const [agencyFilter, setAgencyFilter] = useState("ALL");

  // Selected Card for Detail Modal
  const [selectedCard, setSelectedCard] = useState<PipelineCardItem | null>(null);

  // Keyboard navigation focus tracking
  const [focusedCardId, setFocusedCardId] = useState<string | null>(null);
  const [showKeyboardHelp, setShowKeyboardHelp] = useState(false);

  // New Proposal Intake Drawer
  const [intakeOpen, setIntakeOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDept, setNewDept] = useState("ECE");
  const [newPI, setNewPI] = useState("Dr. Saroja Siddamal");
  const [newAgency, setNewAgency] = useState("ANRF / SERB");
  const [newAmount, setNewAmount] = useState("65.0");
  const [newDeadline, setNewDeadline] = useState("2026-12-15");

  // Load Pipeline Data
  const loadPipeline = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    setError(null);

    try {
      const res = await fetchPipelineCards(deptFilter, agencyFilter);
      setCards(res.cards);
      setIsLive(res.isLive);
      if (isManual) {
        toast({
          type: "success",
          title: "Pipeline Synchronized",
          message: res.isLive
            ? `Refreshed ${res.cards.length} live research proposals from FastAPI coordinator.`
            : `Showing ${res.cards.length} verified institutional proposals from SQLite snapshot.`,
        });
      }
    } catch (err: any) {
      setError(err?.message || "Failed to reach pipeline backend.");
      toast({
        type: "error",
        title: "Sync Warning",
        message: "Using verified local pipeline snapshot.",
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [deptFilter, agencyFilter, toast]);

  useEffect(() => {
    loadPipeline();
  }, [loadPipeline]);

  // Card Move Handler
  const handleMoveCard = async (cardId: string, direction: "prev" | "next") => {
    const card = cards.find((c) => c.id === cardId);
    if (!card) return;

    const currentIdx = STAGES.findIndex((s) => s.id === card.stage);
    const newIdx = direction === "next"
      ? Math.min(currentIdx + 1, STAGES.length - 1)
      : Math.max(currentIdx - 1, 0);

    if (newIdx === currentIdx) return;
    const newStage = STAGES[newIdx].id;

    // Optimistic UI update
    setCards((prev) =>
      prev.map((c) => (c.id === cardId ? { ...c, stage: newStage } : c))
    );

    if (selectedCard?.id === cardId) {
      setSelectedCard((prev) => (prev ? { ...prev, stage: newStage } : null));
    }

    try {
      const res = await movePipelineCard(cardId, newStage, `Dean R&D (${role})`);
      toast({
        type: "success",
        title: `Advanced to ${STAGES[newIdx].title}`,
        message: res.message,
      });
    } catch {
      toast({
        type: "info",
        title: `Moved to ${STAGES[newIdx].title}`,
        message: "Card position updated on board.",
      });
    }
  };

  // Direct Stage Selector
  const handleDirectStageChange = async (cardId: string, newStage: PipelineStage) => {
    setCards((prev) =>
      prev.map((c) => (c.id === cardId ? { ...c, stage: newStage } : c))
    );
    if (selectedCard?.id === cardId) {
      setSelectedCard((prev) => (prev ? { ...prev, stage: newStage } : null));
    }
    await movePipelineCard(cardId, newStage, `Dean R&D (${role})`);
    toast({
      type: "success",
      title: "Stage Updated",
      message: `Proposal moved to ${newStage.toUpperCase()} stage.`,
    });
  };

  // Create Proposal Intake
  const handleCreateProposal = (e: React.FormEvent) => {
    e.preventDefault();
    const newCard: PipelineCardItem = {
      id: `RUN-${Date.now().toString(36).toUpperCase()}`,
      run_id: `RUN-${Date.now().toString(36).toUpperCase()}`,
      call_id: "MANUAL-INTAKE",
      title: newTitle || "Untitled Novel Grant Investigation",
      piName: newPI,
      facultyId: `FAC-${newDept}-999`,
      department: newDept,
      amountLakhs: parseFloat(newAmount) || 50.0,
      agency: newAgency,
      stage: "drafting",
      deadline: newDeadline,
      deadlineDays: Math.ceil((new Date(newDeadline).getTime() - new Date("2026-11-21").getTime()) / (1000 * 60 * 60 * 24)),
      compliance: {
        passed: 3,
        total: 5,
        percentage: 60,
        status: "IN_PROGRESS",
        rules: [
          { name: "Faculty Intake & Scope Definition", status: "PASS" },
          { name: "Mandatory Research Consent", status: "PASS" },
          { name: "Publication Embedding Context", status: "PASS" },
          { name: "Literature Review Synthesis", status: "NEEDS_HUMAN" },
          { name: "Budget Ceilings Calculation", status: "NEEDS_HUMAN" },
        ],
      },
      scheme: newAgency.split(" ")[0],
      currentStep: "faculty_intake",
      status: "PLAN_LOCKED",
      tags: [newDept, "Intake Submitted", "AI Draft"],
      description: "Direct intake entered via Funding Pipeline Kanban.",
      lastUpdated: new Date().toISOString(),
    };

    setCards((prev) => [newCard, ...prev]);
    setIntakeOpen(false);
    setNewTitle("");
    toast({
      type: "success",
      title: "Proposal Added to Drafting Stage",
      message: `${newCard.title} queued for autonomous synthesis.`,
    });
  };

  // Keyboard navigation listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger if user is typing in an input
      if (["INPUT", "TEXTAREA", "SELECT"].includes((e.target as HTMLElement)?.tagName)) {
        return;
      }

      if (e.key === "?" || (e.shiftKey && e.key === "/")) {
        e.preventDefault();
        setShowKeyboardHelp((prev) => !prev);
      } else if (e.key === "Escape") {
        setSelectedCard(null);
        setShowKeyboardHelp(false);
        setIntakeOpen(false);
      } else if (focusedCardId) {
        if (e.key === "]" || (e.shiftKey && e.key === "ArrowRight")) {
          e.preventDefault();
          handleMoveCard(focusedCardId, "next");
        } else if (e.key === "[" || (e.shiftKey && e.key === "ArrowLeft")) {
          e.preventDefault();
          handleMoveCard(focusedCardId, "prev");
        } else if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          const card = cards.find((c) => c.id === focusedCardId);
          if (card) setSelectedCard(card);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [focusedCardId, cards]);

  // Filtered Cards
  const filteredCards = useMemo(() => {
    return cards.filter((card) => {
      const matchesDept = deptFilter === "ALL" || card.department === deptFilter;
      const matchesAgency = agencyFilter === "ALL" || card.agency.toLowerCase().includes(agencyFilter.toLowerCase());
      const query = search.toLowerCase();
      const matchesSearch =
        !search ||
        card.title.toLowerCase().includes(query) ||
        card.piName.toLowerCase().includes(query) ||
        card.scheme.toLowerCase().includes(query) ||
        card.department.toLowerCase().includes(query);
      return matchesDept && matchesAgency && matchesSearch;
    });
  }, [cards, deptFilter, agencyFilter, search]);

  // High-level Pipeline Aggregate Metrics
  const metrics = useMemo(() => {
    const totalCount = filteredCards.length;
    const totalLakhs = filteredCards.reduce((acc, c) => acc + (c.amountLakhs || 0), 0);
    const reviewCount = filteredCards.filter((c) => c.stage === "review").length;
    const criticalCount = filteredCards.filter((c) => c.deadlineDays <= 10 && c.stage !== "submitted").length;
    const totalChecks = filteredCards.reduce((acc, c) => acc + c.compliance.total, 0);
    const passedChecks = filteredCards.reduce((acc, c) => acc + c.compliance.passed, 0);
    const avgCompliance = totalChecks > 0 ? Math.round((passedChecks / totalChecks) * 100) : 0;

    return { totalCount, totalLakhs, reviewCount, criticalCount, avgCompliance };
  }, [filteredCards]);

  return (
    <div className="space-y-5 pb-20">
      {/* PAGE HEADER */}
      <PageHeader
        icon={<GitBranch className="w-5 h-5 text-[#138F91]" />}
        title="Funding Pipeline"
        description="Track proposals through 5 lifecycle stages: Discovered → Drafting → Compliance → Review → Submitted."
        badge={`${metrics.totalCount} In Flight`}
        isLive={isLive}
        actions={
          <>
            <button
              onClick={() => loadPipeline(true)}
              disabled={refreshing}
              aria-label="Refresh pipeline"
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
          </>
        }
      >
        {/* Summary stats strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
          <div>
            <span className="text-[#64748B] text-[11px] uppercase tracking-wider block">Capital Pipeline</span>
            <div className="text-base font-bold text-[#138F91] mt-0.5">₹{metrics.totalLakhs.toFixed(1)} Lakhs</div>
          </div>
          <div>
            <span className="text-[#64748B] text-[11px] uppercase tracking-wider block">Awaiting Sign-Off</span>
            <div className="text-base font-bold text-amber-600 mt-0.5">{metrics.reviewCount} Proposals</div>
          </div>
          <div>
            <span className="text-[#64748B] text-[11px] uppercase tracking-wider block">Critical Deadlines</span>
            <div className="text-base font-bold text-red-600 mt-0.5">{metrics.criticalCount} Due &lt;10d</div>
          </div>
          <div>
            <span className="text-[#64748B] text-[11px] uppercase tracking-wider block">Avg Compliance</span>
            <div className="text-base font-bold text-emerald-600 mt-0.5">{metrics.avgCompliance}% Pass</div>
          </div>
        </div>
      </PageHeader>

      {/* ERROR BANNER */}
      {error && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-700">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
          <button onClick={() => loadPipeline(true)} className="ml-auto font-semibold underline underline-offset-2">Retry</button>
        </div>
      )}

      {/* SEARCH & FILTERS */}
      <section className="bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 rounded-xl p-4 shadow-xs flex flex-col md:flex-row md:items-center gap-3">
        {/* Search Input */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-2.5 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search proposal title, investigator, scheme..."
            className="w-full pl-9 pr-4 py-2 rounded-lg text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-[#1F2937] dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#138F91]/20 focus:border-[#138F91]"
          />
          {search && (
            <button onClick={() => setSearch("")} className="absolute right-3 top-2.5 text-[#94A3B8] hover:text-[#1F2937]">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Filters Group */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* Department Pills */}
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700">
            {["ALL", "ECE", "CSE", "ME", "BT", "AR"].map((d) => (
              <button
                key={d}
                onClick={() => setDeptFilter(d)}
                className={`px-2.5 py-1 rounded-md font-medium transition-all ${
                  deptFilter === d
                    ? "bg-[#138F91] text-white shadow-xs"
                    : "text-[#64748B] hover:text-[#142B55]"
                }`}
              >
                {d}
              </button>
            ))}
          </div>

          {/* Agency Dropdown */}
          <select
            value={agencyFilter}
            onChange={(e) => setAgencyFilter(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-[#1F2937] dark:text-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#138F91]/20 focus:border-[#138F91]"
          >
            <option value="ALL">All Funding Bodies</option>
            <option value="ANRF">ANRF / SERB</option>
            <option value="MeitY">MeitY Flagship</option>
            <option value="VGST">VGST Karnataka</option>
            <option value="DST">DST India</option>
            <option value="Samsung">Samsung SRIB</option>
            <option value="DBT">DBT India</option>
          </select>

          {/* Reset Filters */}
          {(deptFilter !== "ALL" || agencyFilter !== "ALL" || search) && (
            <button
              onClick={() => { setDeptFilter("ALL"); setAgencyFilter("ALL"); setSearch(""); }}
              className="text-xs text-red-600 hover:underline font-semibold"
            >
              Clear filters
            </button>
          )}
        </div>
      </section>

      {/* 4. KANBAN BOARD CONTAINER (5 STAGES) */}
      <section
        role="region"
        aria-label="Funding Pipeline Kanban Board"
        className="w-full overflow-x-auto pb-4 scrollbar-thin"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4 min-w-[1280px]">
          {STAGES.map((col, colIdx) => {
            const columnCards = filteredCards.filter((c) => c.stage === col.id);
            const columnTotalLakhs = columnCards.reduce((acc, c) => acc + (c.amountLakhs || 0), 0);

            return (
              <div
                key={col.id}
                role="region"
                aria-label={`${col.title} Column with ${columnCards.length} proposals`}
                className={`rounded-xl inst-card border-t-4 p-4 flex flex-col justify-between min-h-[640px]`}
                style={{ borderTopColor: col.color }}
              >
                {/* Column Header */}
                <div>
                  <div className="flex items-center justify-between pb-3 mb-2 border-b border-slate-200/60 dark:border-slate-800/80">
                    <div className="flex items-center gap-2">
                      <div
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: col.color }}
                      />
                      <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-slate-100">
                        {col.title}
                      </h3>
                      <span className="w-5 h-5 rounded-full bg-slate-200/70 dark:bg-slate-800 text-[10px] font-bold text-slate-700 dark:text-slate-300 flex items-center justify-center">
                        {columnCards.length}
                      </span>
                    </div>

                    <StatusBadge status={col.badge} size="sm" showDot={false} />
                  </div>

                  {/* Stage Summary Sub-bar */}
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-3 px-1">
                    <span>{col.description.split(" ")[0]} Stage</span>
                    <span className="font-bold text-slate-700 dark:text-slate-300">
                      ₹{columnTotalLakhs.toFixed(1)}L
                    </span>
                  </div>

                  {/* Cards List in Column */}
                  <div
                    role="list"
                    aria-label={`${col.title} cards`}
                    className="space-y-3.5 min-h-[200px]"
                  >
                    {loading ? (
                      <div className="space-y-3">
                        {[1, 2, 3].map((i) => (
                          <div key={i} className="p-4 rounded-2xl glass-card space-y-2">
                            <Skeleton className="h-4 w-3/4" />
                            <Skeleton className="h-8 w-full" />
                            <div className="flex justify-between items-center pt-2">
                              <Skeleton className="h-4 w-20" />
                              <Skeleton className="h-6 w-14 rounded-full" />
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : columnCards.length === 0 ? (
                      <div className="py-12 px-4 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800/80 flex flex-col items-center justify-center text-center text-slate-400">
                        <Layers className="w-8 h-8 stroke-1 text-slate-300 dark:text-slate-700 mb-2" />
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                          No Proposals
                        </span>
                        <p className="text-[10px] text-slate-400 mt-1 max-w-[160px]">
                          Drag or move cards here to advance this stage.
                        </p>
                      </div>
                    ) : (
                      columnCards.map((card) => {
                        const isFocused = focusedCardId === card.id;

                        return (
                          <motion.div
                            layout
                            key={card.id}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            transition={{ duration: 0.2 }}
                            role="listitem"
                            tabIndex={0}
                            aria-label={`${card.title}, PI ${card.piName}, ₹${card.amountLakhs} Lakhs, ${card.deadlineDays} days remaining, compliance ${card.compliance.percentage}%`}
                            onFocus={() => setFocusedCardId(card.id)}
                            onClick={() => setSelectedCard(card)}
                            className={`p-4 rounded-2xl glass-card transition-all cursor-pointer relative group border ${
                              isFocused
                                ? "ring-2 ring-indigo-500 border-indigo-400 shadow-md"
                                : "hover:border-indigo-400/50 hover:shadow-md"
                            }`}
                          >
                            {/* Card Top: Department & Scheme Badges + Move Controls */}
                            <div className="flex items-center justify-between gap-1.5 mb-2">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-cyan-400 border border-indigo-200 dark:border-indigo-800/50">
                                  {card.department}
                                </span>
                                <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 truncate max-w-[90px]">
                                  {card.scheme}
                                </span>
                              </div>

                              {/* Stage Move Action Buttons */}
                              <div
                                onClick={(e) => e.stopPropagation()}
                                className="flex items-center gap-1 opacity-70 group-hover:opacity-100 transition-opacity"
                              >
                                {colIdx > 0 && (
                                  <button
                                    onClick={() => handleMoveCard(card.id, "prev")}
                                    aria-label={`Move ${card.title} to previous stage`}
                                    className="p-1 rounded-md bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
                                    title="Move stage back ( [ )"
                                  >
                                    <ArrowLeft className="w-3 h-3" />
                                  </button>
                                )}
                                {colIdx < STAGES.length - 1 && (
                                  <button
                                    onClick={() => handleMoveCard(card.id, "next")}
                                    aria-label={`Move ${card.title} to next stage`}
                                    className="p-1 rounded-md bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950 dark:hover:bg-indigo-900 text-indigo-600 dark:text-cyan-400"
                                    title="Advance stage ( ] )"
                                  >
                                    <ArrowRight className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Title */}
                            <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 line-clamp-2 leading-snug mb-1.5 group-hover:text-indigo-600 dark:group-hover:text-cyan-400 transition-colors">
                              {card.title}
                            </h4>

                            {/* PI and Agency Subtext */}
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-0.5 mb-3">
                              <div className="flex items-center gap-1 text-slate-700 dark:text-slate-300 font-medium truncate">
                                <User className="w-3 h-3 text-indigo-500 flex-shrink-0" />
                                <span className="truncate">{card.piName}</span>
                              </div>
                              <div className="flex items-center gap-1 text-[10px] text-slate-400 truncate">
                                <Building2 className="w-3 h-3 flex-shrink-0" />
                                <span className="truncate">{card.agency}</span>
                              </div>
                            </div>

                            {/* Budget Amount Banner */}
                            <div className="flex items-center justify-between text-xs font-bold text-slate-900 dark:text-slate-100 pb-2 mb-2 border-b border-slate-100 dark:border-slate-800">
                              <span className="text-[10px] font-normal text-slate-400">Capital Target:</span>
                              <span className="text-indigo-600 dark:text-cyan-400">
                                ₹{card.amountLakhs.toFixed(2)} Lakhs
                              </span>
                            </div>

                            {/* KEY REQUIREMENT: DEADLINE COUNTDOWN & COMPLIANCE RING */}
                            <div className="flex items-center justify-between gap-2 pt-1">
                              {/* Deadline Countdown Chip */}
                              <div className="flex-1">
                                <DeadlineChip
                                  deadlineDate={card.deadline}
                                  daysRemaining={card.deadlineDays}
                                  showIcon={true}
                                />
                              </div>

                              {/* Mini Compliance Ring (64px) */}
                              <div
                                className="flex-shrink-0 flex items-center gap-1.5"
                                title={`Statutory Checklist: ${card.compliance.passed}/${card.compliance.total} Passed (${card.compliance.percentage}%)`}
                              >
                                <ComplianceRing
                                  passed={card.compliance.passed}
                                  total={card.compliance.total}
                                  size={54}
                                  strokeWidth={5}
                                  label=""
                                />
                              </div>
                            </div>

                            {/* Card Footer Tag Preview */}
                            <div className="flex items-center justify-between text-[10px] text-slate-400 mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/60">
                              <span className="font-mono text-[9px] text-slate-400">
                                {card.id.length > 15 ? `${card.id.slice(0, 14)}…` : card.id}
                              </span>
                              <span className="text-indigo-500 dark:text-cyan-400 font-medium flex items-center gap-0.5">
                                Dossier <ChevronRight className="w-2.5 h-2.5" />
                              </span>
                            </div>
                          </motion.div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Column Footer */}
                <div className="mt-4 pt-3 border-t border-slate-200/60 dark:border-slate-800/60 text-[10px] text-slate-400 flex items-center justify-between">
                  <span>Stage {colIdx + 1} of 5</span>
                  <span>{columnCards.length} in progress</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5. PROPOSAL DOSSIER MODAL */}
      <AnimatePresence>
        {selectedCard && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl glass-card border border-indigo-500/30 shadow-2xl p-6 sm:p-8 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 relative"
            >
              <button
                onClick={() => setSelectedCard(null)}
                className="absolute top-5 right-5 text-slate-400 hover:text-slate-600 dark:hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>

              {/* Modal Header */}
              <div className="space-y-2 mb-6">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-cyan-400 border border-indigo-200 dark:border-indigo-800">
                    Dept: {selectedCard.department}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    Sponsor: {selectedCard.agency}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                    Scheme: {selectedCard.scheme}
                  </span>
                </div>

                <h3 className="text-lg sm:text-xl font-bold leading-snug">
                  {selectedCard.title}
                </h3>

                <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-4">
                  <span>Principal Investigator: <strong>{selectedCard.piName}</strong></span>
                  <span>•</span>
                  <span>Target Funding: <strong className="text-indigo-600 dark:text-cyan-400">₹{selectedCard.amountLakhs.toFixed(2)} Lakhs</strong></span>
                </div>
              </div>

              {/* Deadline & Compliance Overview Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                {/* Deadline Card */}
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-2">
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-indigo-500" />
                    <span>Submission Deadline Countdown</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-extrabold text-base text-slate-900 dark:text-slate-100">
                        {selectedCard.deadline}
                      </div>
                      <div className="text-xs text-slate-500">Official Portal Horizon</div>
                    </div>
                    <DeadlineChip
                      deadlineDate={selectedCard.deadline}
                      daysRemaining={selectedCard.deadlineDays}
                    />
                  </div>
                </div>

                {/* Compliance Card */}
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-2">
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-500" />
                    <span>Statutory Compliance Gate</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-extrabold text-base text-slate-900 dark:text-slate-100">
                        {selectedCard.compliance.passed} of {selectedCard.compliance.total} Checks Cleared
                      </div>
                      <div className="text-xs text-slate-500">
                        Status: <strong className="text-emerald-500">{selectedCard.compliance.status}</strong>
                      </div>
                    </div>
                    <ComplianceRing
                      passed={selectedCard.compliance.passed}
                      total={selectedCard.compliance.total}
                      size={54}
                      strokeWidth={5}
                    />
                  </div>
                </div>
              </div>

              {/* Statutory Checklist Detailed Breakdown */}
              <div className="space-y-3 mb-6">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-cyan-400" />
                  <span>Statutory Compliance Matrix</span>
                </h4>
                <div className="space-y-2 text-xs">
                  {(selectedCard.compliance.rules || [
                    { name: "PI Faculty Tenure & Eligibility Verification", status: "PASS" },
                    { name: "Agency Budget Head Ceilings (Manpower, Consumables)", status: "PASS" },
                    { name: "Prior Grant Settlement & Utilization Certificates (UC)", status: "PASS" },
                    { name: "OpenAlex & Crossref Literature Review DOI Verification", status: "PASS" },
                    { name: "Mandatory GFR Form 12-A & Institutional Seal", status: "NEEDS_HUMAN" },
                  ]).map((rule, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 flex items-center justify-between"
                    >
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {rule.name}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          rule.status === "PASS"
                            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                            : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20"
                        }`}
                      >
                        {rule.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Stage Transition Selector in Modal */}
              <div className="p-4 rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60 mb-6">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                  Transition Lifecycle Stage:
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                  {STAGES.map((s) => (
                    <button
                      key={s.id}
                      onClick={() => handleDirectStageChange(selectedCard.id, s.id)}
                      className={`p-2 rounded-xl text-center font-semibold transition-all ${
                        selectedCard.stage === s.id
                          ? "bg-indigo-600 text-white shadow-md"
                          : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700"
                      }`}
                    >
                      {s.title.split(". ")[1]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Modal Actions */}
              <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
                <div className="text-slate-400">
                  ID: <span className="font-mono">{selectedCard.id}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setSelectedCard(null)}
                    className="px-4 py-2 rounded-xl text-slate-500 hover:text-slate-800 dark:hover:text-white"
                  >
                    Close
                  </button>
                  <button
                    onClick={() => {
                      handleMoveCard(selectedCard.id, "next");
                      setSelectedCard(null);
                    }}
                    className="px-4 py-2 rounded-xl font-bold bg-gradient-to-r from-indigo-500 to-cyan-500 text-white flex items-center gap-1.5 shadow-md shadow-indigo-500/20"
                  >
                    <span>Advance Stage</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 6. KEYBOARD SHORTCUTS MODAL */}
      <AnimatePresence>
        {showKeyboardHelp && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-md rounded-3xl glass-card border border-indigo-500/30 p-6 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xl relative"
            >
              <button
                onClick={() => setShowKeyboardHelp(false)}
                className="absolute top-4 right-4 text-slate-400 hover:text-white"
              >
                ✕
              </button>

              <div className="flex items-center gap-2 mb-4 font-bold text-base">
                <Keyboard className="w-5 h-5 text-indigo-500" />
                <span>Keyboard Navigation Shortcuts</span>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between p-2 rounded-xl bg-slate-50 dark:bg-slate-800">
                  <span>Navigate between cards</span>
                  <kbd className="px-2 py-1 rounded bg-slate-200 dark:bg-slate-700 font-mono text-[10px]">Tab / Shift+Tab</kbd>
                </div>
                <div className="flex items-center justify-between p-2 rounded-xl bg-slate-50 dark:bg-slate-800">
                  <span>Advance card to next stage</span>
                  <kbd className="px-2 py-1 rounded bg-slate-200 dark:bg-slate-700 font-mono text-[10px]">]</kbd>
                </div>
                <div className="flex items-center justify-between p-2 rounded-xl bg-slate-50 dark:bg-slate-800">
                  <span>Move card to previous stage</span>
                  <kbd className="px-2 py-1 rounded bg-slate-200 dark:bg-slate-700 font-mono text-[10px]">[</kbd>
                </div>
                <div className="flex items-center justify-between p-2 rounded-xl bg-slate-50 dark:bg-slate-800">
                  <span>Open Proposal Dossier</span>
                  <kbd className="px-2 py-1 rounded bg-slate-200 dark:bg-slate-700 font-mono text-[10px]">Enter / Space</kbd>
                </div>
                <div className="flex items-center justify-between p-2 rounded-xl bg-slate-50 dark:bg-slate-800">
                  <span>Close modal / Clear selection</span>
                  <kbd className="px-2 py-1 rounded bg-slate-200 dark:bg-slate-700 font-mono text-[10px]">Esc</kbd>
                </div>
                <div className="flex items-center justify-between p-2 rounded-xl bg-slate-50 dark:bg-slate-800">
                  <span>Toggle shortcut guide</span>
                  <kbd className="px-2 py-1 rounded bg-slate-200 dark:bg-slate-700 font-mono text-[10px]">?</kbd>
                </div>
              </div>

              <div className="mt-5 text-center">
                <button
                  onClick={() => setShowKeyboardHelp(false)}
                  className="px-5 py-2 rounded-xl text-xs font-semibold bg-indigo-600 text-white"
                >
                  Got It
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 7. NEW PROPOSAL INTAKE DRAWER */}
      <AnimatePresence>
        {intakeOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-lg rounded-3xl glass-card border border-indigo-500/30 p-6 sm:p-8 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xl relative"
            >
              <button
                onClick={() => setIntakeOpen(false)}
                className="absolute top-5 right-5 text-slate-400 hover:text-white"
              >
                ✕
              </button>

              <div className="flex items-center gap-2.5 mb-4 font-bold text-base">
                <div className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-500">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base">Initiate Proposal Intake</h3>
                  <p className="text-xs text-slate-400 font-normal">
                    Enter scope to queue proposal into the autonomous drafting pipeline.
                  </p>
                </div>
              </div>

              <form onSubmit={handleCreateProposal} className="space-y-4 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Proposal Title
                  </label>
                  <input
                    type="text"
                    required
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="e.g. Next-Generation Gallium Nitride Power Electronics..."
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Department
                    </label>
                    <select
                      value={newDept}
                      onChange={(e) => setNewDept(e.target.value)}
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                    >
                      <option value="ECE">ECE (Electronics & Comm)</option>
                      <option value="CSE">CSE (Computer Science)</option>
                      <option value="ME">ME (Mechanical Engg)</option>
                      <option value="BT">BT (Biotechnology)</option>
                      <option value="EEE">EEE (Electrical Engg)</option>
                      <option value="AR">AR (Robotics & Automation)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Target Agency
                    </label>
                    <select
                      value={newAgency}
                      onChange={(e) => setNewAgency(e.target.value)}
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                    >
                      <option value="ANRF / SERB">ANRF / SERB</option>
                      <option value="MeitY">MeitY</option>
                      <option value="VGST Karnataka">VGST Karnataka</option>
                      <option value="DST India">DST India</option>
                      <option value="Samsung SRIB">Samsung SRIB</option>
                      <option value="DBT India">DBT India</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Principal Investigator (PI)
                    </label>
                    <input
                      type="text"
                      required
                      value={newPI}
                      onChange={(e) => setNewPI(e.target.value)}
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                      placeholder="Dr. Saroja Siddamal"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Budget Ceiling (₹ Lakhs)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      required
                      value={newAmount}
                      onChange={(e) => setNewAmount(e.target.value)}
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                      placeholder="65.0"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Call Submission Deadline
                  </label>
                  <input
                    type="date"
                    required
                    value={newDeadline}
                    onChange={(e) => setNewDeadline(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-3">
                  <button
                    type="button"
                    onClick={() => setIntakeOpen(false)}
                    className="px-4 py-2 rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl font-bold bg-gradient-to-r from-indigo-500 to-cyan-500 hover:from-indigo-600 hover:to-cyan-600 text-white shadow-md shadow-indigo-500/25"
                  >
                    Add to Pipeline
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
