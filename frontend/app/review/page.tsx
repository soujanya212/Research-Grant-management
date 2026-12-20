"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { PageHeader } from "@/components/ui/PageHeader";
import {
  CheckCircle2,
  ShieldCheck,
  AlertTriangle,
  AlertCircle,
  XCircle,
  Clock,
  History,
  FileText,
  RotateCcw,
  Sparkles,
  GitBranch,
  ChevronRight,
  ChevronDown,
  Layers,
  ArrowRight,
  ExternalLink,
  Info,
  Check,
  Edit3,
  Lock,
  Search,
  Filter,
  Copy,
  CheckCheck,
  Sliders,
  Maximize2,
  Minimize2,
  Eye,
  Key,
  ShieldAlert,
  Building2,
  Coins,
  Cpu,
  RefreshCw,
} from "lucide-react";

import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/lib/toast";
import { useThemeContext, Role } from "@/lib/theme";
import {
  fetchCoordinatorRunsList,
  CoordinatorRunItem,
} from "@/lib/api";
import {
  fetchReviewDossier,
  submitHumanReviewDecision,
  publishApprovedProposal,
  rollbackProposalRun,
  editProposalAfterSignoff,
  ReviewDossier,
  DiffSection,
  DiffToken,
  VersionItem,
  ComplianceCheckItem,
} from "@/lib/reviewApi";

type ReviewTab = "diff" | "validation" | "versions";
type DiffViewMode = "split" | "unified";

function ReviewGateContent() {
  const searchParams = useSearchParams();
  const urlProposalId = searchParams?.get("proposal_id") || "";
  const urlRunId = searchParams?.get("run_id") || "";
  const urlVersion = searchParams?.get("version") || searchParams?.get("target_version") || "";

  const { toast } = useToast();
  const { role, displayRole, canonicalRole, permissions } = useThemeContext();

  // State: Runs & Selection
  const [runsList, setRunsList] = useState<CoordinatorRunItem[]>([]);
  const [selectedProposalId, setSelectedProposalId] = useState<string>(urlProposalId);
  const [selectedRunId, setSelectedRunId] = useState<string>(urlRunId);
  const [searchRunQuery, setSearchRunQuery] = useState("");
  const [isRunDropdownOpen, setIsRunDropdownOpen] = useState(false);

  // State: Dossier Data
  const [dossier, setDossier] = useState<ReviewDossier | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ReviewTab>("diff");
  const [diffMode, setDiffMode] = useState<DiffViewMode>("split");

  // State: Version Comparison
  const [baselineVersion, setBaselineVersion] = useState<number>(1);
  const [targetVersion, setTargetVersion] = useState<number>(Number(urlVersion) || 2);
  const [activeSectionKey, setActiveSectionKey] = useState<string>("");

  // Modals
  const [isApproveModalOpen, setIsApproveModalOpen] = useState(false);
  const [isOverrideModalOpen, setIsOverrideModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [isRollbackModalOpen, setIsRollbackModalOpen] = useState(false);
  const [isEvidenceDrawerOpen, setIsEvidenceDrawerOpen] = useState(false);
  const [selectedEvidenceCheck, setSelectedEvidenceCheck] = useState<ComplianceCheckItem | null>(null);
  const [isShortcutsModalOpen, setIsShortcutsModalOpen] = useState(false);

  // Modal Form Inputs
  const [approvalNotes, setApprovalNotes] = useState("");
  const [publishImmediately, setPublishImmediately] = useState(true);
  const [overrideReason, setOverrideReason] = useState("");
  const [editSectionKey, setEditSectionKey] = useState<string>("");
  const [editTextContent, setEditTextContent] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [rollbackTargetVersion, setRollbackTargetVersion] = useState<number>(1);
  const [rollbackReason, setRollbackReason] = useState("");

  // Action Loading States
  const [isSubmittingAction, setIsSubmittingAction] = useState(false);
  const [copiedHash, setCopiedHash] = useState<string | null>(null);

  // Validation filter
  const [validationFilter, setValidationFilter] = useState<"all" | "pass" | "flags">("all");

  // Load Runs List on Mount
  useEffect(() => {
    async function loadRuns() {
      try {
        const res = await fetchCoordinatorRunsList();
        const runs = res.runs || [];
        setRunsList(runs);

        // If URL provided proposal_id or run_id, respect URL selection!
        if (urlProposalId || urlRunId) {
          return;
        }

        if (runs.length > 0) {
          const waitingRun = runs.find((r) => r.status === "WAITING_HUMAN_APPROVAL");
          const defaultRun = waitingRun || runs[0];
          setSelectedRunId(defaultRun.run_id);
          if (defaultRun.proposal_id) setSelectedProposalId(defaultRun.proposal_id);
        }
      } catch (err: any) {
        console.error("Failed to load coordinator runs:", err);
      }
    }
    loadRuns();
  }, [urlProposalId, urlRunId]);

  // Fetch Review Dossier when target identifier changes
  const loadDossier = useCallback(
    async (idToFetch: string, baseVer?: number, tgtVer?: number, propId?: string) => {
      const queryId = propId || idToFetch;
      if (!queryId) return;
      try {
        setLoading(true);
        setError(null);
        const data = await fetchReviewDossier(queryId, baseVer, tgtVer, propId);
        setDossier(data);
        if (data.run?.run_id) {
          setSelectedRunId(data.run.run_id);
        }
        if (data.proposal_id || data.current_proposal?.proposal_id) {
          setSelectedProposalId(data.proposal_id || data.current_proposal?.proposal_id || "");
        }
        if (data.versions && data.versions.length >= 1) {
          setBaselineVersion(data.selected_diff.baseline_version);
          setTargetVersion(tgtVer !== undefined ? tgtVer : data.selected_diff.target_version);
        }
        if (data.selected_diff && data.selected_diff.sections.length > 0 && !activeSectionKey) {
          setActiveSectionKey(data.selected_diff.sections[0].section_key);
        }
      } catch (err: any) {
        console.error("Failed to fetch review dossier:", err);
        setError(err.message || `Failed to load review dossier for ${queryId}.`);
        setDossier(null);
      } finally {
        setLoading(false);
      }
    },
    [activeSectionKey]
  );

  useEffect(() => {
    const targetToFetch = selectedProposalId || selectedRunId || urlProposalId || urlRunId;
    if (targetToFetch) {
      loadDossier(targetToFetch, baselineVersion, targetVersion, selectedProposalId || urlProposalId);
    }
  }, [selectedProposalId, selectedRunId, baselineVersion, targetVersion, urlProposalId, urlRunId, loadDossier]);

  // Global Keyboard Shortcuts
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      // Don't trigger if user is typing in an input or textarea
      const target = e.target as HTMLElement;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable) {
        if (e.key === "Escape") {
          setIsApproveModalOpen(false);
          setIsOverrideModalOpen(false);
          setIsEditModalOpen(false);
          setIsRejectModalOpen(false);
          setIsRollbackModalOpen(false);
          setIsEvidenceDrawerOpen(false);
          setIsShortcutsModalOpen(false);
        }
        return;
      }

      if (e.key === "Escape") {
        setIsApproveModalOpen(false);
        setIsOverrideModalOpen(false);
        setIsEditModalOpen(false);
        setIsRejectModalOpen(false);
        setIsRollbackModalOpen(false);
        setIsEvidenceDrawerOpen(false);
        setIsShortcutsModalOpen(false);
      } else if (e.key === "a" || e.key === "A") {
        e.preventDefault();
        setIsApproveModalOpen(true);
      } else if (e.key === "o" || e.key === "O") {
        e.preventDefault();
        setIsOverrideModalOpen(true);
      } else if (e.key === "e" || e.key === "E") {
        e.preventDefault();
        if (dossier?.current_proposal.sections) {
          const firstKey = Object.keys(dossier.current_proposal.sections)[0] || "";
          setEditSectionKey(firstKey);
          setEditTextContent(dossier.current_proposal.sections[firstKey] || "");
        }
        setIsEditModalOpen(true);
      } else if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        setIsRollbackModalOpen(true);
      } else if (e.key === "d" || e.key === "D") {
        e.preventDefault();
        setDiffMode((prev) => (prev === "split" ? "unified" : "split"));
      } else if (e.key === "1") {
        setActiveTab("diff");
      } else if (e.key === "2") {
        setActiveTab("validation");
      } else if (e.key === "3") {
        setActiveTab("versions");
      } else if (e.key === "?") {
        setIsShortcutsModalOpen(true);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [dossier]);

  // Handlers for Decisions
  const handleApprove = async () => {
    if (!selectedRunId) return;
    try {
      setIsSubmittingAction(true);
      const activeRoleLabel = displayRole || (role === "Dean" ? "Dean R&D" : role);
      const activeProposalId = dossier?.current_proposal?.proposal_id || dossier?.proposal_id || selectedProposalId;
      await submitHumanReviewDecision(selectedRunId, {
        proposal_id: activeProposalId,
        decision: "APPROVE",
        reviewer_role: activeRoleLabel,
        reviewer_name: activeRoleLabel === "Dean R&D" ? "Prof. Ashok Rao" : "KLE Tech Authorized Signatory",
        comments: approvalNotes || "Institutional approval granted by statutory review gate.",
      });

      if (publishImmediately) {
        await publishApprovedProposal(selectedRunId, "Dean R&D");
        toast.success(
          "Proposal Approved & Published!",
          "Registered in the KLE Tech Governed Publication Registry with immutable manifest."
        );
      } else {
        toast.success("Proposal Approved", "Status updated to APPROVED. Ready for governed publish.");
      }

      setIsApproveModalOpen(false);
      setApprovalNotes("");
      loadDossier(selectedRunId, baselineVersion, targetVersion);
    } catch (err: any) {
      toast.error("Approval Failed", err.message || "Failed to record approval.");
    } finally {
      setIsSubmittingAction(false);
    }
  };

  const handleOverride = async () => {
    if (!selectedRunId) return;
    if (!overrideReason || overrideReason.trim().length < 10) {
      toast.error(
        "Mandatory Justification Required",
        "KLE Tech University Research Statutes strictly require at least 10 characters justifying policy override."
      );
      return;
    }

    try {
      setIsSubmittingAction(true);
      const activeProposalId = dossier?.current_proposal?.proposal_id || dossier?.proposal_id || selectedProposalId;
      await submitHumanReviewDecision(selectedRunId, {
        proposal_id: activeProposalId,
        decision: "OVERRIDE",
        reviewer_role: "Dean R&D",
        reviewer_name: "Dr. Ashok Rao",
        comments: "Statutory administrative override granted under Dean R&D discretionary powers.",
        override_reason: overrideReason.trim(),
      });

      if (publishImmediately) {
        await publishApprovedProposal(selectedRunId, "Dean R&D");
        toast.warning(
          "Override Signed & Published!",
          "Override rationale permanently anchored to the SHA-256 tamper-evident ledger."
        );
      } else {
        toast.warning(
          "Override Recorded",
          "Proposal approved via Dean R&D override. Reason anchored in audit trail."
        );
      }

      setIsOverrideModalOpen(false);
      setOverrideReason("");
      loadDossier(selectedRunId, baselineVersion, targetVersion);
    } catch (err: any) {
      toast.error("Override Failed", err.message || "Failed to submit policy override.");
    } finally {
      setIsSubmittingAction(false);
    }
  };

  const handleEditProposal = async () => {
    if (!selectedRunId || !editSectionKey) return;
    try {
      setIsSubmittingAction(true);
      const modifiedFields = {
        sections: {
          [editSectionKey]: editTextContent,
        },
      };

      await editProposalAfterSignoff(
        selectedRunId,
        modifiedFields,
        role === "Dean" ? "Dean R&D" : "Faculty",
        role === "Dean" ? "Dr. Ashok Rao" : "Dr. Amit V. Kachavimath",
        dossier?.run.department || "CSE"
      );

      toast.info(
        "Edits Applied & Review Re-Triggered",
        "Existing approval revoked, proposal version incremented, and compliance re-evaluated."
      );

      setIsEditModalOpen(false);
      loadDossier(selectedRunId);
    } catch (err: any) {
      toast.error("Edit Failed", err.message || "Failed to apply edits.");
    } finally {
      setIsSubmittingAction(false);
    }
  };

  const handleRollback = async () => {
    if (!selectedRunId) return;
    if (!rollbackReason || rollbackReason.trim().length < 5) {
      toast.error("Reason Required", "Please provide a specific reason for administrative rollback.");
      return;
    }

    try {
      setIsSubmittingAction(true);
      const res = await rollbackProposalRun(
        selectedRunId,
        rollbackTargetVersion,
        rollbackReason.trim(),
        role === "Dean" ? "Dean R&D" : "Dean R&D"
      );

      toast.info(
        "Proposal Rolled Back Successfully",
        `Active status rolled back to version ${res.rolled_back_to}. Audit entry generated.`
      );

      setIsRollbackModalOpen(false);
      setRollbackReason("");
      loadDossier(selectedRunId);
    } catch (err: any) {
      toast.error("Rollback Failed", err.message || "Failed to rollback proposal version.");
    } finally {
      setIsSubmittingAction(false);
    }
  };

  const handleReject = async () => {
    if (!selectedRunId) return;
    if (!rejectReason || rejectReason.trim().length < 5) {
      toast.error("Reason Required", "Please provide a reason for rejecting and archiving the proposal.");
      return;
    }

    try {
      setIsSubmittingAction(true);
      const activeRoleLabel = displayRole || (role === "Dean" ? "Dean R&D" : role);
      const activeProposalId = dossier?.current_proposal?.proposal_id || dossier?.proposal_id || selectedProposalId;
      await submitHumanReviewDecision(selectedRunId, {
        proposal_id: activeProposalId,
        decision: "REJECT",
        reviewer_role: activeRoleLabel,
        reviewer_name: activeRoleLabel === "Dean R&D" ? "Prof. Ashok Rao" : "KLE Tech Authorized Signatory",
        comments: rejectReason.trim(),
      });

      toast.error("Proposal Rejected & Archived", "Pipeline status updated to REJECTED. Recorded in audit ledger.");
      setIsRejectModalOpen(false);
      setRejectReason("");
      loadDossier(selectedRunId);
    } catch (err: any) {
      toast.error("Reject Failed", err.message || "Failed to reject proposal.");
    } finally {
      setIsSubmittingAction(false);
    }
  };

  const handleCopyHash = (hash: string) => {
    navigator.clipboard.writeText(hash);
    setCopiedHash(hash);
    toast.info("Hash Copied", "Manifest SHA-256 copied to clipboard.");
    setTimeout(() => setCopiedHash(null), 2500);
  };

  // Filtered Compliance Checks
  const filteredChecks = useMemo(() => {
    if (!dossier) return [];
    const checks = dossier.validation_report.compliance_matrix;
    if (validationFilter === "pass") return checks.filter((c) => c.status === "PASS");
    if (validationFilter === "flags") return checks.filter((c) => c.status !== "PASS");
    return checks;
  }, [dossier, validationFilter]);

  // Filtered Runs for Dropdown Search
  const filteredRuns = useMemo(() => {
    if (!searchRunQuery.trim()) return runsList;
    const q = searchRunQuery.toLowerCase();
    return runsList.filter(
      (r) =>
        r.run_id.toLowerCase().includes(q) ||
        r.faculty_id.toLowerCase().includes(q) ||
        r.department.toLowerCase().includes(q) ||
        r.status.toLowerCase().includes(q)
    );
  }, [runsList, searchRunQuery]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Page Header */}
      <PageHeader
        icon={<CheckCircle2 className="w-5 h-5 text-[#138F91]" />}
        title={dossier ? dossier.current_proposal.title : (loading ? "Loading Proposal Dossier..." : "Grant Review Gate & Governed Sign-Off")}
        description={`Proposal ID: ${dossier?.current_proposal?.proposal_id || dossier?.proposal_id || selectedProposalId || "Resolving ID"} • PI: ${dossier?.run.faculty_name || "Faculty PI"} (${dossier?.run.department || "KLE Tech"}) • Scheme: ${dossier?.run.target_scheme || "ANRF_CRG"} • Proposed: ₹${dossier?.current_proposal.grand_total_lakhs?.toFixed(2) || "48.09"}L`}
        badge={dossier?.run.status ? dossier.run.status.replace(/_/g, " ") : "Review Stage"}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {/* Run / Proposal Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsRunDropdownOpen(!isRunDropdownOpen)}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-800 hover:bg-[#F8FAFC] text-[#1F2937] dark:text-slate-200 border border-[#E2E8F0] dark:border-slate-700 flex items-center gap-2 transition shadow-xs"
                aria-haspopup="true"
                aria-expanded={isRunDropdownOpen}
              >
                <FileText className="w-3.5 h-3.5 text-[#138F91]" />
                <span className="font-mono truncate max-w-[140px] sm:max-w-[180px]">
                  {dossier?.current_proposal?.proposal_id || selectedProposalId || selectedRunId || "Select Proposal"}
                </span>
                <ChevronDown className="w-3.5 h-3.5 opacity-60" />
              </button>

              {isRunDropdownOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl inst-card shadow-lg z-50 p-3 space-y-2 max-h-96 overflow-y-auto">
                  <div className="relative">
                    <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search by Proposal ID, Run ID, PI or Dept..."
                      value={searchRunQuery}
                      onChange={(e) => setSearchRunQuery(e.target.value)}
                      className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg bg-[#F8FAFC] dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 text-[#1F2937] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#138F91]/20 focus:border-[#138F91]"
                    />
                  </div>

                  <div className="space-y-1">
                    {filteredRuns.map((r) => (
                      <div
                        key={r.run_id}
                        onClick={() => {
                          setSelectedRunId(r.run_id);
                          if (r.proposal_id) setSelectedProposalId(r.proposal_id);
                          setIsRunDropdownOpen(false);
                          loadDossier(r.run_id, 1, undefined, r.proposal_id);
                        }}
                        className={`p-2.5 rounded-lg text-xs cursor-pointer transition ${
                          selectedRunId === r.run_id || (r.proposal_id && selectedProposalId === r.proposal_id)
                            ? "bg-[#F0FDFA] dark:bg-teal-950/40 text-[#138F91] border border-teal-200 dark:border-teal-800"
                            : "hover:bg-[#F8FAFC] dark:hover:bg-slate-800 text-[#1F2937] dark:text-slate-200"
                        }`}
                      >
                        <div className="flex items-center justify-between font-mono font-bold">
                          <span>{r.proposal_id || r.run_id}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                            {r.department}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#64748B] dark:text-slate-400 truncate mt-0.5">
                          {r.run_id} • {r.faculty_id} • Dept of {r.department}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={() => loadDossier(selectedProposalId || selectedRunId, baselineVersion, targetVersion)}
              disabled={loading}
              className="p-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#F8FAFC] text-[#64748B] disabled:opacity-50"
              title="Refresh Review Dossier"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-[#138F91]" : ""}`} />
            </button>
          </div>
        }
      />

      {/* Role Capability Banner */}
        {role === "Faculty" && (
          <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-amber-900 dark:text-amber-200 text-xs sm:text-sm flex items-start gap-3">
            <Info className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold">Logged in as Faculty Member</p>
              <p className="opacity-90 leading-relaxed">
                You can review proposal diffs, inspect validation evidence, and request edits. Institutional review
                sign-off and statutory overrides require HoD, Research Office, or Dean R&D authorization. You can switch
                roles in the top-right header anytime for simulation.
              </p>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* Navigation Tabs & View Controls */}
        {/* ========================================================================= */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-2">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("diff")}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === "diff"
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/20"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              <GitBranch className="w-4 h-4" />
              Side-by-Side Diff
              {dossier && (
                <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] bg-white/20">
                  {dossier.selected_diff.sections_modified} modified
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("validation")}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === "validation"
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/20"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              Validation Report
              {dossier && (
                <span
                  className={`ml-1 px-1.5 py-0.2 rounded-full text-[10px] ${
                    dossier.validation_report.hard_gate.gate_status === "PASSED"
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "bg-amber-500/20 text-amber-300"
                  }`}
                >
                  {dossier.validation_report.hard_gate.gate_status}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("versions")}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === "versions"
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/20"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              <History className="w-4 h-4" />
              Version History & Rollback
              {dossier && (
                <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] bg-slate-200 dark:bg-slate-700">
                  {dossier.versions.length}
                </span>
              )}
            </button>
          </div>

          {/* Right controls: View mode toggle when on diff tab */}
          {activeTab === "diff" && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 hidden sm:inline">Diff Mode:</span>
              <div className="p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setDiffMode("split")}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                    diffMode === "split"
                      ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm font-bold"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                  }`}
                >
                  Split View
                </button>
                <button
                  type="button"
                  onClick={() => setDiffMode("unified")}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                    diffMode === "unified"
                      ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm font-bold"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                  }`}
                >
                  Unified Inline
                </button>
              </div>
            </div>
          )}
        </div>

        {/* ========================================================================= */}
        {/* Loading / Error States */}
        {/* ========================================================================= */}
        {loading && !dossier && (
          <div className="space-y-4">
            <Skeleton className="h-20 w-full rounded-2xl" />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Skeleton className="h-96 w-full rounded-2xl" />
              <Skeleton className="h-96 w-full rounded-2xl" />
            </div>
          </div>
        )}

        {/* Offline demonstration notification if backend not live */}
        {dossier && dossier.isLive === false && (
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 flex flex-wrap items-center justify-between gap-3 text-amber-900 dark:text-amber-200 text-xs">
            <div className="flex items-center gap-2">
              <Info className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>
                <strong>Demonstration Snapshot Active:</strong> Live backend server is offline or synchronizing. Displaying verified statutory review dossier for <strong>{dossier.run.run_id}</strong>.
              </span>
            </div>
            <button
              type="button"
              onClick={() => loadDossier(selectedRunId, baselineVersion, targetVersion)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white transition shrink-0"
            >
              <RefreshCw className="w-3 h-3" />
              Retry Live Sync
            </button>
          </div>
        )}

        {error && !dossier && (
          <div className="p-6 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-red-900 dark:text-red-200 flex flex-col sm:flex-row items-start gap-4">
            <AlertCircle className="w-6 h-6 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
            <div className="space-y-2 flex-1">
              <p className="font-bold text-base">Proposal Retrieval Error</p>
              <p className="text-sm opacity-90">{error}</p>
              <div className="pt-2 flex items-center gap-3">
                <Link
                  href="/audit"
                  className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 transition"
                >
                  Return to Governed Registry
                </Link>
                <button
                  type="button"
                  onClick={() => loadDossier(selectedProposalId || selectedRunId, baselineVersion, targetVersion)}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-red-600 text-white hover:bg-red-700 transition"
                >
                  Retry Request
                </button>
              </div>
            </div>
          </div>
        )}

        {!loading && !error && !dossier && (
          <EmptyState
            title="No Coordinator Run Selected"
            description="Pick an active research grant pipeline run from the selector above, or launch a new proposal."
            actionLabel="Open New Proposal Wizard"
            onAction={() => (window.location.href = "/wizard")}
          />
        )}

        {/* ========================================================================= */}
        {/* TAB 1: SIDE-BY-SIDE DIFF */}
        {/* ========================================================================= */}
        {dossier && activeTab === "diff" && (
          <div className="space-y-6">
            {/* Diff Comparison Selector Bar */}
            <div className="glass-panel p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                {/* Left Version Selector */}
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Baseline:</span>
                  <select
                    value={baselineVersion}
                    onChange={(e) => setBaselineVersion(Number(e.target.value))}
                    className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {dossier.versions.map((v) => (
                      <option key={v.version} value={v.version}>
                        {v.label} (v{v.version})
                      </option>
                    ))}
                  </select>
                </div>

                <ArrowRight className="w-4 h-4 text-slate-400" />

                {/* Right Version Selector */}
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Target:</span>
                  <select
                    value={targetVersion}
                    onChange={(e) => setTargetVersion(Number(e.target.value))}
                    className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {dossier.versions.map((v) => (
                      <option key={v.version} value={v.version}>
                        {v.label} (v{v.version})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Diff Statistics Pill */}
              <div className="flex items-center gap-3 text-xs font-medium">
                <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-mono font-semibold">
                  +{dossier.selected_diff.total_additions} words added
                </span>
                <span className="px-2.5 py-1 rounded-full bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20 font-mono font-semibold">
                  -{dossier.selected_diff.total_deletions} words removed
                </span>
                <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 font-mono">
                  {dossier.selected_diff.sections_modified} of {dossier.selected_diff.sections.length} sections altered
                </span>
              </div>
            </div>

            {/* Quick Section Jump Navigator */}
            <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
              {dossier.selected_diff.sections.map((sec) => (
                <button
                  key={sec.section_key}
                  type="button"
                  onClick={() => setActiveSectionKey(sec.section_key)}
                  className={`px-3 py-1.5 rounded-xl text-xs whitespace-nowrap transition flex items-center gap-1.5 ${
                    activeSectionKey === sec.section_key
                      ? "bg-indigo-600 text-white font-bold shadow-sm"
                      : "bg-slate-100 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                  }`}
                >
                  <span className="truncate max-w-[160px]">{sec.section_key}</span>
                  {sec.has_changed && (
                    <span className="w-2 h-2 rounded-full bg-amber-400 ring-2 ring-white dark:ring-slate-900" />
                  )}
                </button>
              ))}
            </div>

            {/* Diff View Workspace */}
            {diffMode === "split" ? (
              /* SPLIT SIDE-BY-SIDE VIEW */
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Left Pane: Baseline Version */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-3 rounded-xl bg-slate-100/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-slate-400" />
                      Baseline: {dossier.selected_diff.baseline_label}
                    </span>
                    <span className="text-[11px] font-mono text-slate-400">
                      {dossier.selected_diff.sections.find((s) => s.section_key === activeSectionKey)?.baseline_text
                        ? `${
                            dossier.selected_diff.sections
                              .find((s) => s.section_key === activeSectionKey)
                              ?.baseline_text.split(" ").length
                          } words`
                        : "0 words"}
                    </span>
                  </div>

                  {dossier.selected_diff.sections
                    .filter((sec) => (activeSectionKey ? sec.section_key === activeSectionKey : true))
                    .map((sec) => (
                      <div
                        key={`left-${sec.section_key}`}
                        className="glass-panel p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3 relative"
                      >
                        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                          <h3 className="text-sm font-bold text-slate-900 dark:text-white">{sec.section_key}</h3>
                          {sec.has_changed ? (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400">
                              Modified
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-500/10 text-slate-500">
                              Identical
                            </span>
                          )}
                        </div>

                        <div className="text-sm leading-relaxed text-slate-700 dark:text-slate-300 font-sans whitespace-pre-wrap min-h-[160px]">
                          {sec.has_changed ? (
                            sec.diff_tokens.map((tok, idx) => {
                              if (tok.type === "delete") {
                                return (
                                  <span
                                    key={idx}
                                    className="bg-red-500/20 text-red-700 dark:text-red-300 line-through px-1 py-0.5 rounded mx-0.5"
                                  >
                                    {tok.text}{" "}
                                  </span>
                                );
                              } else if (tok.type === "equal") {
                                return <span key={idx}>{tok.text} </span>;
                              }
                              return null;
                            })
                          ) : (
                            sec.baseline_text || <span className="italic text-slate-400">No content in baseline.</span>
                          )}
                        </div>
                      </div>
                    ))}
                </div>

                {/* Right Pane: Target Version */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-3 rounded-xl bg-slate-100/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800">
                    <span className="text-xs font-bold text-indigo-700 dark:text-indigo-400 flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" />
                      Target: {dossier.selected_diff.target_label}
                    </span>
                    <span className="text-[11px] font-mono text-slate-400">
                      {dossier.selected_diff.sections.find((s) => s.section_key === activeSectionKey)?.target_text
                        ? `${
                            dossier.selected_diff.sections
                              .find((s) => s.section_key === activeSectionKey)
                              ?.target_text.split(" ").length
                          } words`
                        : "0 words"}
                    </span>
                  </div>

                  {dossier.selected_diff.sections
                    .filter((sec) => (activeSectionKey ? sec.section_key === activeSectionKey : true))
                    .map((sec) => (
                      <div
                        key={`right-${sec.section_key}`}
                        className="glass-panel p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3 relative"
                      >
                        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                          <h3 className="text-sm font-bold text-slate-900 dark:text-white">{sec.section_key}</h3>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEditSectionKey(sec.section_key);
                                setEditTextContent(sec.target_text);
                                setIsEditModalOpen(true);
                              }}
                              className="px-2 py-0.5 rounded text-[10px] font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950 transition flex items-center gap-1"
                            >
                              <Edit3 className="w-3 h-3" /> Edit Section
                            </button>
                            {sec.has_changed && (
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                                +{sec.additions} words
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="text-sm leading-relaxed text-slate-700 dark:text-slate-300 font-sans whitespace-pre-wrap min-h-[160px]">
                          {sec.has_changed ? (
                            sec.diff_tokens.map((tok, idx) => {
                              if (tok.type === "insert") {
                                return (
                                  <span
                                    key={idx}
                                    className="bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 font-medium px-1 py-0.5 rounded mx-0.5"
                                  >
                                    {tok.text}{" "}
                                  </span>
                                );
                              } else if (tok.type === "equal") {
                                return <span key={idx}>{tok.text} </span>;
                              }
                              return null;
                            })
                          ) : (
                            sec.target_text || <span className="italic text-slate-400">No content in target.</span>
                          )}
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            ) : (
              /* UNIFIED INLINE DIFF VIEW */
              <div className="space-y-6">
                {dossier.selected_diff.sections
                  .filter((sec) => (activeSectionKey ? sec.section_key === activeSectionKey : true))
                  .map((sec) => (
                    <div
                      key={`unified-${sec.section_key}`}
                      className="glass-panel p-6 rounded-3xl border border-slate-200 dark:border-slate-800 space-y-4 shadow-sm"
                    >
                      <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-bold text-slate-900 dark:text-white">{sec.section_key}</h3>
                          {sec.has_changed && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400">
                              Unified Diff
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setEditSectionKey(sec.section_key);
                            setEditTextContent(sec.target_text);
                            setIsEditModalOpen(true);
                          }}
                          className="px-2.5 py-1 rounded-xl text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 transition flex items-center gap-1.5"
                        >
                          <Edit3 className="w-3.5 h-3.5" /> Edit Section
                        </button>
                      </div>

                      <div className="text-sm leading-relaxed text-slate-800 dark:text-slate-200 font-sans whitespace-pre-wrap p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                        {sec.has_changed ? (
                          sec.diff_tokens.map((tok, idx) => {
                            if (tok.type === "delete") {
                              return (
                                <span
                                  key={idx}
                                  className="bg-red-500/20 text-red-700 dark:text-red-300 line-through px-1 py-0.5 rounded mx-0.5"
                                >
                                  {tok.text}{" "}
                                </span>
                              );
                            } else if (tok.type === "insert") {
                              return (
                                <span
                                  key={idx}
                                  className="bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 font-medium px-1 py-0.5 rounded mx-0.5"
                                >
                                  {tok.text}{" "}
                                </span>
                              );
                            }
                            return <span key={idx}>{tok.text} </span>;
                          })
                        ) : (
                          sec.target_text
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 2: VALIDATION REPORT */}
        {/* ========================================================================= */}
        {dossier && activeTab === "validation" && (
          <div className="space-y-6">
            {/* Hard Validation Gate KPI & Budget Ceiling Card */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* Card 1: Stage 5 Gate Status */}
              <div className="glass-panel p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    Hard Gate Clearance
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider ${
                      dossier.validation_report.hard_gate.gate_status === "PASSED"
                        ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                        : "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                    }`}
                  >
                    {dossier.validation_report.hard_gate.gate_status}
                  </span>
                </div>
                <div className="text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <ShieldCheck className="w-6 h-6 text-emerald-500" />
                  Stage 5 Cleared
                </div>
                <p className="text-xs text-slate-500">
                  Self-healing retries:{" "}
                  <strong className="text-slate-800 dark:text-slate-200">
                    {dossier.validation_report.hard_gate.retry_count} / {dossier.validation_report.hard_gate.max_retries}
                  </strong>{" "}
                  used
                </p>
                {dossier.validation_report.hard_gate.self_healing_notes && (
                  <p className="text-xs p-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                    Note: {dossier.validation_report.hard_gate.self_healing_notes}
                  </p>
                )}
              </div>

              {/* Card 2: Scheme Outlay vs Ceiling */}
              <div className="glass-panel p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    Scheme Ceiling Limit
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                      dossier.validation_report.budget_ceiling_gauge.is_over_ceiling
                        ? "bg-red-500/10 text-red-600"
                        : "bg-emerald-500/10 text-emerald-600"
                    }`}
                  >
                    {dossier.validation_report.budget_ceiling_gauge.is_over_ceiling ? "Ceiling Violated" : "Within Cap"}
                  </span>
                </div>
                <div className="text-2xl font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Coins className="w-6 h-6 text-amber-500" />₹
                  {dossier.validation_report.budget_ceiling_gauge.grand_total_lakhs.toFixed(2)} L
                  <span className="text-xs font-normal text-slate-400">
                    / ₹{dossier.validation_report.budget_ceiling_gauge.max_ceiling_lakhs.toFixed(2)} L
                  </span>
                </div>
                {/* Progress Meter */}
                <div className="w-full bg-slate-200 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      dossier.validation_report.budget_ceiling_gauge.is_over_ceiling
                        ? "bg-red-500"
                        : "bg-gradient-to-r from-indigo-500 to-emerald-500"
                    }`}
                    style={{
                      width: `${Math.min(
                        100,
                        (dossier.validation_report.budget_ceiling_gauge.grand_total_lakhs /
                          dossier.validation_report.budget_ceiling_gauge.max_ceiling_lakhs) *
                          100
                      )}%`,
                    }}
                  />
                </div>
                <p className="text-xs text-slate-500">
                  {(
                    (dossier.validation_report.budget_ceiling_gauge.grand_total_lakhs /
                      dossier.validation_report.budget_ceiling_gauge.max_ceiling_lakhs) *
                    100
                  ).toFixed(1)}
                  % of maximum authorized scheme grant
                </p>
              </div>

              {/* Card 3: Literature & Citation Grounding */}
              <div className="glass-panel p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    Literature Grounding
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                    100% DOIs Verified
                  </span>
                </div>
                <div className="text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <CheckCheck className="w-6 h-6 text-indigo-500" />
                  {dossier.validation_report.doi_verifications.length} Real Citations
                </div>
                <p className="text-xs text-slate-500">
                  Zero-Fabrication Guardrail enforced against Crossref & OpenAlex APIs.
                </p>
              </div>
            </div>

            {/* Statutory Compliance Matrix */}
            <div className="glass-panel p-6 rounded-3xl border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
                <div className="space-y-0.5">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">Statutory Compliance Matrix</h3>
                  <p className="text-xs text-slate-500">
                    Scheme-specific regulatory checks evaluated strictly by automated compliance agents.
                  </p>
                </div>

                {/* Filter pills */}
                <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setValidationFilter("all")}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                      validationFilter === "all"
                        ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm font-bold"
                        : "text-slate-500"
                    }`}
                  >
                    All ({dossier.validation_report.compliance_matrix.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setValidationFilter("pass")}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                      validationFilter === "pass"
                        ? "bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-sm font-bold"
                        : "text-slate-500"
                    }`}
                  >
                    Passed
                  </button>
                  <button
                    type="button"
                    onClick={() => setValidationFilter("flags")}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                      validationFilter === "flags"
                        ? "bg-white dark:bg-slate-800 text-amber-600 dark:text-amber-400 shadow-sm font-bold"
                        : "text-slate-500"
                    }`}
                  >
                    Flags
                  </button>
                </div>
              </div>

              {/* Rules List */}
              <div className="space-y-3">
                {filteredChecks.map((rule) => (
                  <div
                    key={rule.rule_id}
                    className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-indigo-400/50 transition"
                  >
                    <div className="space-y-1 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-2.5 h-2.5 rounded-full ${
                            rule.status === "PASS"
                              ? "bg-emerald-500"
                              : rule.status === "FAIL"
                              ? "bg-red-500"
                              : "bg-amber-500"
                          }`}
                        />
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white">{rule.rule_title}</h4>
                        <span className="font-mono text-[10px] text-slate-400 px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800">
                          {rule.rule_id}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 font-medium">Clause: {rule.statutory_clause}</p>
                      <p className="text-xs text-slate-700 dark:text-slate-300 line-clamp-2">
                        Evidence: {rule.evidence}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedEvidenceCheck(rule);
                          setIsEvidenceDrawerOpen(true);
                        }}
                        className="px-3 py-1.5 rounded-xl text-xs font-medium bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 hover:border-indigo-500 transition flex items-center gap-1.5"
                      >
                        <Eye className="w-3.5 h-3.5 text-indigo-500" /> Inspect
                      </button>
                      <span
                        className={`px-2.5 py-1 rounded-xl text-xs font-bold uppercase tracking-wider ${
                          rule.status === "PASS"
                            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                            : rule.status === "FAIL"
                            ? "bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20"
                            : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20"
                        }`}
                      >
                        {rule.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Mandatory Statutory Documents */}
            <div className="glass-panel p-6 rounded-3xl border border-slate-200 dark:border-slate-800 space-y-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <FileText className="w-5 h-5 text-indigo-500" /> Mandatory Statutory Submission Artifacts
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {dossier.validation_report.mandatory_documents.map((doc, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5">
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">{doc.name}</p>
                      <p className="text-[11px] text-slate-400">{doc.pages} Pages • Digital Seal Verified</p>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center gap-1 shrink-0">
                      <Check className="w-3 h-3" /> ATTACHED
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 3: VERSION HISTORY & ROLLBACK */}
        {/* ========================================================================= */}
        {dossier && activeTab === "versions" && (
          <div className="space-y-6">
            <div className="glass-panel p-6 rounded-3xl border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
                <div className="space-y-0.5">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <History className="w-5 h-5 text-indigo-500" />
                    Version History & Governance Snapshots
                  </h3>
                  <p className="text-xs text-slate-500">
                    Each version represents an immutable checkpoint. Any prior version can be restored via one-click
                    governed rollback.
                  </p>
                </div>
              </div>

              {/* Version Timeline Cards */}
              <div className="space-y-4 relative before:absolute before:left-5 before:top-4 before:bottom-4 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800">
                {dossier.versions.map((v, idx) => (
                  <div key={v.version} className="relative pl-12">
                    {/* Circle Node */}
                    <div className="absolute left-3 top-3 w-4 h-4 rounded-full bg-indigo-600 ring-4 ring-white dark:ring-slate-950 flex items-center justify-center" />

                    <div className="p-5 rounded-2xl glass-panel border border-slate-200 dark:border-slate-800 space-y-3 hover:border-indigo-400 transition">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded text-xs font-mono font-bold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                              Version {v.version}
                            </span>
                            <h4 className="text-sm font-bold text-slate-900 dark:text-white">{v.label}</h4>
                          </div>
                          <p className="text-xs text-slate-500">
                            Authored by:{" "}
                            <strong className="text-slate-700 dark:text-slate-300">{v.author}</strong> ({v.role}) •{" "}
                            {v.timestamp ? new Date(v.timestamp).toLocaleString() : "Just now"}
                          </p>
                        </div>

                        {/* Action buttons */}
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleCopyHash(v.manifest_hash)}
                            className="px-2.5 py-1.5 rounded-xl text-xs font-mono bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-indigo-400 transition flex items-center gap-1.5"
                            title="Copy Manifest Hash"
                          >
                            {copiedHash === v.manifest_hash ? (
                              <Check className="w-3.5 h-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span className="truncate max-w-[80px]">{v.manifest_hash.slice(0, 8)}...</span>
                          </button>

                          {/* Rollback button on prior versions */}
                          {v.version < dossier.versions[dossier.versions.length - 1].version && (
                            <button
                              type="button"
                              onClick={() => {
                                setRollbackTargetVersion(v.version);
                                setIsRollbackModalOpen(true);
                              }}
                              className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 transition flex items-center gap-1"
                            >
                              <RotateCcw className="w-3.5 h-3.5" /> Rollback to v{v.version}
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 border-t border-slate-100 dark:border-slate-800 pt-2">
                        <span>Word count: {v.word_count} words</span>
                        <span>•</span>
                        <span>Stage: {v.stage}</span>
                        <span>•</span>
                        <span>Watermark: {v.is_draft_watermarked ? "[DRAFT]" : "OFFICIAL SEAL"}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Publication Registry Archive if published */}
            {dossier.publication && (
              <div className="glass-panel p-6 rounded-3xl border border-purple-500/30 bg-purple-500/5 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-6 h-6 text-purple-600 dark:text-purple-400" />
                    <div>
                      <h4 className="text-base font-bold text-slate-900 dark:text-white">
                        Institutional Publication Dossier
                      </h4>
                      <p className="text-xs text-slate-500 font-mono">
                        Registry ID: {dossier.publication.proposal_id}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                      dossier.publication.status === "PUBLISHED"
                        ? "bg-purple-500/20 text-purple-700 dark:text-purple-300"
                        : "bg-amber-500/20 text-amber-700 dark:text-amber-300"
                    }`}
                  >
                    {dossier.publication.status}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                  <div>
                    <span className="text-slate-400">Approved By:</span>
                    <p className="font-semibold text-slate-900 dark:text-white">{dossier.publication.approved_by}</p>
                  </div>
                  <div>
                    <span className="text-slate-400">Published At:</span>
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {dossier.publication.published_at
                        ? new Date(dossier.publication.published_at).toLocaleString()
                        : "Recent"}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-400">Total Sanctioned:</span>
                    <p className="font-semibold text-emerald-600 dark:text-emerald-400 font-bold">
                      ₹{dossier.publication.amount_inr_lakhs.toFixed(2)} Lakhs
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-400">Active Version:</span>
                    <p className="font-semibold text-slate-900 dark:text-white">v{dossier.publication.version}</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================================================= */}
        {/* STICKY HUMAN REVIEW DECISION ACTION BAR */}
        {/* ========================================================================= */}
        {dossier && (
          <div className="sticky bottom-6 z-40 w-full rounded-2xl glass-panel p-4 sm:p-5 border border-indigo-500/30 dark:border-indigo-500/20 shadow-2xl backdrop-blur-xl flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  KLE Tech Review Gate Sign-Off
                </h4>
                <span className="text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 font-mono">
                  Role: {displayRole || (role === "Dean" ? "Dean R&D" : role)}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Authorized decision: Approve for publication, return for edit, or override policy flags.
              </p>
            </div>

            {/* Decision Action Buttons */}
            {/* Role gate: only Dean / HoD / Research Office may approve, override or rollback */}
            {canonicalRole === "FACULTY" ? (
              <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-amber-700 dark:text-amber-300 text-xs">
                <Lock className="w-4 h-4 shrink-0" />
                <span>Approval actions require <strong>HoD, Research Office, or Dean R&D</strong> authorization. Switch role in the top-right header to proceed.</span>
              </div>
            ) : (
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              {/* Reject Button */}
              <button
                type="button"
                onClick={() => setIsRejectModalOpen(true)}
                disabled={!permissions?.can_reject}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition flex items-center gap-1.5 ${
                  !permissions?.can_reject
                    ? "opacity-50 cursor-not-allowed bg-slate-100 dark:bg-slate-800 text-slate-400 border-slate-300 dark:border-slate-700"
                    : "text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 border-red-200 dark:border-red-900/50"
                }`}
                title={!permissions?.can_reject ? "Rejection requires HoD, Research Office, or Dean R&D authorization." : "Reject and archive proposal"}
              >
                <XCircle className="w-4 h-4" /> Reject
              </button>

              {/* Edit Proposal Button */}
              <button
                type="button"
                onClick={() => {
                  const firstKey = Object.keys(dossier.current_proposal.sections)[0] || "";
                  setEditSectionKey(firstKey);
                  setEditTextContent(dossier.current_proposal.sections[firstKey] || "");
                  setIsEditModalOpen(true);
                }}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 border border-indigo-200 dark:border-indigo-800 transition flex items-center gap-1.5"
                title="Request changes or edit proposal draft (Hotkey: E)"
              >
                <Edit3 className="w-4 h-4" /> Edit Proposal [E]
              </button>

              {/* Override Button (Dean R&D Only) */}
              <button
                type="button"
                onClick={() => setIsOverrideModalOpen(true)}
                disabled={!permissions?.can_override}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition flex items-center gap-1.5 ${
                  !permissions?.can_override
                    ? "opacity-50 cursor-not-allowed bg-slate-100 dark:bg-slate-800 text-slate-400 border-slate-300 dark:border-slate-700"
                    : "text-amber-700 dark:text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 border-amber-500/30"
                }`}
                title={!permissions?.can_override ? "Statutory policy override requires Dean R&D or Research Office authority." : "Override compliance warnings with mandatory comment (Hotkey: O)"}
              >
                <AlertTriangle className="w-4 h-4" /> Override Gate [O]
              </button>

              {/* Approve Button */}
              <button
                type="button"
                onClick={() => setIsApproveModalOpen(true)}
                disabled={!permissions?.can_approve}
                className={`px-5 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition ${
                  !permissions?.can_approve
                    ? "opacity-50 cursor-not-allowed bg-slate-300 dark:bg-slate-800 text-slate-500"
                    : "text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 shadow-md shadow-emerald-600/20"
                }`}
                title={!permissions?.can_approve ? "Approval actions require HoD, Research Office, or Dean R&D authorization." : "Institutional sign-off and publication (Hotkey: A)"}
              >
                <Check className="w-4 h-4" /> Approve Proposal [A]
              </button>
              </div>
            )}
          </div>
        )}

        {/* ========================================================================= */}
        {/* MODAL 1: APPROVE PROPOSAL */}
        {/* ========================================================================= */}
        <AnimatePresence>
          {isApproveModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="w-full max-w-lg glass-panel p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl space-y-5"
                role="dialog"
                aria-modal="true"
                aria-labelledby="approve-modal-title"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 id="approve-modal-title" className="text-lg font-bold text-slate-900 dark:text-white">
                      Confirm Institutional Review Approval
                    </h3>
                    <p className="text-xs text-slate-500">Sign off proposal under KLE Tech research authority</p>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-xs space-y-2">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Proposal:</span>
                    <strong className="text-slate-800 dark:text-slate-200 truncate max-w-[240px]">
                      {dossier?.current_proposal.title}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Principal Investigator:</span>
                    <strong className="text-slate-800 dark:text-slate-200">{dossier?.run.faculty_name}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Scheme & Agency:</span>
                    <strong className="text-slate-800 dark:text-slate-200">{dossier?.run.target_scheme}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Proposed Outlay:</span>
                    <strong className="text-emerald-600 dark:text-emerald-400 font-bold">
                      ₹{dossier?.current_proposal.grand_total_lakhs.toFixed(2)} Lakhs
                    </strong>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="approval-notes" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Reviewer Endorsement Remarks (Optional):
                  </label>
                  <textarea
                    id="approval-notes"
                    rows={3}
                    placeholder="E.g., Technically sound, aligned with national cybersecurity priorities. Recommended for ANRF submission."
                    value={approvalNotes}
                    onChange={(e) => setApprovalNotes(e.target.value)}
                    className="w-full p-3 text-xs rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="publish-immediately"
                    checked={publishImmediately}
                    onChange={(e) => setPublishImmediately(e.target.checked)}
                    className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                  />
                  <label htmlFor="publish-immediately" className="text-xs text-slate-700 dark:text-slate-300">
                    Publish to Institutional Governance Registry immediately
                  </label>
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsApproveModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleApprove}
                    disabled={isSubmittingAction}
                    className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-md shadow-emerald-600/20 transition flex items-center gap-1.5"
                  >
                    {isSubmittingAction ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Recording Approval...
                      </>
                    ) : (
                      <>
                        <Check className="w-3.5 h-3.5" /> Confirm Approval
                      </>
                    )}
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>


        {/* ========================================================================= */}
        <AnimatePresence>
          {isOverrideModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="w-full max-w-lg glass-panel p-6 rounded-3xl border border-amber-500/40 shadow-2xl space-y-5"
                role="dialog"
                aria-modal="true"
                aria-labelledby="override-modal-title"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                    <AlertTriangle className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 id="override-modal-title" className="text-lg font-bold text-slate-900 dark:text-white">
                      Dean R&D Statutory Policy Override
                    </h3>
                    <p className="text-xs text-amber-600 dark:text-amber-400 font-semibold">
                      Institutional statutory exception authority
                    </p>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                  <p className="font-semibold flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4 text-amber-600" /> Mandatory Audit Requirement:
                  </p>
                  As mandated by KLE Tech University Research Statutes, exercising an administrative override bypasses
                  advisory flags. Your rationale will be permanently recorded in the immutable SHA-256 tamper-evident
                  audit ledger.
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label htmlFor="override-reason" className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Mandatory Justification / Rationale (min 10 characters):
                    </label>
                    <span
                      className={`text-[11px] font-mono ${
                        overrideReason.trim().length >= 10 ? "text-emerald-500" : "text-amber-500"
                      }`}
                    >
                      {overrideReason.trim().length} / 10 chars
                    </span>
                  </div>
                  <textarea
                    id="override-reason"
                    rows={4}
                    placeholder="E.g., Approved budget allocation exemption for industrial prototyping equipment under University Collaborative Research Statute 12.3."
                    value={overrideReason}
                    onChange={(e) => setOverrideReason(e.target.value)}
                    className="w-full p-3 text-xs rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                  {overrideReason.trim().length > 0 && overrideReason.trim().length < 10 && (
                    <p className="text-[11px] text-red-500">Please provide at least 10 characters of justification.</p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="publish-override-immediately"
                    checked={publishImmediately}
                    onChange={(e) => setPublishImmediately(e.target.checked)}
                    className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500"
                  />
                  <label htmlFor="publish-override-immediately" className="text-xs text-slate-700 dark:text-slate-300">
                    Publish to Institutional Governance Registry immediately
                  </label>
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsOverrideModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleOverride}
                    disabled={isSubmittingAction || overrideReason.trim().length < 10}
                    className={`px-5 py-2 rounded-xl text-xs font-bold text-white transition flex items-center gap-1.5 ${
                      overrideReason.trim().length >= 10
                        ? "bg-amber-600 hover:bg-amber-700 shadow-md shadow-amber-600/20"
                        : "bg-slate-400 cursor-not-allowed opacity-60"
                    }`}
                  >
                    {isSubmittingAction ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Recording Override...
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="w-3.5 h-3.5" /> Execute Statutory Override
                      </>
                    )}
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>


        {/* ========================================================================= */}
        <AnimatePresence>
          {isEditModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="w-full max-w-2xl glass-panel p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4"
                role="dialog"
                aria-modal="true"
                aria-labelledby="edit-modal-title"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Edit3 className="w-5 h-5 text-indigo-500" />
                    <h3 id="edit-modal-title" className="text-base font-bold text-slate-900 dark:text-white">
                      Edit Proposal Section
                    </h3>
                  </div>
                  <span className="text-[11px] px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                    Re-triggers Review Gate
                  </span>
                </div>

                <p className="text-xs text-slate-500 leading-relaxed">
                  Modifying section narrative updates proposal draft, revokes any prior sign-offs, increments proposal
                  version, and re-evaluates compliance checking.
                </p>

                <div className="space-y-1.5">
                  <label htmlFor="edit-section-select" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Target Section:
                  </label>
                  <select
                    id="edit-section-select"
                    value={editSectionKey}
                    onChange={(e) => {
                      const newKey = e.target.value;
                      setEditSectionKey(newKey);
                      setEditTextContent(dossier?.current_proposal.sections[newKey] || "");
                    }}
                    className="w-full p-2.5 text-xs rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {dossier &&
                      Object.keys(dossier.current_proposal.sections).map((k) => (
                        <option key={k} value={k}>
                          {k}
                        </option>
                      ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="edit-section-content" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Section Content:
                  </label>
                  <textarea
                    id="edit-section-content"
                    rows={8}
                    value={editTextContent}
                    onChange={(e) => setEditTextContent(e.target.value)}
                    className="w-full p-3 text-xs font-mono rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsEditModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleEditProposal}
                    disabled={isSubmittingAction || !editTextContent.trim()}
                    className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-md shadow-indigo-600/20 transition flex items-center gap-1.5"
                  >
                    {isSubmittingAction ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Saving Changes...
                      </>
                    ) : (
                      <>
                        <Check className="w-3.5 h-3.5" /> Save Edits & Re-trigger Review
                      </>
                    )}
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>


        {/* ========================================================================= */}
        <AnimatePresence>
          {isRollbackModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="w-full max-w-md glass-panel p-6 rounded-3xl border border-amber-500/30 shadow-2xl space-y-4"
                role="dialog"
                aria-modal="true"
                aria-labelledby="rollback-modal-title"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                    <RotateCcw className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 id="rollback-modal-title" className="text-base font-bold text-slate-900 dark:text-white">
                      One-Click Governed Rollback
                    </h3>
                    <p className="text-xs text-slate-500">Restore prior immutable proposal checkpoint</p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="rollback-target-select" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Rollback to Version:
                  </label>
                  <select
                    id="rollback-target-select"
                    value={rollbackTargetVersion}
                    onChange={(e) => setRollbackTargetVersion(Number(e.target.value))}
                    className="w-full p-2.5 text-xs rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  >
                    {dossier?.versions
                      .filter((v) => v.version < (dossier.versions[dossier.versions.length - 1]?.version || 2))
                      .map((v) => (
                        <option key={v.version} value={v.version}>
                          v{v.version}: {v.label}
                        </option>
                      ))}
                    {dossier && dossier.versions.length <= 1 && (
                      <option value={1}>v1: Baseline AI Synthesized Draft</option>
                    )}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="rollback-reason" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Mandatory Rollback Reason:
                  </label>
                  <textarea
                    id="rollback-reason"
                    rows={3}
                    placeholder="E.g., Reviewer requested restoring original equipment allocations from v1."
                    value={rollbackReason}
                    onChange={(e) => setRollbackReason(e.target.value)}
                    className="w-full p-3 text-xs rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsRollbackModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleRollback}
                    disabled={isSubmittingAction || rollbackReason.trim().length < 5}
                    className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 shadow-md shadow-amber-600/20 transition flex items-center gap-1.5"
                  >
                    {isSubmittingAction ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Rolling Back...
                      </>
                    ) : (
                      <>
                        <RotateCcw className="w-3.5 h-3.5" /> Execute Rollback
                      </>
                    )}
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* ========================================================================= */}
        {/* MODAL 5: REJECT PROPOSAL */}
        {/* ========================================================================= */}
        <AnimatePresence>
          {isRejectModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="w-full max-w-md glass-panel p-6 rounded-3xl border border-red-500/30 shadow-2xl space-y-4"
                role="dialog"
                aria-modal="true"
                aria-labelledby="reject-modal-title"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-red-500/10 text-red-600 dark:text-red-400 flex items-center justify-center">
                    <XCircle className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 id="reject-modal-title" className="text-base font-bold text-slate-900 dark:text-white">
                      Reject Proposal
                    </h3>
                    <p className="text-xs text-slate-500">Archive proposal and record rationale in audit ledger</p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="reject-reason" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Mandatory Rejection Rationale (min 5 characters):
                  </label>
                  <textarea
                    id="reject-reason"
                    rows={3}
                    placeholder="E.g., Scope falls outside institutional research themes or lacks necessary laboratory clearances."
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    className="w-full p-3 text-xs rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-red-500"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsRejectModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleReject}
                    disabled={isSubmittingAction || rejectReason.trim().length < 5}
                    className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-red-600 hover:bg-red-700 shadow-md shadow-red-600/20 transition flex items-center gap-1.5"
                  >
                    {isSubmittingAction ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Archiving...
                      </>
                    ) : (
                      <>
                        <XCircle className="w-3.5 h-3.5" /> Confirm Rejection
                      </>
                    )}
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* ========================================================================= */}
        {/* SLIDE-OVER DRAWER: EVIDENCE INSPECTOR */}
        {/* ========================================================================= */}
        <AnimatePresence>
          {isEvidenceDrawerOpen && selectedEvidenceCheck && (
            <div className="fixed inset-0 z-50 overflow-hidden bg-slate-900/50 backdrop-blur-sm flex justify-end">
              <motion.div
                initial={{ x: "100%" }}
                animate={{ x: 0 }}
                exit={{ x: "100%" }}
                transition={{ type: "spring", damping: 25, stiffness: 200 }}
                className="w-full max-w-lg h-full glass-panel border-l border-slate-200 dark:border-slate-800 shadow-2xl p-6 overflow-y-auto space-y-5"
              >
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-indigo-500" />
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">Statutory Evidence Inspector</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsEvidenceDrawerOpen(false)}
                    className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600"
                  >
                    ✕
                  </button>
                </div>

                <div className="space-y-4 text-xs">
                  <div>
                    <span className="text-slate-400 font-mono">RULE ID:</span>
                    <p className="font-bold text-sm text-slate-900 dark:text-white">
                      {selectedEvidenceCheck.rule_id}
                    </p>
                  </div>

                  <div>
                    <span className="text-slate-400">Rule Title:</span>
                    <p className="font-semibold text-slate-800 dark:text-slate-200">
                      {selectedEvidenceCheck.rule_title}
                    </p>
                  </div>

                  <div>
                    <span className="text-slate-400">Statutory Clause:</span>
                    <p className="font-semibold text-indigo-600 dark:text-indigo-400">
                      {selectedEvidenceCheck.statutory_clause}
                    </p>
                  </div>

                  <div className="space-y-1">
                    <span className="text-slate-400">Extracted Regulatory Evidence:</span>
                    <div className="p-4 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                      {selectedEvidenceCheck.evidence}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800">
                    <span className="text-slate-400">Compliance Status:</span>
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                        selectedEvidenceCheck.status === "PASS"
                          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                          : "bg-red-500/10 text-red-600 dark:text-red-400"
                      }`}
                    >
                      {selectedEvidenceCheck.status}
                    </span>
                  </div>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* ========================================================================= */}
        {/* SHORTCUTS CHEAT SHEET MODAL */}
        {/* ========================================================================= */}
        <AnimatePresence>
          {isShortcutsModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="w-full max-w-sm glass-panel p-5 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4"
              >
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    ⌨ Keyboard Shortcuts
                  </h3>
                  <button
                    type="button"
                    onClick={() => setIsShortcutsModalOpen(false)}
                    className="text-xs text-slate-400 hover:text-slate-600"
                  >
                    ✕
                  </button>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-900">
                    <span className="text-slate-500">Approve Proposal:</span>
                    <kbd className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-mono font-bold">A</kbd>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-900">
                    <span className="text-slate-500">Statutory Override:</span>
                    <kbd className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-mono font-bold">O</kbd>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-900">
                    <span className="text-slate-500">Edit Section:</span>
                    <kbd className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-mono font-bold">E</kbd>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-900">
                    <span className="text-slate-500">Rollback Version:</span>
                    <kbd className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-mono font-bold">R</kbd>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-900">
                    <span className="text-slate-500">Toggle Split/Unified Diff:</span>
                    <kbd className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-mono font-bold">D</kbd>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-900">
                    <span className="text-slate-500">Switch Tabs:</span>
                    <kbd className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-mono font-bold">1, 2, 3</kbd>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-slate-500">Close Modals / Drawers:</span>
                    <kbd className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-mono font-bold">Esc</kbd>
                  </div>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
    </div>
  );
}

export default function ReviewGatePage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-8 space-y-6 animate-pulse">
          <div className="h-10 w-64 rounded-xl bg-slate-200 dark:bg-slate-800" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="h-96 rounded-2xl bg-slate-200 dark:bg-slate-800" />
            <div className="h-96 rounded-2xl bg-slate-200 dark:bg-slate-800" />
          </div>
        </div>
      }
    >
      <ReviewGateContent />
    </React.Suspense>
  );
}
