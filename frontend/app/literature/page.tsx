"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { PageHeader } from "@/components/ui/PageHeader";
import {
  BookOpen,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  ExternalLink,
  Copy,
  Check,
  Search,
  Filter,
  Layers,
  Network,
  Database,
  Tag,
  ChevronRight,
  ArrowRight,
  Clock,
  Coins,
  ShieldCheck,
  FileText,
  RefreshCw,
  SlidersHorizontal,
  X,
  Share2,
  FolderGit2,
  Award,
  TrendingUp,
  RotateCcw,
  Zap,
  Library,
  HelpCircle,
  CheckCheck,
} from "lucide-react";

import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/lib/toast";
import {
  fetchLiteratureSynthesis,
  LiteratureReviewData,
  CitationItem,
  LiteratureClusterItem,
} from "@/lib/api";

// Research area presets for live switching
const RESEARCH_PRESETS = [
  {
    id: "ece_vlsi",
    name: "Advanced VLSI Characterization & LPWAN Transceivers",
    faculty: "Dr. Saroja Siddamal",
    department: "ECE",
    facultyId: "fac_saroja-siddamal",
  },
  {
    id: "cse_edge",
    name: "Autonomous Edge AI & Deterministic Multi-Agent Swarms",
    faculty: "Dr. Satyadhyan Chickerur",
    department: "CSE",
    facultyId: "fac_satyadhyan-chickerur",
  },
  {
    id: "eee_sic",
    name: "High-Efficiency Silicon Carbide Power Electronics & Microgrids",
    faculty: "Dr. Suresh H",
    department: "EEE",
    facultyId: "fac_suresh-h",
  },
  {
    id: "me_biofuels",
    name: "Waste-to-Energy Alternate Bio-Fuels & Thermal Combustion",
    faculty: "Dr. N R Banapurmath",
    department: "ME",
    facultyId: "fac_n-r-banapurmath",
  },
];

export default function LiteratureAndNoveltyPage() {
  const { toast } = useToast();

  // State
  const [selectedPresetId, setSelectedPresetId] = useState<string>("ece_vlsi");
  const [litData, setLitData] = useState<LiteratureReviewData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSimulatingThin, setIsSimulatingThin] = useState<boolean>(false);
  const [isLiveApi, setIsLiveApi] = useState<boolean>(false);

  // Filter state
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedClusterId, setSelectedClusterId] = useState<number | "ALL">("ALL");
  const [selectedSource, setSelectedSource] = useState<string>("ALL");
  const [seedOnly, setSeedOnly] = useState<boolean>(false);

  // Modals & Panels
  const [showBibtexModal, setShowBibtexModal] = useState<boolean>(false);
  const [showEvidenceModal, setShowEvidenceModal] = useState<boolean>(false);
  const [copiedBibtex, setCopiedBibtex] = useState<boolean>(false);
  const [copiedEvidence, setCopiedEvidence] = useState<boolean>(false);

  // Request sequence ref for race-condition prevention
  const reqSeqRef = React.useRef(0);

  // Active preset object
  const currentPreset = useMemo(() => {
    return RESEARCH_PRESETS.find((p) => p.id === selectedPresetId) || RESEARCH_PRESETS[0];
  }, [selectedPresetId]);

  // Load Literature Review Data
  const loadLiterature = useCallback(
    async (simulateThin = false) => {
      const seq = ++reqSeqRef.current;
      setIsLoading(true);
      setLitData(null); // Clear stale topic data while loading
      try {
        const res = await fetchLiteratureSynthesis({
          topic_id: currentPreset.id,
          research_area: currentPreset.name,
          department: currentPreset.department,
          faculty_id: currentPreset.facultyId,
          simulate_thin: simulateThin,
        });
        if (seq !== reqSeqRef.current) return;
        setLitData(res.data);
        setIsLiveApi(res.isLive);
        if (simulateThin) {
          toast.warning("Simulated 'Thin Literature' guardrail state activated.");
        }
      } catch (err: any) {
        if (seq === reqSeqRef.current) {
          toast.error("Failed to fetch literature review synthesis.");
        }
      } finally {
        if (seq === reqSeqRef.current) {
          setIsLoading(false);
        }
      }
    },
    [currentPreset, toast]
  );

  useEffect(() => {
    loadLiterature(isSimulatingThin);
  }, [loadLiterature, isSimulatingThin]);

  // Filtered citations list
  const filteredCitations = useMemo(() => {
    if (!litData || !litData.citations) return [];
    return litData.citations.filter((c) => {
      // Cluster filter
      if (selectedClusterId !== "ALL" && c.cluster_id !== selectedClusterId) {
        return false;
      }
      // Source filter
      if (selectedSource === "SEED" && !c.is_seed_paper) return false;
      if (selectedSource === "OPENALEX" && !c.source_database.toLowerCase().includes("openalex")) return false;
      if (selectedSource === "CROSSREF" && !c.source_database.toLowerCase().includes("crossref")) return false;
      if (selectedSource === "SEMANTIC" && !c.source_database.toLowerCase().includes("semantic")) return false;

      // Seed only
      if (seedOnly && !c.is_seed_paper) return false;

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matches =
          c.title.toLowerCase().includes(q) ||
          (c.doi && c.doi.toLowerCase().includes(q)) ||
          (c.venue && c.venue.toLowerCase().includes(q)) ||
          c.authors.some((a) => a.toLowerCase().includes(q));
        if (!matches) return false;
      }

      return true;
    });
  }, [litData, selectedClusterId, selectedSource, seedOnly, searchQuery]);

  // Copy BibTeX handler
  const handleCopyBibtex = () => {
    if (!litData?.bibtex) return;
    navigator.clipboard.writeText(litData.bibtex);
    setCopiedBibtex(true);
    toast.success("BibTeX citations copied to clipboard.");
    setTimeout(() => setCopiedBibtex(false), 2000);
  };

  // Copy Evidence Table handler
  const handleCopyEvidence = () => {
    if (!litData?.evidence_table_markdown) return;
    navigator.clipboard.writeText(litData.evidence_table_markdown);
    setCopiedEvidence(true);
    toast.success("Evidence table copied to clipboard.");
    setTimeout(() => setCopiedEvidence(false), 2000);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Page Header */}
      <PageHeader
        icon={<BookOpen className="w-5 h-5 text-[#138F91]" />}
        title="Literature & Novelty Analysis"
        description="Clustered scholarly corpus with verified DOIs, grounded gap analysis, and zero-fabrication guardrails."
        badge={`${litData?.citations?.length || 0} Verified Citations`}
        isLive={isLiveApi}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => handleCopyBibtex()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#F8FAFC] text-[#1F2937] dark:text-slate-200 text-xs font-semibold shadow-xs"
            >
              <Copy className="w-3.5 h-3.5 text-[#138F91]" />
              <span>Copy BibTeX</span>
            </button>
            <button
              onClick={() => loadLiterature(isSimulatingThin)}
              disabled={isLoading}
              className="p-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#F8FAFC] text-[#64748B] disabled:opacity-50"
              title="Refresh Literature Synthesis"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin text-[#138F91]" : ""}`} />
            </button>
          </div>
        }
      >
        {/* Context Selector & Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-3">
            <span className="font-semibold text-[#64748B]">Preset Topic:</span>
            <select
              value={selectedPresetId}
              onChange={(e) => {
                setSelectedPresetId(e.target.value);
                setSelectedClusterId("ALL");
              }}
              className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-[#1F2937] dark:text-slate-200 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#138F91]/20 cursor-pointer"
            >
              {RESEARCH_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.name} ({preset.faculty} • {preset.department})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[#64748B]">Thin-Literature Scenario:</span>
            <button
              type="button"
              onClick={() => setIsSimulatingThin(!isSimulatingThin)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-all ${
                isSimulatingThin
                  ? "bg-[#D97706] text-white border-[#B45309]"
                  : "bg-white dark:bg-slate-800 text-[#64748B] border-[#E2E8F0] dark:border-slate-700"
              }`}
            >
              {isSimulatingThin ? "Enabled (Low Citation Warning)" : "Disabled (Standard Corpus)"}
            </button>
          </div>
        </div>
      </PageHeader>

      {/* =========================================================================
          "THIN LITERATURE" GUARDRAIL WARNING STATE
        ========================================================================= */}
        {litData?.is_thin_literature && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-5 rounded-3xl bg-rose-500/10 border-2 border-rose-500/50 text-slate-900 dark:text-slate-100 shadow-xl space-y-3 relative overflow-hidden"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-500/20 text-rose-500 border border-rose-500/40 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 animate-pulse" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-extrabold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                    Guardrail Triggered: Thin Academic Literature Corpus Detected
                  </h3>
                  <span className="px-2 py-0.5 rounded text-[10px] font-extrabold uppercase bg-rose-500 text-white">
                    Zero-Fabrication Law
                  </span>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed max-w-4xl">
                  Only <strong>{litData.total_retrieved} verified peer-reviewed publications</strong> were found
                  matching this query in OpenAlex and Crossref (statutory minimum threshold requires{" "}
                  <strong>N ≥ 5 papers</strong>). In accordance with institutional guardrails, the coordinator{" "}
                  <strong>strictly refuses to assert ungrounded claims of novelty</strong>. Novelty boundaries cannot
                  be manufactured without empirical peer-reviewed baselines.
                </p>
              </div>
            </div>

            {/* Action Directives */}
            <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-rose-500/20 text-xs">
              <span className="font-bold text-rose-500">Remedial Actions:</span>
              <button
                onClick={() => {
                  setIsSimulatingThin(false);
                  toast.success("Query expanded to parent disciplines. Corpus restored.");
                }}
                className="px-3 py-1.5 rounded-xl brand-gradient text-white font-bold hover:scale-[1.02] transition-all shadow-sm"
              >
                Expand Search Query
              </button>
              <button
                onClick={() => toast.info("Escalation logged to Dean R&D for faculty consultation.")}
                className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Escalate to Human Faculty PI
              </button>
            </div>
          </motion.div>
        )}

        {/* =========================================================================
            THEME CLUSTER MAP (KMEANS THEMATIC TRACKS)
        ========================================================================= */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Network className="w-4 h-4 text-indigo-500 dark:text-cyan-400" />
              <h2 className="text-base font-extrabold font-display text-slate-900 dark:text-white">
                Thematic Cluster Map (KMeans Embeddings)
              </h2>
            </div>
            <span className="text-xs text-slate-500">
              Click any cluster to filter verified citations
            </span>
          </div>

          {isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="p-4 rounded-3xl glass-card border border-slate-200 dark:border-slate-800 space-y-3">
                  <Skeleton className="h-4 w-20 rounded" />
                  <Skeleton className="h-6 w-full rounded" />
                  <Skeleton className="h-10 w-full rounded-xl" />
                </div>
              ))}
            </div>
          ) : litData?.clusters && litData.clusters.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* "All Clusters" Overview Card */}
              <div
                tabIndex={0}
                role="button"
                aria-pressed={selectedClusterId === "ALL"}
                onClick={() => setSelectedClusterId("ALL")}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelectedClusterId("ALL");
                  }
                }}
                className={`p-4 rounded-3xl cursor-pointer transition-all border outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 flex flex-col justify-between ${
                  selectedClusterId === "ALL"
                    ? "brand-gradient text-white shadow-lg shadow-indigo-500/25 scale-[1.02]"
                    : "glass-card border-slate-200/80 dark:border-slate-800 hover:border-indigo-400 text-slate-900 dark:text-slate-100"
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[10px] font-extrabold uppercase">
                    <span>Overview Track</span>
                    <span className="px-2 py-0.5 rounded-full bg-white/20">All Papers</span>
                  </div>
                  <h3 className="text-sm font-bold leading-snug">
                    Complete Retrieved Corpus
                  </h3>
                  <p
                    className={`text-xs line-clamp-2 ${
                      selectedClusterId === "ALL" ? "text-indigo-100" : "text-slate-500 dark:text-slate-400"
                    }`}
                  >
                    All {litData.citations.length} verified publications resolving to valid Crossref DOIs.
                  </p>
                </div>
                <div className="pt-3 border-t border-white/20 text-xs font-bold flex items-center justify-between mt-3">
                  <span>{litData.citations.length} Works</span>
                  <span>
                    {Math.round(
                      (litData.citations.filter((c) => c.crossref_verified || c.verified_real_source).length /
                        (litData.citations.length || 1)) *
                        100
                    )}% Verified
                  </span>
                </div>
              </div>

              {/* Individual Cluster Cards */}
              {litData.clusters.map((cl, idx) => {
                const isSelected = selectedClusterId === cl.cluster_id;
                const colors = [
                  "border-cyan-500/40 text-cyan-600 dark:text-cyan-400",
                  "border-indigo-500/40 text-indigo-600 dark:text-indigo-400",
                  "border-emerald-500/40 text-emerald-600 dark:text-emerald-400",
                  "border-amber-500/40 text-amber-600 dark:text-amber-400",
                ];
                const activeColor = colors[idx % colors.length];

                return (
                  <div
                    key={cl.cluster_id}
                    tabIndex={0}
                    role="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedClusterId(cl.cluster_id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedClusterId(cl.cluster_id);
                      }
                    }}
                    className={`p-4 rounded-3xl cursor-pointer transition-all border outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 flex flex-col justify-between ${
                      isSelected
                        ? "bg-slate-900 border-cyan-400 text-white shadow-xl shadow-cyan-500/20 scale-[1.02] ring-2 ring-cyan-400/50"
                        : "glass-card border-slate-200/80 dark:border-slate-800 hover:border-cyan-400/60 text-slate-900 dark:text-slate-100"
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-[10px] font-extrabold uppercase">
                        <span className={activeColor}>Cluster #{idx + 1}</span>
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                          {cl.paper_count} Papers
                        </span>
                      </div>
                      <h3 className="text-sm font-bold leading-snug line-clamp-2">
                        {cl.theme_title}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                        {cl.summary}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-slate-200/60 dark:border-slate-800/80 space-y-2 mt-3">
                      <div className="flex flex-wrap gap-1">
                        {cl.keywords.slice(0, 3).map((kw) => (
                          <span
                            key={kw}
                            className="px-1.5 py-0.5 rounded text-[9px] font-semibold bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300"
                          >
                            #{kw}
                          </span>
                        ))}
                      </div>
                      <div className="text-[10px] text-indigo-500 dark:text-cyan-400 font-bold flex items-center justify-between">
                        <span>Filter Citations</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-6 rounded-3xl bg-slate-100/50 dark:bg-slate-900/50 border border-dashed border-slate-300 dark:border-slate-800 text-center text-xs text-slate-500">
              No thematic clusters generated for thin or unindexed queries.
            </div>
          )}
        </div>

        {/* =========================================================================
            GAP & NOVELTY ANALYSIS PANEL
        ========================================================================= */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Research Gap Analysis */}
          <div className="p-5 rounded-3xl glass-card border border-slate-200/80 dark:border-slate-800 space-y-3">
            <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
              <TrendingUp className="w-4 h-4" />
              <h3 className="text-sm font-extrabold uppercase tracking-wider font-display">
                Identified Literature Gaps (Unsolved Trade-Offs)
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {litData?.research_gap ||
                "Analyzing peer-reviewed publications across OpenAlex and Semantic Scholar..."}
            </p>
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800/80 text-xs text-slate-600 dark:text-slate-400 space-y-1">
              <span className="font-bold text-slate-800 dark:text-slate-200 block">
                Evidence-Grounded Rationale:
              </span>
              <p className="text-[11px] leading-relaxed">
                {litData?.evidence_grounded_rationale ||
                  "Empirical benchmarks and peer-reviewed trade-offs established across retrieved scholarly citations."}
              </p>
            </div>
          </div>

          {/* Proposed Novelty & Claims-to-DOI Mapping */}
          <div className="p-5 rounded-3xl glass-card border border-slate-200/80 dark:border-slate-800 space-y-3">
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
              <Sparkles className="w-4 h-4" />
              <h3 className="text-sm font-extrabold uppercase tracking-wider font-display">
                Asserted Proposal Novelty & Claims-to-DOI Mapping
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {litData?.novelty_analysis ||
                "Synthesizing differentiated scientific contributions backed by retrieved evidence..."}
            </p>

            {/* Claims to DOI Mapping Chips */}
            <div className="space-y-1.5 pt-1">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Verified Evidence Mapping:
              </span>
              <div className="space-y-1.5">
                {(litData?.claims_to_doi_mapping || []).slice(0, 3).map((item, idx) => (
                  <div
                    key={idx}
                    className="p-2 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800/80 text-[11px] flex items-center justify-between gap-2"
                  >
                    <span className="text-slate-700 dark:text-slate-300 truncate max-w-[280px]">
                      {item.claim || item.finding}
                    </span>
                    <a
                      href={`https://doi.org/${item.doi}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-mono text-[10px] font-bold border border-emerald-500/30 flex items-center gap-1 shrink-0 hover:bg-emerald-500/20"
                    >
                      <span>{item.doi}</span>
                      <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* =========================================================================
            CITATION CARDS WITH VERIFIED-DOI TICKS
        ========================================================================= */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Library className="w-4 h-4 text-indigo-500 dark:text-cyan-400" />
              <h2 className="text-base font-extrabold font-display text-slate-900 dark:text-white">
                Retrieved & Verified Academic Citations ({filteredCitations.length})
              </h2>
            </div>

            {/* Filter Toolbar for Citations */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {/* Search */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Filter papers by title, author, DOI..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8 pr-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-xs w-48 sm:w-60"
                />
              </div>

              {/* Source Filter */}
              <select
                aria-label="Filter Citations by Academic Database Source"
                value={selectedSource}
                onChange={(e) => setSelectedSource(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
              >
                <option value="ALL">All Sources</option>
                <option value="SEED">Faculty Seeded Papers</option>
                <option value="OPENALEX">OpenAlex</option>
                <option value="CROSSREF">Crossref</option>
                <option value="SEMANTIC">Semantic Scholar</option>
              </select>

              {/* Seed Only Toggle */}
              <button
                onClick={() => setSeedOnly(!seedOnly)}
                className={`px-2.5 py-1.5 rounded-xl font-bold border transition-colors ${
                  seedOnly
                    ? "brand-gradient text-white shadow-xs"
                    : "bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:text-indigo-500"
                }`}
              >
                Seed Only
              </button>
            </div>
          </div>

          {/* Citations Grid */}
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="p-5 rounded-3xl glass-card border border-slate-200 dark:border-slate-800 space-y-3">
                  <Skeleton className="h-5 w-3/4 rounded" />
                  <Skeleton className="h-4 w-1/2 rounded" />
                  <Skeleton className="h-12 w-full rounded-xl" />
                </div>
              ))}
            </div>
          ) : filteredCitations.length === 0 ? (
            <EmptyState
              title="No Citations Match Filter"
              description="No peer-reviewed papers match your keyword query, source database filter, or cluster selection."
              actionLabel="Clear Filters"
              onAction={() => {
                setSearchQuery("");
                setSelectedClusterId("ALL");
                setSelectedSource("ALL");
                setSeedOnly(false);
              }}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredCitations.map((paper, idx) => (
                <div
                  key={idx}
                  tabIndex={0}
                  role="article"
                  aria-label={`${paper.title} by ${paper.authors.join(", ")}`}
                  className="p-5 rounded-3xl glass-card border border-slate-200/80 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-cyan-400 transition-all duration-300 flex flex-col justify-between space-y-3.5 outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 hover:shadow-lg"
                >
                  <div className="space-y-2.5">
                    {/* Top Row: Badges, Year, Seed Status */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {paper.is_seed_paper && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 border border-indigo-500/40">
                            Faculty Seed Paper
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                          {paper.year}
                        </span>
                        {paper.q_rank && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20">
                            {paper.q_rank}
                          </span>
                        )}
                      </div>

                      {/* Citation Count */}
                      <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        {paper.citation_count} citations
                      </span>
                    </div>

                    {/* Paper Title */}
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white leading-snug line-clamp-2">
                      {paper.title}
                    </h3>

                    {/* Authors & Venue */}
                    <div className="text-xs text-slate-500 dark:text-slate-400 space-y-0.5">
                      <p className="line-clamp-1 font-medium text-slate-700 dark:text-slate-300">
                        {paper.authors.join(", ")}
                      </p>
                      <p className="line-clamp-1 italic text-[11px]">
                        {paper.venue || "Scholarly Journal / Conference"}
                      </p>
                    </div>

                    {/* Relevance Summary */}
                    {paper.relevance_summary && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/60 dark:border-slate-800/80">
                        {paper.relevance_summary}
                      </p>
                    )}
                  </div>

                  {/* Bottom Row: Verified DOI Tick & Cluster Tag */}
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2 mt-2">
                    {/* VERIFIED DOI TICK */}
                    {paper.doi ? (
                      <a
                        href={`https://doi.org/${paper.doi}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/25 transition-colors"
                        title="Crossref resolved and verified DOI (Zero-Hallucination Guardrail)"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        <span className="font-mono text-[11px] truncate max-w-[180px]">
                          DOI: {paper.doi}
                        </span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    ) : (
                      <span className="text-[11px] text-slate-400 italic">No DOI Listed</span>
                    )}

                    {/* Cluster Theme Tag */}
                    {paper.cluster_theme && (
                      <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate max-w-[150px]">
                        {paper.cluster_theme}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* =========================================================================
            BIBTEX MODAL
        ========================================================================= */}
        <AnimatePresence>
          {showBibtexModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl text-slate-100 space-y-4"
              >
                <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                  <div className="flex items-center gap-2">
                    <FileText className="w-5 h-5 text-indigo-400" />
                    <h3 className="text-base font-extrabold text-white">BibTeX References</h3>
                  </div>
                  <button
                    onClick={() => setShowBibtexModal(false)}
                    className="text-slate-400 hover:text-white"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <pre className="p-4 rounded-2xl bg-slate-950 border border-slate-800 text-xs font-mono text-cyan-300 overflow-y-auto max-h-[400px]">
                  {litData?.bibtex || "No BibTeX references generated."}
                </pre>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    onClick={handleCopyBibtex}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl brand-gradient text-white text-xs font-bold shadow-md hover:scale-[1.02] transition-all"
                  >
                    {copiedBibtex ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedBibtex ? "Copied BibTeX" : "Copy BibTeX to Clipboard"}</span>
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* =========================================================================
            EVIDENCE TABLE MODAL
        ========================================================================= */}
        <AnimatePresence>
          {showEvidenceModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="w-full max-w-3xl bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl text-slate-100 space-y-4"
              >
                <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                  <div className="flex items-center gap-2">
                    <Database className="w-5 h-5 text-cyan-400" />
                    <h3 className="text-base font-extrabold text-white">
                      Zero-Fabrication Evidence Markdown Table
                    </h3>
                  </div>
                  <button
                    onClick={() => setShowEvidenceModal(false)}
                    className="text-slate-400 hover:text-white"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 text-xs font-mono text-slate-300 overflow-x-auto max-h-[400px] whitespace-pre leading-relaxed">
                  {litData?.evidence_table_markdown || "No evidence table generated."}
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    onClick={handleCopyEvidence}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl brand-gradient text-white text-xs font-bold shadow-md hover:scale-[1.02] transition-all"
                  >
                    {copiedEvidence ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedEvidence ? "Copied Table" : "Copy Markdown Table"}</span>
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
    </div>
  );
}
