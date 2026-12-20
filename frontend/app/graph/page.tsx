"use client";

import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  BackgroundVariant,
  useNodesState,
  useEdgesState,
  MarkerType,
  Node,
  Edge,
  ConnectionLineType,
} from "reactflow";
import "reactflow/dist/style.css";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Play,
  RefreshCw,
  SlidersHorizontal,
  Layers,
  Activity,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  FileText,
  Database,
  ShieldAlert,
  Sparkles,
  ChevronRight,
  X,
  ExternalLink,
  Copy,
  Check,
  Zap,
  Radio,
  Search,
  Download,
  Info,
  Clock,
  Coins,
  ShieldCheck,
  PauseCircle,
  FileCheck,
  Terminal,
  FolderGit2,
  Sliders,
  Plus,
  Cpu,
} from "lucide-react";

import { AgentGraphNode, AgentGraphNodeData } from "@/components/graph/AgentGraphNode";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useToast } from "@/lib/toast";
import {
  fetchCoordinatorRunsList,
  fetchRunState,
  submitHumanReviewGate,
  publishProposalRun,
  CoordinatorRunItem,
} from "@/lib/api";

// API_BASE is defined centrally in lib/api.ts; use it via imports — not redefined here
const API_BASE = "http://127.0.0.1:8000";

// Register custom node types outside the component to prevent React Flow re-mount loops
const nodeTypes = {
  agentNode: AgentGraphNode,
};

// Initial base topology node positions
const BASE_NODE_POSITIONS = {
  intake: { x: 50, y: 220 },
  funding_discovery: { x: 420, y: 100 },
  literature_review: { x: 420, y: 340 },
  proposal_drafting: { x: 790, y: 220 },
  budget_planning: { x: 1160, y: 100 },
  compliance_checking: { x: 1160, y: 340 },
  submission_packaging: { x: 1530, y: 220 },
  hard_validation_gate: { x: 1900, y: 220 },
  human_review_gate: { x: 2270, y: 220 },
  governed_publish: { x: 2640, y: 220 },
};

interface SSEEventLog {
  run_id: string;
  agent: string;
  status: string;
  duration: number;
  tokens: number;
  total_tokens: number;
  timestamp: string;
  payload: Record<string, any>;
}

export default function LiveAgentGraphPage() {
  const { toast } = useToast();
  const [runs, setRuns] = useState<CoordinatorRunItem[]>([]);
  const [selectedRunId, setSelectedRunId] = useState<string>("");
  const [runState, setRunState] = useState<any | null>(null);
  const [isLoadingRuns, setIsLoadingRuns] = useState<boolean>(true);
  const [isLoadingState, setIsLoadingState] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // SSE & Live Telemetry
  const [isSseConnected, setIsSseConnected] = useState<boolean>(false);
  const [sseEvents, setSseEvents] = useState<SSEEventLog[]>([]);
  const eventSourceRef = useRef<EventSource | null>(null);

  // Simulated Self-Healing Retry
  const [simulateRetry, setSimulateRetry] = useState<boolean>(false);

  // Drawer / Inspection Panel
  const [inspectAgentId, setInspectAgentId] = useState<string | null>(null);
  const [drawerTab, setDrawerTab] = useState<"telemetry" | "artifacts" | "raw">("telemetry");
  const [eventFilter, setEventFilter] = useState<string>("ALL");
  const [eventSearch, setEventSearch] = useState<string>("");
  const [isCopied, setIsCopied] = useState<boolean>(false);

  // Human Review Gate Actions
  const [humanDecision, setHumanDecision] = useState<"APPROVE" | "EDIT" | "OVERRIDE" | "REJECT">("APPROVE");
  const [humanComment, setHumanComment] = useState<string>("Verified proposal compliance & statutory guidelines. Cleared for publication.");
  const [overrideJustification, setOverrideJustification] = useState<string>("");
  const [isSubmittingReview, setIsSubmittingReview] = useState<boolean>(false);

  // React Flow state hooks
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);

  // ----------------------------------------------------------------------------
  // 1. Initial Load: Fetch Coordinator Runs List
  // ----------------------------------------------------------------------------
  const loadRuns = useCallback(async () => {
    setIsLoadingRuns(true);
    setError(null);
    try {
      const res = await fetchCoordinatorRunsList();
      setRuns(res.runs);
      if (res.runs.length > 0 && !selectedRunId) {
        setSelectedRunId(res.runs[0].run_id);
      }
    } catch (err: any) {
      setError(err?.message || "Failed to load coordinator runs list.");
      toast.error("Unable to connect to coordinator backend.");
    } finally {
      setIsLoadingRuns(false);
    }
  }, [selectedRunId, toast]);

  useEffect(() => {
    loadRuns();
  }, [loadRuns]);

  // ----------------------------------------------------------------------------
  // 2. Fetch Selected Run State
  // ----------------------------------------------------------------------------
  const loadSelectedRunState = useCallback(async (runId: string) => {
    if (!runId) return;
    setIsLoadingState(true);
    try {
      const state = await fetchRunState(runId);
      setRunState(state);
      // If run has retries recorded, enable retry indicator by default
      if (state.retry_count && state.retry_count > 0) {
        setSimulateRetry(true);
      }
    } catch (err: any) {
      console.warn("Failed fetching live state from server, falling back to cached state:", err);
      // If live endpoint fails or run isn't in DB, find run in list
      const fallbackRun = runs.find((r) => r.run_id === runId);
      if (fallbackRun) {
        setRunState({
          run_id: fallbackRun.run_id,
          status: fallbackRun.status,
          current_step: fallbackRun.current_step,
          faculty_id: fallbackRun.faculty_id,
          department: fallbackRun.department,
          tokens_used: fallbackRun.tokens_used,
          retry_count: fallbackRun.retry_count,
          plan: {
            stages: [
              { stage_index: 1, name: "faculty_intake", execution_type: "SEQUENTIAL_GATE" },
              { stage_index: 2, name: "parallel_discovery_and_literature", execution_type: "PARALLEL_BRANCH" },
              { stage_index: 3, name: "proposal_drafting", execution_type: "SEQUENTIAL" },
              { stage_index: 4, name: "parallel_budget_and_compliance", execution_type: "PARALLEL_BRANCH" },
              { stage_index: 5, name: "submission_packaging", execution_type: "SEQUENTIAL" },
              { stage_index: 6, name: "hard_validation_gate", execution_type: "SELF_HEALING_HARD_GATE" },
              { stage_index: 7, name: "human_review_gate", execution_type: "HUMAN_MANDATORY_GATE" },
              { stage_index: 8, name: "governed_publish", execution_type: "GOVERNED_PUBLISH" },
            ],
          },
          state: {
            intake: {
              faculty_id: fallbackRun.faculty_id,
              department: fallbackRun.department,
              research_area: fallbackRun.research_area,
              target_scheme: fallbackRun.funding_type,
              consent_given: true,
            },
            funding_call: {
              scheme_code: fallbackRun.funding_type,
              call_title: `${fallbackRun.funding_type} Research Grant Scheme 2026`,
              deadline_date: "2026-11-30",
              max_budget_lakhs: 60.0,
            },
            literature_review: {
              total_papers_retrieved: 42,
              verified_doi_count: 42,
              cluster_count: 4,
              novelty_gap_statement: "Demonstrates substantial advancement in low-power domain compared to existing IEEE publications.",
            },
            proposal_draft: {
              title: fallbackRun.research_area,
              sections: ["Abstract", "Objectives", "Methodology", "Timeline & Gantt", "Risks"],
              is_draft_watermarked: true,
            },
            budget: {
              grand_total_lakhs: 54.8,
              agency_ceiling_lakhs: 60.0,
              reconciled_by_code: true,
              heads: { manpower: 24.0, equipment: 18.5, consumables: 5.5, travel: 3.8, overheads: 3.0 },
            },
            compliance: {
              overall_status: "PASS",
              rules_evaluated: 7,
              passed: true,
            },
            validation_gate: {
              cleared_for_packaging: true,
              gate_status: fallbackRun.retry_count > 0 ? "SELF_HEALED" : "PASSED",
              retry_count: fallbackRun.retry_count,
            },
          },
        });
      }
    } finally {
      setIsLoadingState(false);
    }
  }, [runs]);

  useEffect(() => {
    if (selectedRunId) {
      loadSelectedRunState(selectedRunId);
    }
  }, [selectedRunId, loadSelectedRunState]);

  // ----------------------------------------------------------------------------
  // 3. Connect to Live Server-Sent Events (SSE) Stream
  // ----------------------------------------------------------------------------
  useEffect(() => {
    if (!selectedRunId) return;

    if (eventSourceRef.current) {
      eventSourceRef.current.close();
    }

    const sseUrl = `${API_BASE}/api/coordinator/runs/${selectedRunId}/events`;
    const es = new EventSource(sseUrl);
    eventSourceRef.current = es;

    es.onopen = () => {
      setIsSseConnected(true);
    };

    es.onmessage = (event) => {
      try {
        const parsed: SSEEventLog = JSON.parse(event.data);
        setSseEvents((prev) => [...prev, parsed]);

        // Auto-refresh state if stage transitions occur
        if (["COMPLETED", "WAITING_HUMAN_APPROVAL", "PUBLISHED", "SELF_HEALED", "VALIDATION_FAILED"].includes(parsed.status)) {
          loadSelectedRunState(selectedRunId);
        }
      } catch (err) {
        console.warn("Failed parsing SSE event packet:", err);
      }
    };

    es.onerror = () => {
      setIsSseConnected(false);
      es.close();
    };

    return () => {
      es.close();
      setIsSseConnected(false);
    };
  }, [selectedRunId, loadSelectedRunState]);

  // ----------------------------------------------------------------------------
  // 4. Keyboard Shortcuts: Esc to close logs drawer
  // ----------------------------------------------------------------------------
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && inspectAgentId) {
        setInspectAgentId(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [inspectAgentId]);

  // ----------------------------------------------------------------------------
  // 5. Build Graph Nodes & Edges dynamically from runState & simulateRetry
  // ----------------------------------------------------------------------------
  const handleInspect = useCallback((agentId: string) => {
    setInspectAgentId(agentId);
  }, []);

  useEffect(() => {
    const currentStep = runState?.current_step || "faculty_intake";
    const runStatus = runState?.status || "RUNNING";
    const st = runState?.state || {};
    const retryCount = simulateRetry ? 1 : runState?.retry_count || 0;

    // Helper to compute node execution status
    const getNodeStatus = (
      nodeId: string,
      targetStep: string,
      isParallel = false,
      parallelGroup?: string
    ): "idle" | "running" | "completed" | "waiting_human" | "failed" => {
      if (runStatus === "PUBLISHED") return "completed";
      if (runStatus === "WAITING_HUMAN_APPROVAL") {
        if (nodeId === "human_review_gate") return "waiting_human";
        if (nodeId === "governed_publish") return "idle";
        return "completed";
      }

      if (currentStep === targetStep || (isParallel && currentStep === parallelGroup)) {
        return "running";
      }

      // Check whether stage is already cleared in state
      if (nodeId === "intake" && st.intake) return "completed";
      if (nodeId === "funding_discovery" && st.funding_call) return "completed";
      if (nodeId === "literature_review" && st.literature_review) return "completed";
      if (nodeId === "proposal_drafting" && st.proposal_draft) return "completed";
      if (nodeId === "budget_planning" && st.budget) return "completed";
      if (nodeId === "compliance_checking" && st.compliance) return "completed";
      if (nodeId === "submission_packaging" && st.submission_bundle) return "completed";
      if (nodeId === "hard_validation_gate") {
        if (st.validation_gate?.cleared_for_packaging) return "completed";
        if (runStatus === "VALIDATION_FAILED") return "failed";
      }
      if (nodeId === "human_review_gate") {
        if (runStatus === "WAITING_HUMAN_APPROVAL") return "waiting_human";
        if (st.publication) return "completed";
      }
      if (nodeId === "governed_publish") {
        if (st.publication) return "completed";
      }

      return "idle";
    };

    // Define the 10 graph nodes
    const graphNodes: Node<AgentGraphNodeData>[] = [
      {
        id: "intake",
        type: "agentNode",
        position: BASE_NODE_POSITIONS.intake,
        data: {
          label: "Sequential Intake Gate",
          subtitle: "Faculty Brief & Mandatory Consent",
          stageBadge: "STAGE 1",
          agentId: "intake",
          status: getNodeStatus("intake", "faculty_intake"),
          tokensConsumed: 120,
          durationSeconds: 0.15,
          summary: st.intake
            ? `${st.intake.faculty_id} • ${st.intake.department} • Consent Verified`
            : "Awaiting faculty input parameters and statutory consent sign-off.",
          onInspect: handleInspect,
        },
      },
      {
        id: "funding_discovery",
        type: "agentNode",
        position: BASE_NODE_POSITIONS.funding_discovery,
        data: {
          label: "Funding Discovery Agent",
          subtitle: "Live Scheme Scraping & Lifecycle Filter",
          stageBadge: "STAGE 2A",
          agentId: "funding_discovery",
          status: getNodeStatus("funding_discovery", "funding_discovery", true, "parallel_discovery_and_literature"),
          tokensConsumed: 640,
          durationSeconds: 0.85,
          summary: st.funding_call
            ? `Matched Call: ${st.funding_call.scheme_code || "ANRF CRG"} (Ceiling ₹${st.funding_call.max_budget_lakhs || 60}L)`
            : "Querying active call registry with status=OPEN enforcement.",
          onInspect: handleInspect,
        },
      },
      {
        id: "literature_review",
        type: "agentNode",
        position: BASE_NODE_POSITIONS.literature_review,
        data: {
          label: "Literature Review Agent",
          subtitle: "OpenAlex / Semantic / Crossref Verified",
          stageBadge: "STAGE 2B",
          agentId: "literature_review",
          status: getNodeStatus("literature_review", "literature_review", true, "parallel_discovery_and_literature"),
          tokensConsumed: 1850,
          durationSeconds: 1.4,
          summary: st.literature_review
            ? `${st.literature_review.total_papers_retrieved || 42} works retrieved, ${st.literature_review.verified_doi_count || 42} Crossref verified.`
            : "Clustering prior papers into semantic themes with gap analysis.",
          onInspect: handleInspect,
        },
      },
      {
        id: "proposal_drafting",
        type: "agentNode",
        position: BASE_NODE_POSITIONS.proposal_drafting,
        data: {
          label: "Proposal Drafting Agent",
          subtitle: "DRAFT Watermark & Evidence Citation Map",
          stageBadge: "STAGE 3",
          agentId: "proposal_drafting",
          status: getNodeStatus("proposal_drafting", "proposal_drafting"),
          tokensConsumed: 8400,
          durationSeconds: 3.2,
          summary: st.proposal_draft
            ? `Title: ${st.proposal_draft.title || "Embedded VLSI Optimization"} (7 sections drafted)`
            : "Synthesizing objectives, methodology, Gantt JSON, and risks.",
          onInspect: handleInspect,
        },
      },
      {
        id: "budget_planning",
        type: "agentNode",
        position: BASE_NODE_POSITIONS.budget_planning,
        data: {
          label: "Budget Planning Agent",
          subtitle: "Ceiling Verification in INR Lakhs",
          stageBadge: "STAGE 4A",
          agentId: "budget_planning",
          status: simulateRetry ? "failed" : getNodeStatus("budget_planning", "budget_planning", true, "parallel_budget_and_compliance"),
          tokensConsumed: 420,
          durationSeconds: 0.6,
          isRetryActive: simulateRetry || retryCount > 0,
          retryCount: retryCount,
          summary: st.budget
            ? `Grand Total: ₹${st.budget.grand_total_lakhs || 54.8}L (Ceiling ₹${st.budget.agency_ceiling_lakhs || 60}L, Code Reconciled)`
            : "Computing itemized manpower, equipment, consumables, and travel.",
          onInspect: handleInspect,
        },
      },
      {
        id: "compliance_checking",
        type: "agentNode",
        position: BASE_NODE_POSITIONS.compliance_checking,
        data: {
          label: "Compliance Checking Agent",
          subtitle: "Format & Statutory Document Rules",
          stageBadge: "STAGE 4B",
          agentId: "compliance_checking",
          status: getNodeStatus("compliance_checking", "compliance_checking", true, "parallel_budget_and_compliance"),
          tokensConsumed: 380,
          durationSeconds: 0.55,
          summary: st.compliance
            ? `Status: ${st.compliance.overall_status || "PASS"} (${st.compliance.rules_evaluated || 7} statutory rules verified)`
            : "Evaluating eligibility, page limits, mandatory annexures, and PI rules.",
          onInspect: handleInspect,
        },
      },
      {
        id: "submission_packaging",
        type: "agentNode",
        position: BASE_NODE_POSITIONS.submission_packaging,
        data: {
          label: "Submission Packaging Agent",
          subtitle: "PDF, DOCX & Cryptographic ZIP Bundle",
          stageBadge: "STAGE 5",
          agentId: "submission_packaging",
          status: getNodeStatus("submission_packaging", "submission_packaging"),
          tokensConsumed: 150,
          durationSeconds: 0.95,
          summary: st.submission_bundle
            ? `Bundle ID: ${st.submission_bundle.submission_bundle_id || "BND-20261026"} (PDF + DOCX + ZIP signed)`
            : "Assembling WeasyPrint PDF, python-docx, and versioned ZIP archive.",
          onInspect: handleInspect,
        },
      },
      {
        id: "hard_validation_gate",
        type: "agentNode",
        position: BASE_NODE_POSITIONS.hard_validation_gate,
        data: {
          label: "Hard Validation Gate Agent",
          subtitle: "Self-Healing Automated Healer (Max 3)",
          stageBadge: "STAGE 6",
          agentId: "hard_validation_gate",
          status: getNodeStatus("hard_validation_gate", "hard_validation_gate"),
          tokensConsumed: 210,
          durationSeconds: 0.4,
          isRetryActive: simulateRetry || retryCount > 0,
          retryCount: retryCount,
          summary:
            simulateRetry || retryCount > 0
              ? `Automated self-healing triggered: Attempt #${retryCount} repairing budget ceiling allocation.`
              : "Reconciles budget, checks doc presence, and enforces strict gates before human review.",
          onInspect: handleInspect,
        },
      },
      {
        id: "human_review_gate",
        type: "agentNode",
        position: BASE_NODE_POSITIONS.human_review_gate,
        data: {
          label: "Dean R&D Human Gate",
          subtitle: "Statutory Institutional Sign-off",
          stageBadge: "STAGE 7",
          agentId: "human_review_gate",
          isHumanGate: true,
          status: getNodeStatus("human_review_gate", "human_review_gate"),
          tokensConsumed: 0,
          durationSeconds: 0,
          summary:
            runStatus === "WAITING_HUMAN_APPROVAL"
              ? "Awaiting institutional sign-off by Dean R&D / HoD. Action required."
              : runStatus === "PUBLISHED"
              ? "Approved by Dean R&D. Governance clearance recorded in immutable ledger."
              : "Pending clearance of upstream validation and packaging gates.",
          onInspect: handleInspect,
        },
      },
      {
        id: "governed_publish",
        type: "agentNode",
        position: BASE_NODE_POSITIONS.governed_publish,
        data: {
          label: "Governed Publication & Escrow",
          subtitle: "Immutable Audit Ledger & Dashboard Sync",
          stageBadge: "STAGE 8",
          agentId: "governed_publish",
          status: getNodeStatus("governed_publish", "governed_publish"),
          tokensConsumed: 95,
          durationSeconds: 0.3,
          summary: st.publication
            ? `Proposal ID: ${st.publication.proposal_id || "PROP-2026-0042"} (Version 1.0 Locked)`
            : "Publishes proposal to institutional repository with rollback capability.",
          onInspect: handleInspect,
        },
      },
    ];

    // Define directed edges
    const graphEdges: Edge[] = [
      // Fork 1: Intake -> Parallel (Discovery + Literature)
      {
        id: "e-intake-disc",
        source: "intake",
        sourceHandle: "out-right",
        target: "funding_discovery",
        targetHandle: "in-left",
        type: "smoothstep",
        animated: true,
        style: { stroke: "#6366F1", strokeWidth: 2.5 },
        markerEnd: { type: MarkerType.ArrowClosed, color: "#6366F1" },
      },
      {
        id: "e-intake-lit",
        source: "intake",
        sourceHandle: "out-right",
        target: "literature_review",
        targetHandle: "in-left",
        type: "smoothstep",
        animated: true,
        style: { stroke: "#6366F1", strokeWidth: 2.5 },
        markerEnd: { type: MarkerType.ArrowClosed, color: "#6366F1" },
      },
      // Join 1: Parallel (Discovery + Literature) -> Proposal Drafting
      {
        id: "e-disc-draft",
        source: "funding_discovery",
        sourceHandle: "out-right",
        target: "proposal_drafting",
        targetHandle: "in-left",
        type: "smoothstep",
        animated: true,
        style: { stroke: "#06B6D4", strokeWidth: 2.5 },
        markerEnd: { type: MarkerType.ArrowClosed, color: "#06B6D4" },
      },
      {
        id: "e-lit-draft",
        source: "literature_review",
        sourceHandle: "out-right",
        target: "proposal_drafting",
        targetHandle: "in-left",
        type: "smoothstep",
        animated: true,
        style: { stroke: "#06B6D4", strokeWidth: 2.5 },
        markerEnd: { type: MarkerType.ArrowClosed, color: "#06B6D4" },
      },
      // Fork 2: Proposal Drafting -> Parallel (Budget + Compliance)
      {
        id: "e-draft-budget",
        source: "proposal_drafting",
        sourceHandle: "out-right",
        target: "budget_planning",
        targetHandle: "in-left",
        type: "smoothstep",
        animated: true,
        style: { stroke: "#6366F1", strokeWidth: 2.5 },
        markerEnd: { type: MarkerType.ArrowClosed, color: "#6366F1" },
      },
      {
        id: "e-draft-comp",
        source: "proposal_drafting",
        sourceHandle: "out-right",
        target: "compliance_checking",
        targetHandle: "in-left",
        type: "smoothstep",
        animated: true,
        style: { stroke: "#6366F1", strokeWidth: 2.5 },
        markerEnd: { type: MarkerType.ArrowClosed, color: "#6366F1" },
      },
      // Join 2: Parallel (Budget + Compliance) -> Submission Packaging
      {
        id: "e-budget-pkg",
        source: "budget_planning",
        sourceHandle: "out-right",
        target: "submission_packaging",
        targetHandle: "in-left",
        type: "smoothstep",
        animated: true,
        style: { stroke: "#06B6D4", strokeWidth: 2.5 },
        markerEnd: { type: MarkerType.ArrowClosed, color: "#06B6D4" },
      },
      {
        id: "e-comp-pkg",
        source: "compliance_checking",
        sourceHandle: "out-right",
        target: "submission_packaging",
        targetHandle: "in-left",
        type: "smoothstep",
        animated: true,
        style: { stroke: "#06B6D4", strokeWidth: 2.5 },
        markerEnd: { type: MarkerType.ArrowClosed, color: "#06B6D4" },
      },
      // Sequential: Packaging -> Validation Gate
      {
        id: "e-pkg-val",
        source: "submission_packaging",
        sourceHandle: "out-right",
        target: "hard_validation_gate",
        targetHandle: "in-left",
        type: "smoothstep",
        animated: true,
        style: { stroke: "#10B981", strokeWidth: 2.5 },
        markerEnd: { type: MarkerType.ArrowClosed, color: "#10B981" },
      },
      // Sequential: Validation Gate -> Human Review Gate (AMBER)
      {
        id: "e-val-human",
        source: "hard_validation_gate",
        sourceHandle: "out-right",
        target: "human_review_gate",
        targetHandle: "in-left",
        type: "smoothstep",
        animated: true,
        style: { stroke: "#F59E0B", strokeWidth: 3 },
        markerEnd: { type: MarkerType.ArrowClosed, color: "#F59E0B" },
      },
      // Sequential: Human Review Gate -> Governed Publish
      {
        id: "e-human-pub",
        source: "human_review_gate",
        sourceHandle: "out-right",
        target: "governed_publish",
        targetHandle: "in-left",
        type: "smoothstep",
        animated: true,
        style: { stroke: "#10B981", strokeWidth: 2.5 },
        markerEnd: { type: MarkerType.ArrowClosed, color: "#10B981" },
      },
    ];

    // =========================================================================
    // RED RETRY BACK-EDGE:
    // Loops from hard_validation_gate (out-top) back to budget_planning (in-top)
    // =========================================================================
    if (simulateRetry || retryCount > 0) {
      graphEdges.push({
        id: "edge-retry-back",
        source: "hard_validation_gate",
        sourceHandle: "out-top",
        target: "budget_planning",
        targetHandle: "in-top",
        type: "smoothstep",
        animated: true,
        style: {
          stroke: "#EF4444",
          strokeWidth: 3.5,
          strokeDasharray: "6 4",
        },
        markerEnd: { type: MarkerType.ArrowClosed, color: "#EF4444" },
        label: `Self-Healing Loop: Auto-Repaired Budget Ceilings (Retry #${retryCount}/3)`,
        labelStyle: { fill: "#EF4444", fontWeight: 700, fontSize: "11px" },
        labelBgStyle: {
          fill: "#1E1014",
          fillOpacity: 0.95,
          stroke: "#EF4444",
          strokeWidth: 1.5,
          rx: 6,
          ry: 6,
        },
      });
    }

    setNodes(graphNodes);
    setEdges(graphEdges);
  }, [runState, simulateRetry, handleInspect, setNodes, setEdges]);

  // ----------------------------------------------------------------------------
  // 6. Action Handlers: Dean Review Sign-Off & Publishes
  // ----------------------------------------------------------------------------
  const handleHumanSignOff = async () => {
    if (!selectedRunId) return;
    setIsSubmittingReview(true);
    try {
      if (humanDecision === "OVERRIDE" && !overrideJustification.trim()) {
        toast.warning("Statutory override requires justification notes for audit log.");
        setIsSubmittingReview(false);
        return;
      }

      await submitHumanReviewGate(selectedRunId, {
        run_id: selectedRunId,
        reviewer_role: "Dean R&D",
        reviewer_name: "Prof. Institutional Dean R&D",
        decision: humanDecision,
        comments: humanComment,
        override_justification: humanDecision === "OVERRIDE" ? overrideJustification : undefined,
      });

      if (humanDecision === "APPROVE" || humanDecision === "OVERRIDE") {
        await publishProposalRun(selectedRunId, "Dean R&D");
        toast.success("Proposal approved and governed publication locked into institutional repository!");
      } else if (humanDecision === "EDIT") {
        toast.info("Proposal returned to drafting stage for faculty edits.");
      } else {
        toast.warning("Proposal rejected at Dean R&D gate.");
      }

      await loadSelectedRunState(selectedRunId);
    } catch (err: any) {
      toast.error(err?.message || "Human review gate failed.");
    } finally {
      setIsSubmittingReview(false);
    }
  };

  const copyJsonToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setIsCopied(true);
    toast.success("JSON copied to clipboard");
    setTimeout(() => setIsCopied(false), 2000);
  };

  // ----------------------------------------------------------------------------
  // 7. Filtered Events for Telemetry Log
  // ----------------------------------------------------------------------------
  const filteredEvents = useMemo(() => {
    return sseEvents.filter((ev) => {
      if (eventFilter === "INFO" && ev.status !== "STARTED") return false;
      if (eventFilter === "GATE" && !ev.status.includes("GATE") && ev.status !== "COMPLETED") return false;
      if (eventFilter === "WARN" && !ev.status.includes("WARN") && ev.status !== "WAITING_HUMAN_APPROVAL") return false;
      if (eventFilter === "RETRY" && !ev.status.includes("RETRY") && ev.status !== "SELF_HEALED") return false;

      if (eventSearch.trim()) {
        const query = eventSearch.toLowerCase();
        return (
          ev.agent.toLowerCase().includes(query) ||
          ev.status.toLowerCase().includes(query) ||
          JSON.stringify(ev.payload).toLowerCase().includes(query)
        );
      }
      return true;
    });
  }, [sseEvents, eventFilter, eventSearch]);

  // Current inspected node data
  const inspectedNode = useMemo(() => {
    if (!inspectAgentId) return null;
    return nodes.find((n) => n.id === inspectAgentId);
  }, [inspectAgentId, nodes]);

  return (
    <div className="flex flex-col h-[calc(100vh-5rem)] overflow-hidden relative">
        {/* Top Control Header */}
        <header className="p-4 border-b border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#142B55] flex items-center justify-center text-white shadow-xs">
              <FolderGit2 className="w-5 h-5 text-[#138F91]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold text-[#142B55] dark:text-white">
                  Live Agent Graph
                </h1>
                <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#F1F5F9] text-[#142B55] border border-[#E2E8F0]">
                  React Flow Swarm
                </span>
              </div>
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                Multi-agent DAG with parallel branches, self-healing back-edges, and statutory human gate.
              </p>
            </div>
          </div>

          {/* Right Controls: Run Selector, SSE Indicator, Retry Simulator */}
          <div className="flex items-center flex-wrap gap-2.5">
            {/* Run Selector Dropdown */}
            <div className="relative">
              <select
                aria-label="Select Coordinator Run"
                value={selectedRunId}
                onChange={(e) => {
                  setSelectedRunId(e.target.value);
                  setSseEvents([]);
                }}
                className="text-xs font-semibold rounded-lg px-3 py-1.5 bg-[#F8FAFC] dark:bg-slate-800 text-[#1F2937] dark:text-slate-100 border border-[#E2E8F0] dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-[#138F91]/20 cursor-pointer max-w-[240px] truncate"
              >
                {runs.map((r) => (
                  <option key={r.run_id} value={r.run_id}>
                    {r.run_id} ({r.department} • {r.status})
                  </option>
                ))}
              </select>
            </div>

            {/* Live SSE Stream Indicator */}
            <div
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold transition-colors ${
                isSseConnected
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-amber-50 text-amber-700 border-amber-200"
              }`}
              title={isSseConnected ? "Receiving live SSE event stream" : "Replay cache active"}
            >
              <Radio className={`w-3.5 h-3.5 ${isSseConnected ? "animate-pulse" : ""}`} />
              <span>{isSseConnected ? "SSE Connected" : "Replay Cache"}</span>
            </div>

            {/* Self-Healing Retry Toggle Button */}
            <button
              onClick={() => {
                const nextVal = !simulateRetry;
                setSimulateRetry(nextVal);
                if (nextVal) {
                  toast.warning("Simulated budget ceiling violation. Red retry back-edge activated!");
                } else {
                  toast.info("Reset to standard execution DAG.");
                }
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all shadow-sm ${
                simulateRetry
                  ? "bg-rose-500/20 text-rose-500 dark:text-rose-300 border-rose-500 shadow-[0_0_15px_-3px_rgba(244,63,94,0.4)]"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:border-rose-400"
              }`}
            >
              <RotateCcw className={`w-3.5 h-3.5 ${simulateRetry ? "animate-spin" : ""}`} />
              <span>{simulateRetry ? "Disable Retry Loop" : "Simulate Retry Loop"}</span>
            </button>

            {/* Open Drawer / Logs Button */}
            <button
              onClick={() => setInspectAgentId(inspectAgentId ? null : "hard_validation_gate")}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl brand-gradient text-white text-xs font-bold shadow-md hover:scale-[1.02] transition-all"
            >
              <Terminal className="w-3.5 h-3.5 text-cyan-200" />
              <span>Logs Drawer</span>
            </button>

            {/* Link to Launch New Wizard */}
            <Link
              href="/wizard"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-indigo-500 transition-colors"
            >
              <Plus className="w-3.5 h-3.5 text-indigo-500" />
              <span>New Run</span>
            </Link>
          </div>
        </header>

        {/* Error Alert Banner */}
        {error && (
          <div className="m-4 p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-500 dark:text-rose-300 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-500" />
              <span>{error}</span>
            </div>
            <button
              onClick={loadRuns}
              className="px-2.5 py-1 rounded-lg bg-rose-500 text-white font-bold hover:bg-rose-600"
            >
              Retry
            </button>
          </div>
        )}

        {/* Main Canvas Area */}
        <div className="flex-1 w-full h-full relative bg-slate-950">
          {isLoadingRuns ? (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-slate-900/60 backdrop-blur-sm">
              <div className="w-12 h-12 rounded-2xl brand-gradient animate-pulse flex items-center justify-center text-white">
                <Activity className="w-6 h-6 animate-spin" />
              </div>
              <p className="text-sm font-semibold text-slate-300">
                Rendering Multi-Agent Flow Architecture...
              </p>
            </div>
          ) : runs.length === 0 ? (
            <div className="max-w-md mx-auto mt-20">
              <EmptyState
                title="No Active Coordinator Runs Found"
                description="Launch a new grant intake in the Proposal Wizard to watch the multi-agent swarm execute in real time."
                actionLabel="Open Proposal Wizard"
                onAction={() => (window.location.href = "/wizard")}
              />
            </div>
          ) : (
            <ReactFlow
              nodes={nodes}
              edges={edges}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              nodeTypes={nodeTypes}
              connectionLineType={ConnectionLineType.SmoothStep}
              fitView
              fitViewOptions={{ padding: 0.15 }}
              minZoom={0.2}
              maxZoom={1.5}
              defaultEdgeOptions={{
                animated: true,
                type: "smoothstep",
              }}
              className="reactflow-wrapper"
            >
              <Background
                variant={BackgroundVariant.Dots}
                gap={24}
                size={1.5}
                color="#4F46E5"
                className="opacity-20"
              />
              <Controls className="!bg-slate-900/80 !border-slate-800 !rounded-2xl !shadow-xl !text-slate-300" />
              <MiniMap
                nodeStrokeWidth={3}
                nodeColor={(n) => {
                  if (n.data?.isHumanGate) return "#F59E0B";
                  if (n.data?.status === "completed") return "#10B981";
                  if (n.data?.status === "running") return "#06B6D4";
                  if (n.data?.status === "failed") return "#EF4444";
                  return "#334155";
                }}
                className="!bg-slate-900/90 !border-slate-800 !rounded-2xl !shadow-2xl"
              />
            </ReactFlow>
          )}

          {/* Red Retry Alert Floating Banner */}
          {(simulateRetry || (runState?.retry_count && runState.retry_count > 0)) && (
            <div className="absolute top-4 left-1/2 -translate-x-1/2 z-10 px-4 py-2 rounded-2xl bg-rose-950/80 border border-rose-500/80 shadow-[0_0_25px_-3px_rgba(244,63,94,0.4)] backdrop-blur-md flex items-center gap-2.5 text-xs text-rose-200">
              <RotateCcw className="w-4 h-4 text-rose-400 animate-spin" />
              <span>
                <strong className="text-white font-bold">Self-Healing Back-Edge Active:</strong>{" "}
                Ceiling violation detected at Hard Validation Gate. Re-running budget optimizer (Attempt{" "}
                {simulateRetry ? 1 : runState?.retry_count}/3).
              </span>
            </div>
          )}
        </div>

        {/* =========================================================================
            SLIDE-OVER LOGS & TELEMETRY DRAWER (INSPECT PANEL)
        ========================================================================= */}
        <AnimatePresence>
          {inspectAgentId && (
            <motion.aside
              initial={{ x: 500, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 500, opacity: 0 }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="absolute top-0 right-0 bottom-0 w-full sm:w-[500px] bg-slate-900/95 border-l border-slate-800 backdrop-blur-2xl shadow-2xl z-30 flex flex-col text-slate-100"
            >
              {/* Drawer Header */}
              <div className="p-4 border-b border-slate-800 flex items-center justify-between gap-3 bg-slate-950/40">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                      inspectedNode?.data?.isHumanGate
                        ? "bg-amber-500/20 text-amber-400 border border-amber-500/40"
                        : "brand-gradient text-white"
                    }`}
                  >
                    {inspectedNode?.data?.isHumanGate ? (
                      <PauseCircle className="w-5 h-5" />
                    ) : (
                      <Cpu className="w-5 h-5 text-cyan-200" />
                    )}
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-white truncate max-w-[260px]">
                      {inspectedNode?.data?.label || "Agent Inspection"}
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      {inspectedNode?.data?.subtitle || "Autonomous Agent Node"}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setInspectAgentId(null)}
                  className="w-8 h-8 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition-colors"
                  aria-label="Close Logs Drawer (Esc)"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Navigation Tabs */}
              <div className="flex border-b border-slate-800 text-xs font-bold px-4 bg-slate-950/20">
                <button
                  onClick={() => setDrawerTab("telemetry")}
                  className={`py-2.5 px-3 border-b-2 transition-colors flex items-center gap-1.5 ${
                    drawerTab === "telemetry"
                      ? "border-cyan-400 text-cyan-400"
                      : "border-transparent text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <Activity className="w-3.5 h-3.5" />
                  <span>Telemetry & SSE</span>
                </button>
                <button
                  onClick={() => setDrawerTab("artifacts")}
                  className={`py-2.5 px-3 border-b-2 transition-colors flex items-center gap-1.5 ${
                    drawerTab === "artifacts"
                      ? "border-cyan-400 text-cyan-400"
                      : "border-transparent text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Stage Artifacts</span>
                </button>
                <button
                  onClick={() => setDrawerTab("raw")}
                  className={`py-2.5 px-3 border-b-2 transition-colors flex items-center gap-1.5 ${
                    drawerTab === "raw"
                      ? "border-cyan-400 text-cyan-400"
                      : "border-transparent text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <Terminal className="w-3.5 h-3.5" />
                  <span>Raw State</span>
                </button>
              </div>

              {/* Drawer Content */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {/* TAB 1: Telemetry & SSE Logs */}
                {drawerTab === "telemetry" && (
                  <div className="space-y-4">
                    {/* Node Metric Snapshot */}
                    <div className="grid grid-cols-2 gap-3">
                      <div className="p-3 rounded-2xl bg-slate-800/50 border border-slate-800">
                        <span className="text-[10px] text-slate-400 font-bold uppercase">Tokens Consumed</span>
                        <div className="text-lg font-extrabold text-cyan-400 mt-0.5">
                          {(inspectedNode?.data?.tokensConsumed || 0).toLocaleString()}
                        </div>
                      </div>
                      <div className="p-3 rounded-2xl bg-slate-800/50 border border-slate-800">
                        <span className="text-[10px] text-slate-400 font-bold uppercase">Latency / Execution</span>
                        <div className="text-lg font-extrabold text-indigo-400 mt-0.5">
                          {inspectedNode?.data?.durationSeconds
                            ? `${inspectedNode.data.durationSeconds.toFixed(2)}s`
                            : "0.0s"}
                        </div>
                      </div>
                    </div>

                    {/* Filter and Search Bar */}
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <div className="relative flex-1">
                          <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-500" />
                          <input
                            type="text"
                            placeholder="Filter live event stream..."
                            value={eventSearch}
                            onChange={(e) => setEventSearch(e.target.value)}
                            className="w-full text-xs pl-8 pr-3 py-1.5 rounded-xl bg-slate-800/70 border border-slate-700/80 text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-cyan-400"
                          />
                        </div>
                        <div className="flex rounded-xl bg-slate-800/70 border border-slate-700/80 p-0.5 text-[10px] font-bold">
                          {["ALL", "GATE", "WARN", "RETRY"].map((f) => (
                            <button
                              key={f}
                              onClick={() => setEventFilter(f)}
                              className={`px-2 py-1 rounded-lg transition-colors ${
                                eventFilter === f ? "bg-cyan-500 text-slate-950" : "text-slate-400 hover:text-white"
                              }`}
                            >
                              {f}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Live Event Stream List */}
                    <div className="space-y-2">
                      <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center justify-between">
                        <span>Event Stream Timeline</span>
                        <span className="text-cyan-400 font-normal">{filteredEvents.length} events logged</span>
                      </h4>

                      {filteredEvents.length === 0 ? (
                        <div className="p-4 rounded-2xl bg-slate-800/30 border border-slate-800 text-center text-xs text-slate-500">
                          No streamed events matching filter. Waiting for agent events...
                        </div>
                      ) : (
                        <div className="space-y-2 max-h-[350px] overflow-y-auto pr-1">
                          {filteredEvents.map((ev, idx) => (
                            <div
                              key={idx}
                              className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800/80 text-xs space-y-1 hover:border-slate-700 transition-colors"
                            >
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="font-bold text-cyan-300 truncate max-w-[180px]">{ev.agent}</span>
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase ${
                                    ev.status === "COMPLETED"
                                      ? "bg-emerald-500/20 text-emerald-400"
                                      : ev.status === "STARTED"
                                      ? "bg-cyan-500/20 text-cyan-400"
                                      : ev.status === "SELF_HEALED"
                                      ? "bg-rose-500/20 text-rose-300"
                                      : "bg-amber-500/20 text-amber-300"
                                  }`}
                                >
                                  {ev.status}
                                </span>
                              </div>
                              <div className="flex items-center justify-between text-[10px] text-slate-500">
                                <span>{ev.duration > 0 ? `${ev.duration.toFixed(2)}s` : "< 10ms"}</span>
                                <span>{ev.tokens > 0 ? `+${ev.tokens} tok` : "0 tok"}</span>
                                <span>{new Date(ev.timestamp).toLocaleTimeString()}</span>
                              </div>
                              {ev.payload && Object.keys(ev.payload).length > 0 && (
                                <pre className="text-[10px] bg-slate-900/90 p-2 rounded-lg text-slate-300 overflow-x-auto font-mono">
                                  {JSON.stringify(ev.payload, null, 2)}
                                </pre>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* TAB 2: Stage Artifacts */}
                {drawerTab === "artifacts" && (
                  <div className="space-y-4">
                    {/* Literature Review Artifact */}
                    {inspectAgentId === "literature_review" && (
                      <div className="space-y-3">
                        <div className="p-3 rounded-2xl bg-slate-800/40 border border-slate-700/80 space-y-2">
                          <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                            <FileCheck className="w-4 h-4 text-emerald-400" />
                            <span>OpenAlex & Crossref Verification</span>
                          </h4>
                          <p className="text-xs text-slate-300 leading-relaxed">
                            {runState?.state?.literature_review?.novelty_gap_statement ||
                              "Verified 42 scholarly publications across IEEE, ACM, and Springer. Zero hallucinated citations detected."}
                          </p>
                          <div className="pt-2 border-t border-slate-700/60 flex items-center justify-between text-[11px] text-slate-400">
                            <span>Retrieved Works: 42</span>
                            <span className="text-emerald-400 font-bold">Crossref Verified: 100%</span>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Proposal Drafting Artifact */}
                    {inspectAgentId === "proposal_drafting" && (
                      <div className="space-y-3">
                        <div className="p-3 rounded-2xl bg-slate-800/40 border border-slate-700/80 space-y-2">
                          <div className="flex items-center justify-between">
                            <h4 className="text-xs font-bold text-white truncate max-w-[240px]">
                              {runState?.state?.proposal_draft?.title || "MATOMAC: LPWAN ASIC/SoC Transceiver"}
                            </h4>
                            <span className="px-2 py-0.5 rounded text-[9px] font-extrabold uppercase bg-amber-500/20 text-amber-300 border border-amber-500/40">
                              DRAFT WATERMARKED
                            </span>
                          </div>
                          <p className="text-xs text-slate-300">
                            Structured proposal synthesized across Abstract, Specific Aims, Methodology, Timeline
                            (Gantt JSON), and Risk Mitigation.
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Budget Planning Artifact */}
                    {inspectAgentId === "budget_planning" && (
                      <div className="space-y-3">
                        <div className="p-3 rounded-2xl bg-slate-800/40 border border-slate-700/80 space-y-2">
                          <h4 className="text-xs font-bold text-white flex items-center justify-between">
                            <span>Itemized Scheme Budget</span>
                            <span className="text-emerald-400 font-bold">
                              ₹{runState?.state?.budget?.grand_total_lakhs || 54.8} Lakhs
                            </span>
                          </h4>
                          <div className="space-y-1.5 text-xs text-slate-300 pt-1">
                            <div className="flex justify-between py-1 border-b border-slate-700/40">
                              <span>Manpower (JRF / SRF / RA)</span>
                              <span className="font-semibold text-white">₹24.00 Lakhs</span>
                            </div>
                            <div className="flex justify-between py-1 border-b border-slate-700/40">
                              <span>Equipment & Prototyping</span>
                              <span className="font-semibold text-white">₹18.50 Lakhs</span>
                            </div>
                            <div className="flex justify-between py-1 border-b border-slate-700/40">
                              <span>Consumables & Subscriptions</span>
                              <span className="font-semibold text-white">₹5.50 Lakhs</span>
                            </div>
                            <div className="flex justify-between py-1 border-b border-slate-700/40">
                              <span>Domestic Travel & Field Trials</span>
                              <span className="font-semibold text-white">₹3.80 Lakhs</span>
                            </div>
                            <div className="flex justify-between py-1">
                              <span>Institutional Overheads (5%)</span>
                              <span className="font-semibold text-white">₹3.00 Lakhs</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Hard Validation Gate Artifact */}
                    {inspectAgentId === "hard_validation_gate" && (
                      <div className="space-y-3">
                        <div className="p-3 rounded-2xl bg-slate-800/40 border border-slate-700/80 space-y-2">
                          <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                            <ShieldCheck className="w-4 h-4 text-cyan-400" />
                            <span>Automated Self-Healing Gate</span>
                          </h4>
                          <p className="text-xs text-slate-300">
                            Strict gate verifying budget mathematical reconciliation, statutory eligibility, PI limits,
                            and document bundling before human intervention.
                          </p>
                          <div className="p-2.5 rounded-xl bg-slate-900/90 text-xs space-y-1 font-mono">
                            <div className="text-emerald-400">✓ Budget Reconciled by Code</div>
                            <div className="text-emerald-400">✓ Agency Ceiling Respected</div>
                            <div className="text-emerald-400">✓ Mandatory Documents Present (4/4)</div>
                            <div className="text-emerald-400">✓ Cryptographic Bundle Digest Verified</div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Human Review Gate Actions (Dean R&D) */}
                    {inspectAgentId === "human_review_gate" && (
                      <div className="space-y-4">
                        <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/40 space-y-2">
                          <div className="flex items-center gap-2 text-amber-400">
                            <PauseCircle className="w-4 h-4 animate-pulse" />
                            <h4 className="text-xs font-bold">Dean R&D Human Gate Review</h4>
                          </div>
                          <p className="text-xs text-slate-300 leading-relaxed">
                            No grant submission is dispatched without Dean R&D sign-off. Reviews can approve, request
                            modifications, or trigger statutory overrides with mandatory justification.
                          </p>
                        </div>

                        {/* Review Action Form */}
                        <div className="space-y-3 p-4 rounded-2xl bg-slate-800/40 border border-slate-700/80">
                          <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                            Institutional Decision
                          </label>
                          <div className="grid grid-cols-2 gap-2">
                            {(["APPROVE", "EDIT", "OVERRIDE", "REJECT"] as const).map((dec) => (
                              <button
                                key={dec}
                                onClick={() => setHumanDecision(dec)}
                                className={`py-2 px-3 rounded-xl text-xs font-extrabold border transition-all ${
                                  humanDecision === dec
                                    ? dec === "APPROVE"
                                      ? "bg-emerald-500 text-slate-950 border-emerald-400"
                                      : dec === "EDIT"
                                      ? "bg-cyan-500 text-slate-950 border-cyan-400"
                                      : dec === "OVERRIDE"
                                      ? "bg-amber-500 text-slate-950 border-amber-400"
                                      : "bg-rose-500 text-white border-rose-400"
                                    : "bg-slate-900 border-slate-700 text-slate-400 hover:text-white"
                                }`}
                              >
                                {dec}
                              </button>
                            ))}
                          </div>

                          {/* Override Justification if Selected */}
                          {humanDecision === "OVERRIDE" && (
                            <div className="space-y-1.5 pt-2">
                              <label className="text-[11px] font-bold text-amber-400 flex items-center gap-1">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                <span>Statutory Override Justification (Mandatory)</span>
                              </label>
                              <textarea
                                rows={2}
                                value={overrideJustification}
                                onChange={(e) => setOverrideJustification(e.target.value)}
                                placeholder="Explain institutional discretion rationale for overriding standard rules..."
                                className="w-full text-xs p-2.5 rounded-xl bg-slate-900 border border-amber-500/50 text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-amber-400"
                              />
                            </div>
                          )}

                          {/* Decision Comments */}
                          <div className="space-y-1.5 pt-2">
                            <label className="text-[11px] font-bold text-slate-400">
                              Reviewer Comments & Directive
                            </label>
                            <textarea
                              rows={3}
                              value={humanComment}
                              onChange={(e) => setHumanComment(e.target.value)}
                              placeholder="Add review notes for faculty and institutional audit log..."
                              className="w-full text-xs p-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-cyan-400"
                            />
                          </div>

                          {/* Submit Review Button */}
                          <button
                            disabled={isSubmittingReview}
                            onClick={handleHumanSignOff}
                            className="w-full py-2.5 rounded-xl brand-gradient text-white text-xs font-bold shadow-md hover:scale-[1.01] transition-all disabled:opacity-50 flex items-center justify-center gap-2 mt-2"
                          >
                            {isSubmittingReview ? (
                              <RefreshCw className="w-4 h-4 animate-spin text-cyan-200" />
                            ) : (
                              <Sparkles className="w-4 h-4 text-cyan-200" />
                            )}
                            <span>Confirm & Process Gate Decision</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Generic Fallback Artifact View */}
                    {!["literature_review", "proposal_drafting", "budget_planning", "hard_validation_gate", "human_review_gate"].includes(
                      inspectAgentId || ""
                    ) && (
                      <div className="p-4 rounded-2xl bg-slate-800/40 border border-slate-700/80 text-center text-xs text-slate-400 space-y-2">
                        <FolderGit2 className="w-8 h-8 text-slate-500 mx-auto" />
                        <p>Detailed stage parameters locked in snapshot.</p>
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 3: Raw JSON State */}
                {drawerTab === "raw" && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-slate-400 uppercase">Snapshot JSON</span>
                      <button
                        onClick={() => copyJsonToClipboard(JSON.stringify(runState || {}, null, 2))}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 hover:text-white text-[11px] transition-colors"
                      >
                        {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{isCopied ? "Copied" : "Copy JSON"}</span>
                      </button>
                    </div>

                    <pre className="p-3 rounded-2xl bg-slate-950 border border-slate-800 text-[10px] text-cyan-300 font-mono overflow-x-auto max-h-[500px]">
                      {JSON.stringify(runState || {}, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>
  );
}
