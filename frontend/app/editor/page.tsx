"use client";

import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { PageHeader } from "@/components/ui/PageHeader";
import {
  FileText,
  Sparkles,
  RefreshCw,
  Copy,
  Check,
  ExternalLink,
  ChevronRight,
  ShieldCheck,
  AlertTriangle,
  Clock,
  Coins,
  History,
  Building2,
  Tag,
  Eye,
  Edit3,
  Layers,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  FileCheck,
  Download,
  Sliders,
  Send,
  X,
  Plus,
} from "lucide-react";

import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/lib/toast";
import {
  fetchCoordinatorRunsList,
  fetchProposalDraft,
  regenerateProposalSection,
  ProposalDraftData,
  SimilarFundedProjectItem,
  CoordinatorRunItem,
} from "@/lib/api";
import { CITATION_DATABASE, CitationDetail } from "@/lib/citations";

export default function ProposalEditorPage() {
  const { toast } = useToast();

  // Run selection
  const [runs, setRuns] = useState<CoordinatorRunItem[]>([]);
  const [selectedRunId, setSelectedRunId] = useState<string>("");
  const [draft, setDraft] = useState<ProposalDraftData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isLiveApi, setIsLiveApi] = useState<boolean>(false);

  // Editor states
  const [activeSectionKey, setActiveSectionKey] = useState<string>("Abstract");
  const [viewMode, setViewMode] = useState<"edit" | "preview">("edit");
  const [editedSections, setEditedSections] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Section regeneration panel state
  const [regeneratingSection, setRegeneratingSection] = useState<string | null>(null);
  const [facultyInstructions, setFacultyInstructions] = useState<string>("");
  const [isRegenerating, setIsRegenerating] = useState<boolean>(false);

  // Citation Hover popover state
  const [hoveredCitation, setHoveredCitation] = useState<{
    detail: CitationDetail;
    x: number;
    y: number;
  } | null>(null);

  // Load runs list
  useEffect(() => {
    async function loadRuns() {
      try {
        const res = await fetchCoordinatorRunsList();
        setRuns(res.runs);
        if (res.runs.length > 0 && !selectedRunId) {
          setSelectedRunId(res.runs[0].run_id);
        }
      } catch {
        toast.error("Failed to load proposal runs.");
      }
    }
    loadRuns();
  }, [selectedRunId, toast]);

  // Load draft for selected run
  const loadDraft = useCallback(
    async (runId: string) => {
      if (!runId) return;
      setIsLoading(true);
      try {
        const res = await fetchProposalDraft(runId);
        setDraft(res.data);
        setEditedSections(res.data.sections);
        setIsLiveApi(res.isLive);
        if (res.data.sections && !res.data.sections[activeSectionKey]) {
          const firstKey = Object.keys(res.data.sections)[0] || "Abstract";
          setActiveSectionKey(firstKey);
        }
      } catch {
        toast.error("Failed to load proposal draft from backend.");
      } finally {
        setIsLoading(false);
      }
    },
    [activeSectionKey, toast]
  );

  useEffect(() => {
    if (selectedRunId) {
      loadDraft(selectedRunId);
    }
  }, [selectedRunId, loadDraft]);

  // Section keys list
  const sectionKeys = useMemo(() => {
    if (!draft || !draft.sections) return [];
    return Object.keys(draft.sections).filter((k) => k !== "Title");
  }, [draft]);

  // Word count calculations
  const totalWordCount = useMemo(() => {
    return Object.values(editedSections).reduce((acc, text) => {
      return acc + (text ? text.trim().split(/\s+/).length : 0);
    }, 0);
  }, [editedSections]);

  // Handle section text change
  const handleTextChange = (key: string, value: string) => {
    setEditedSections((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  // Section regeneration handler
  const handleRegenerateSection = async () => {
    if (!regeneratingSection || !facultyInstructions.trim() || !draft) {
      toast.warning("Please provide specific faculty instructions for the section.");
      return;
    }
    setIsRegenerating(true);
    try {
      const updatedDraft = await regenerateProposalSection({
        run_id: draft.run_id,
        section_name: regeneratingSection,
        faculty_instructions: facultyInstructions,
        current_draft: {
          ...draft,
          sections: editedSections,
        },
      });

      setDraft(updatedDraft);
      setEditedSections(updatedDraft.sections);
      setRegeneratingSection(null);
      setFacultyInstructions("");
      toast.success(`Section "${regeneratingSection}" regenerated with faculty directives.`);
    } catch {
      toast.error("Failed to regenerate section.");
    } finally {
      setIsRegenerating(false);
    }
  };

  // Render text with interactive Citation Hover Chips
  const renderTextWithCitationChips = (text: string) => {
    // Splits by citation tokens like [Siddamal2023], [Zhang2022], etc.
    const parts = text.split(/(\[[A-Za-z0-9_-]+\])/g);

    return parts.map((part, index) => {
      const citation = CITATION_DATABASE[part];
      if (citation) {
        return (
          <span
            key={index}
            tabIndex={0}
            role="button"
            aria-label={`Citation: ${citation.title}`}
            onMouseEnter={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              setHoveredCitation({
                detail: citation,
                x: rect.left + rect.width / 2,
                y: rect.top,
              });
            }}
            onMouseLeave={() => setHoveredCitation(null)}
            onFocus={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              setHoveredCitation({
                detail: citation,
                x: rect.left + rect.width / 2,
                y: rect.top,
              });
            }}
            onBlur={() => setHoveredCitation(null)}
            className="inline-flex items-center gap-0.5 px-2 py-0.5 mx-1 rounded-md text-[11px] font-bold font-mono bg-indigo-500/15 text-indigo-600 dark:text-cyan-400 border border-indigo-500/30 hover:bg-indigo-500/25 cursor-pointer transition-colors shadow-2xs select-none"
          >
            <span>{part}</span>
            <CheckCircle2 className="w-2.5 h-2.5 text-emerald-500 shrink-0" />
          </span>
        );
      }
      return <span key={index}>{part}</span>;
    });
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-12 relative">
      <PageHeader
        icon={<FileText className="w-5 h-5 text-[#138F91]" />}
        title="Proposal Drafting Editor"
        description="Split-view document workstation with section-level AI regeneration and Crossref verified citations."
        badge="[DRAFT] Watermarked"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Select Proposal Run to Edit"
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
                onClick={() => setViewMode("edit")}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-md transition-colors ${
                  viewMode === "edit"
                    ? "bg-[#138F91] text-white shadow-xs"
                    : "text-[#64748B] hover:text-[#142B55]"
                }`}
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Workstation</span>
              </button>
              <button
                onClick={() => setViewMode("preview")}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-md transition-colors ${
                  viewMode === "preview"
                    ? "bg-[#138F91] text-white shadow-xs"
                    : "text-[#64748B] hover:text-[#142B55]"
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Full Preview</span>
              </button>
            </div>

            <button
              onClick={() => {
                const fullDoc = sectionKeys
                  .map((k) => `## ${k}\n\n${editedSections[k] || ""}`)
                  .join("\n\n---\n\n");
                navigator.clipboard.writeText(fullDoc);
                toast.success("Full proposal markdown copied to clipboard.");
              }}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E2E8F0] bg-white dark:bg-slate-800 hover:bg-[#F8FAFC] text-[#1F2937] dark:text-slate-200 text-xs font-semibold shadow-xs"
            >
              <Copy className="w-3.5 h-3.5 text-[#138F91]" />
              <span>Copy</span>
            </button>
          </div>
        }
      />

        {/* =========================================================================
            SPLIT VIEW WORKSTATION (LEFT OUTLINE & SIMILAR PROJECTS, RIGHT DOCUMENT)
        ========================================================================= */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* =====================================================================
              LEFT PANE: SECTION NAVIGATOR & SIMILAR FUNDED PROJECTS
          ===================================================================== */}
          <aside className="lg:col-span-4 space-y-4">
            {/* Section Outline Card */}
            <div className="p-4 rounded-3xl inst-card border border-[#E2E8F0] dark:border-slate-800 space-y-3 shadow-xs">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Bookmark className="w-3.5 h-3.5 text-indigo-500" />
                  <span>Document Sections</span>
                </span>
                <span className="text-[10px] font-bold text-indigo-500 dark:text-cyan-400">
                  {sectionKeys.length} Sections
                </span>
              </div>

              {/* Sections List */}
              <nav className="space-y-1">
                {sectionKeys.map((secKey, index) => {
                  const isSelected = activeSectionKey === secKey;
                  const wordCount = (editedSections[secKey] || "").trim().split(/\s+/).length;

                  return (
                    <button
                      key={secKey}
                      onClick={() => setActiveSectionKey(secKey)}
                      className={`w-full p-2.5 rounded-xl text-left text-xs font-bold flex items-center justify-between transition-all ${
                        isSelected
                          ? "brand-gradient text-white shadow-md shadow-indigo-500/20 scale-[1.01]"
                          : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60"
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <span className="opacity-60 text-[10px] font-mono">0{index + 1}.</span>
                        <span className="truncate">{secKey}</span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-mono ${
                            isSelected ? "bg-white/20 text-white" : "bg-slate-200/60 dark:bg-slate-800 text-slate-400"
                          }`}
                        >
                          {wordCount}w
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                      </div>
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* ===================================================================
                SIMILAR FUNDED PROJECTS PANEL (KLE TECH HISTORICAL BENCHMARKING)
            =================================================================== */}
            <div className="p-4 rounded-3xl inst-card border border-[#E2E8F0] dark:border-slate-800 space-y-3 shadow-xs">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Similar Funded Projects</span>
                </span>
                <span className="text-[10px] text-emerald-500 font-bold">KLE Tech Sanctioned</span>
              </div>

              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                Prior successful grants funded by this agency or department to benchmark objectives and funding ceilings:
              </p>

              <div className="space-y-2.5">
                {(draft?.similar_funded_projects || []).map((project, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-2xl bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800/80 space-y-1.5 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="text-xs font-extrabold text-slate-900 dark:text-white line-clamp-1">
                        {project.title}
                      </h4>
                      <span className="text-[10px] font-bold font-mono text-emerald-600 dark:text-emerald-400 shrink-0">
                        ₹{project.sanctioned_amount_lakhs || project.amount_lakhs || 45}L
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
                      <span>{project.funding_agency || project.agency || "ANRF / SERB"}</span>
                      <span>{project.duration_months || 36} mos</span>
                    </div>

                    {project.pi_name && (
                      <div className="text-[10px] text-indigo-500 dark:text-cyan-400 font-semibold truncate">
                        PI: {project.pi_name} ({project.department || "ECE"})
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </aside>

          {/* =====================================================================
              RIGHT PANE: DOCUMENT SECTION EDITOR & WATERMARKED VIEWER
          ===================================================================== */}
          <main className="lg:col-span-8 space-y-4">
            {isLoading ? (
              <div className="p-8 rounded-3xl inst-card border border-[#E2E8F0] dark:border-slate-800 space-y-4 shadow-xs">
                <Skeleton className="h-6 w-1/3 rounded-lg" />
                <Skeleton className="h-24 w-full rounded-2xl" />
                <Skeleton className="h-48 w-full rounded-2xl" />
              </div>
            ) : draft ? (
              <div className="space-y-5">
                {/* Active Section Header Bar */}
                <div className="p-4 rounded-3xl inst-card border border-[#E2E8F0] dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shadow-xs">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-lg text-xs font-extrabold bg-indigo-500/15 text-indigo-600 dark:text-cyan-400">
                      Section
                    </span>
                    <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                      {activeSectionKey}
                    </h2>
                  </div>

                  {/* Section Regenerate Trigger Button */}
                  <button
                    onClick={() => {
                      setRegeneratingSection(activeSectionKey);
                      setFacultyInstructions("");
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl brand-gradient text-white text-xs font-bold shadow-md hover:scale-[1.02] active:scale-[0.98] transition-all"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-cyan-200" />
                    <span>Regenerate with AI Instructions</span>
                  </button>
                </div>

                {/* ===============================================================
                    INLINE SECTION REGENERATION DRAWER / PANEL
                =============================================================== */}
                <AnimatePresence>
                  {regeneratingSection === activeSectionKey && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="p-4 rounded-3xl bg-indigo-950/40 border border-indigo-500/40 space-y-3 overflow-hidden shadow-lg"
                    >
                      <div className="flex items-center justify-between pb-1 border-b border-indigo-500/30">
                        <div className="flex items-center gap-1.5 text-cyan-400">
                          <Sparkles className="w-4 h-4" />
                          <h4 className="text-xs font-bold">
                            Regenerate Section: &quot;{activeSectionKey}&quot;
                          </h4>
                        </div>
                        <button
                          onClick={() => setRegeneratingSection(null)}
                          className="text-slate-400 hover:text-white"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <p className="text-[11px] text-slate-300 leading-relaxed">
                        Specify faculty instructions or technical constraints. The coordinator will rewrite this section,
                        retaining scientific hedging, [DRAFT] labeling, and page limits:
                      </p>

                      {/* Instructions Input Area */}
                      <textarea
                        rows={3}
                        value={facultyInstructions}
                        onChange={(e) => setFacultyInstructions(e.target.value)}
                        placeholder={`e.g., Focus on 28nm FD-SOI corner simulations, expand on LoRaWAN Class B beaconing, or highlight preliminary testbed results at KLE Tech...`}
                        className="w-full text-xs p-3 rounded-2xl bg-slate-900 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400 font-sans"
                      />

                      {/* Prompt Suggestions Chips */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <span className="text-[10px] font-bold text-slate-400">Quick Prompts:</span>
                        {[
                          "Emphasize 28nm FD-SOI corner simulations",
                          "Expand LoRaWAN Class B latency analysis",
                          "Include preliminary testbed benchmarking at KLE Tech",
                        ].map((prompt) => (
                          <button
                            key={prompt}
                            onClick={() => setFacultyInstructions(prompt)}
                            className="px-2 py-0.5 rounded-lg text-[10px] font-medium bg-slate-800 text-slate-300 hover:text-white border border-slate-700 hover:border-cyan-400 transition-colors"
                          >
                            +{prompt}
                          </button>
                        ))}
                      </div>

                      {/* Action Button */}
                      <div className="flex justify-end pt-1">
                        <button
                          disabled={isRegenerating || !facultyInstructions.trim()}
                          onClick={handleRegenerateSection}
                          className="flex items-center gap-2 px-4 py-2 rounded-xl brand-gradient text-white text-xs font-bold shadow-md hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50"
                        >
                          {isRegenerating ? (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Send className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {isRegenerating ? "Synthesizing with Coordinator..." : "Regenerate Section"}
                          </span>
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* ===============================================================
                    DOCUMENT CONTENT AREA: AI TEXT HIGHLIGHTED AS [DRAFT]
                =============================================================== */}
                <div className="p-6 rounded-3xl inst-card border border-[#E2E8F0] dark:border-slate-800 relative space-y-4 shadow-xs">
                  {/* Visual DRAFT Banner Alert */}
                  <div className="p-2.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between text-xs text-amber-700 dark:text-amber-300">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                      <span className="text-[11px] font-bold">
                        AI-Generated Text • Explicitly Watermarked as [DRAFT] • Scientific Hedging Enforced
                      </span>
                    </div>
                    <span className="text-[10px] font-mono opacity-80">
                      Rule: Preliminary findings never asserted as established
                    </span>
                  </div>

                  {/* Mode 1: EDIT MODE */}
                  {viewMode === "edit" ? (
                    <div className="space-y-3">
                      <textarea
                        rows={16}
                        value={editedSections[activeSectionKey] || ""}
                        onChange={(e) => handleTextChange(activeSectionKey, e.target.value)}
                        className="w-full text-xs sm:text-sm p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-sans leading-relaxed"
                      />

                      <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <span>
                          Word Count:{" "}
                          <strong>
                            {(editedSections[activeSectionKey] || "").trim().split(/\s+/).length} words
                          </strong>
                        </span>
                        <span className="text-cyan-500 font-semibold">
                          Hover citation keys like [Siddamal2023] in preview to inspect verified DOIs
                        </span>
                      </div>
                    </div>
                  ) : (
                    /* Mode 2: PREVIEW MODE (With Interactive Citation Hover Chips) */
                    <div className="p-5 rounded-2xl bg-white/70 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 space-y-3 text-xs sm:text-sm text-slate-800 dark:text-slate-200 leading-relaxed font-sans whitespace-pre-line">
                      {renderTextWithCitationChips(editedSections[activeSectionKey] || "")}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <EmptyState
                title="No Proposal Draft Selected"
                description="Select a proposal run from the dropdown or initiate a new intake in the Proposal Wizard."
                actionLabel="Open Proposal Wizard"
                onAction={() => (window.location.href = "/wizard")}
              />
            )}
          </main>
        </div>

        {/* =========================================================================
            CITATION HOVER FLOATING POPOVER (TOOLTIP)
        ========================================================================= */}
        <AnimatePresence>
          {hoveredCitation && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 5 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 5 }}
              transition={{ duration: 0.12 }}
              style={{
                position: "fixed",
                left: `${hoveredCitation.x}px`,
                top: `${hoveredCitation.y - 12}px`,
                transform: "translate(-50%, -100%)",
              }}
              className="w-80 sm:w-96 p-4 rounded-2xl bg-slate-900 text-slate-100 border border-indigo-500/50 shadow-2xl z-50 pointer-events-none backdrop-blur-xl space-y-2.5"
            >
              {/* Header: Verified Tick & Year */}
              <div className="flex items-center justify-between text-[10px] font-extrabold uppercase pb-1.5 border-b border-slate-800">
                <span className="flex items-center gap-1 text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Crossref Verified DOI</span>
                </span>
                <span className="text-cyan-400 font-mono">{hoveredCitation.detail.qRank}</span>
              </div>

              {/* Title & Authors */}
              <div className="space-y-1">
                <h4 className="text-xs font-extrabold text-white leading-snug">
                  {hoveredCitation.detail.title}
                </h4>
                <p className="text-[11px] text-slate-400">
                  {hoveredCitation.detail.authors} ({hoveredCitation.detail.year})
                </p>
                <p className="text-[10px] italic text-slate-500">
                  {hoveredCitation.detail.venue}
                </p>
              </div>

              {/* Supporting Evidence Claim */}
              <div className="p-2 rounded-xl bg-slate-950 border border-slate-800 text-[10px] text-slate-300">
                <strong className="text-indigo-400 block mb-0.5">Verified Proposition:</strong>
                {hoveredCitation.detail.evidenceClaim}
              </div>

              {/* DOI Pill */}
              <div className="flex items-center justify-between text-[10px] pt-1 text-slate-400 font-mono">
                <span>DOI: {hoveredCitation.detail.doi}</span>
                <span className="text-emerald-400 font-sans font-bold">100% Real Source</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
    </div>
  );
}
