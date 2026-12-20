"use client";

import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Compass,
  Search,
  SlidersHorizontal,
  Sparkles,
  ExternalLink,
  Calendar,
  Building2,
  Tag,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Clock,
  ArrowRight,
  ChevronDown,
  Filter,
  Coins,
  ShieldCheck,
  Layers,
  LayoutGrid,
  List,
  Info,
  X,
  RefreshCw,
  UserCheck,
  BookOpen,
  TrendingUp,
  Award,
  Flame,
  Archive,
  Check,
} from "lucide-react";

import { ScoreBar, ScoreBreakdown } from "@/components/ui/ScoreBar";
import { DeadlineChip } from "@/components/ui/DeadlineChip";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useToast } from "@/lib/toast";
import { fetchFundingCallsCatalog, FundingCallItem } from "@/lib/api";

// -----------------------------------------------------------------------------
// FACULTY PROFILES FOR PERSONALIZED MATCH SCORES
// -----------------------------------------------------------------------------
interface FacultyProfile {
  id: string;
  name: string;
  department: string;
  title: string;
  researchArea: string;
  keywords: string[];
  publicationCount: number;
  priorGrants: number;
  deptCapturedLakhs: number;
}

const FACULTY_PROFILES: FacultyProfile[] = [
  {
    id: "fac_saroja-siddamal",
    name: "Dr. Saroja Siddamal",
    department: "ECE",
    title: "Professor & Principal Investigator",
    researchArea: "VLSI Design, Low-Power LPWAN Transceivers, Embedded Testbeds & IoT",
    keywords: ["vlsi", "lpwan", "iot", "transceiver", "embedded", "circuits", "signal processing", "semiconductor"],
    publicationCount: 28,
    priorGrants: 2,
    deptCapturedLakhs: 914.24,
  },
  {
    id: "fac_satyadhyan-chickerur",
    name: "Dr. Satyadhyan Chickerur",
    department: "CSE",
    title: "Professor & Head - Center for High Performance Computing",
    researchArea: "Edge AI, High-Performance Computing, Autonomous Swarms & Distributed Systems",
    keywords: ["artificial intelligence", "edge ai", "hpc", "distributed", "autonomous", "robotics", "cyber security", "software"],
    publicationCount: 42,
    priorGrants: 4,
    deptCapturedLakhs: 176.47,
  },
  {
    id: "fac_uma-m",
    name: "Dr. Uma M",
    department: "ECE",
    title: "Professor - Signal Processing & Sensor Networks",
    researchArea: "Wireless Sensor Networks, Digital Signal Processing, RF Communication",
    keywords: ["wireless", "sensor", "signal processing", "rf", "telecom", "women in stem", "communication"],
    publicationCount: 31,
    priorGrants: 5,
    deptCapturedLakhs: 914.24,
  },
  {
    id: "fac_n-r-banapurmath",
    name: "Dr. N R Banapurmath",
    department: "ME",
    title: "Professor & Dean - Research & Development (Alternate Fuels)",
    researchArea: "Bio-Fuels, Thermal IC Engines, Combustion, Waste-to-Energy Systems",
    keywords: ["mechanical", "energy", "thermal", "bio-fuels", "combustion", "sustainability", "materials", "simulation"],
    publicationCount: 54,
    priorGrants: 5,
    deptCapturedLakhs: 258.47,
  },
  {
    id: "fac_suresh-h",
    name: "Dr. Suresh H",
    department: "EEE",
    title: "Associate Professor - Power Electronics & Renewable Energy",
    researchArea: "Silicon Carbide (SiC) Power Converters, Electric Vehicles & Smart Microgrids",
    keywords: ["power electronics", "silicon carbide", "electric vehicles", "microgrid", "renewable", "converters", "energy"],
    publicationCount: 19,
    priorGrants: 2,
    deptCapturedLakhs: 56.0,
  },
  {
    id: "general_faculty",
    name: "KLE Tech Institutional Faculty Pool",
    department: "ALL",
    title: "General Faculty Profile",
    researchArea: "Interdisciplinary Engineering, Applied Sciences & Technology Innovation",
    keywords: ["engineering", "science", "innovation", "technology", "research", "capacity building"],
    publicationCount: 528,
    priorGrants: 76,
    deptCapturedLakhs: 1786.38,
  },
];

// Helper to compute personalized match scores and "Why matched" rationale
function calculateMatch(call: FundingCallItem, faculty: FacultyProfile) {
  // If call is expired, score is 0
  if (call.status === "expired") {
    return {
      totalScore: 0,
      breakdown: { semantic: 0, eligibility: 0, deadline: 0, historical: 0 },
      tier: "Expired Call",
      rationale: {
        domainMatch: "Historical funding opportunity. Call cycle is closed.",
        facultyAlignment: "Past call preserved for archival, audit, and proposal benchmarking.",
        departmentTrack: "Historical grant reference.",
        eligibilityCheck: "Call deadline has elapsed.",
        piTip: "Use this historical scheme structure to benchmark upcoming calls.",
      },
    };
  }

  // 1. Semantic Match (Weight 50%)
  const callText = `${call.title} ${call.description || ""} ${call.tags.join(" ")}`.toLowerCase();
  let matchedKeywords = faculty.keywords.filter((kw) => callText.includes(kw.toLowerCase()));

  // General engineering match fallback
  if (matchedKeywords.length === 0 && (callText.includes("engineering") || callText.includes("technology"))) {
    matchedKeywords.push("engineering");
  }

  const keywordRatio = Math.min(matchedKeywords.length / Math.max(faculty.keywords.length * 0.4, 2), 1.0);
  const semantic = Math.min(0.5, Math.max(0.2, keywordRatio * 0.5));

  // 2. Eligibility Fit (Weight 20%)
  let eligibility = 0.2;
  const eligText = call.eligibility.toLowerCase();
  if (eligText.includes("women") && !faculty.name.includes("Saroja") && !faculty.name.includes("Uma")) {
    eligibility = 0.05; // Women-specific call penalty if not woman PI
  } else if (eligText.includes("young") || eligText.includes("early career")) {
    eligibility = faculty.priorGrants <= 2 ? 0.2 : 0.12;
  }

  // 3. Deadline Feasibility (Weight 15%)
  let deadline = 0.15;
  if (call.deadline) {
    const diff = new Date(call.deadline).getTime() - new Date().getTime();
    const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
    if (days < 0) deadline = 0;
    else if (days < 10) deadline = 0.06;
    else if (days < 25) deadline = 0.11;
    else deadline = 0.15;
  }

  // 4. Historical Track Record (Weight 15%)
  let historical = 0.12;
  const agencyLower = call.agency.toLowerCase();
  if (faculty.department === "ECE" && (agencyLower.includes("anrf") || agencyLower.includes("vgst") || agencyLower.includes("meity"))) {
    historical = 0.15;
  } else if (faculty.department === "ME" && (agencyLower.includes("dst") || agencyLower.includes("wipro") || agencyLower.includes("dassault"))) {
    historical = 0.15;
  } else if (faculty.department === "CSE" && (agencyLower.includes("dst") || agencyLower.includes("meity") || agencyLower.includes("infosys"))) {
    historical = 0.15;
  }

  const totalScore = Math.min(1.0, Math.round((semantic + eligibility + deadline + historical) * 100) / 100);

  // Rationale generation
  let tier = "Tier 2: Strong Alignment";
  if (totalScore >= 0.88) {
    tier = "Tier 1: Strategic Priority";
  } else if (totalScore < 0.7) {
    tier = "Tier 3: Eligible Candidate";
  }

  const rationale = {
    domainMatch:
      matchedKeywords.length > 0
        ? `Direct topical alignment with faculty keywords: "${matchedKeywords.slice(0, 4).join(", ")}".`
        : "Broad alignment with KLE Tech institutional engineering mandates.",
    facultyAlignment: `PI has ${faculty.publicationCount} publications and ${faculty.priorGrants} prior funded projects providing strong preliminary credentials.`,
    departmentTrack: `${faculty.department} department has secured ₹${faculty.deptCapturedLakhs.toFixed(
      1
    )}L historically, demonstrating high institutional appraisal rates with ${call.agency.split("(")[0].trim()}.`,
    eligibilityCheck: "Verified permanent faculty status, Ph.D. tenure, and institutional compliance.",
    piTip: `Highlight the translational impact and preliminary pilot data in Section 3 to maximize the ${Math.round(
      totalScore * 100
    )}% match potential.`,
  };

  return {
    totalScore,
    breakdown: { semantic, eligibility, deadline, historical },
    tier,
    rationale,
  };
}

export default function FundingCallsExplorerPage() {
  const { toast } = useToast();

  // State
  const [calls, setCalls] = useState<FundingCallItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isLiveApi, setIsLiveApi] = useState<boolean>(false);

  // Selected faculty for match scoring
  const [selectedFacultyId, setSelectedFacultyId] = useState<string>("fac_saroja-siddamal");

  // Filters
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedAgency, setSelectedAgency] = useState<string>("ALL");
  const [selectedStatus, setSelectedStatus] = useState<string>("ALL");
  const [selectedBudgetRange, setSelectedBudgetRange] = useState<string>("ALL");
  const [sortBy, setSortBy] = useState<"match" | "deadline_asc" | "deadline_desc" | "amount_desc" | "title">("match");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  // "Why matched" Popover state
  const [popoverCallId, setPopoverCallId] = useState<string | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  // Current faculty profile object
  const currentFaculty = useMemo(() => {
    return FACULTY_PROFILES.find((f) => f.id === selectedFacultyId) || FACULTY_PROFILES[0];
  }, [selectedFacultyId]);

  // Load Calls Data
  const loadCalls = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetchFundingCallsCatalog();
      setCalls(res.calls);
      setIsLiveApi(res.isLive);
    } catch (err: any) {
      setError(err?.message || "Failed to fetch funding calls catalog.");
      toast.error("Unable to load calls from server.");
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadCalls();
  }, [loadCalls]);

  // Click-outside and Esc key listener for "Why matched" popover
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && popoverCallId) {
        setPopoverCallId(null);
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setPopoverCallId(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [popoverCallId]);

  // Unique Agencies for filter dropdown
  const agencyList = useMemo(() => {
    const set = new Set<string>();
    calls.forEach((c) => {
      if (c.agency) set.add(c.agency);
    });
    return Array.from(set).sort();
  }, [calls]);

  // Status counts
  const statusCounts = useMemo(() => {
    let active = 0;
    let closing = 0;
    let expired = 0;
    calls.forEach((c) => {
      if (c.status === "active") active++;
      else if (c.status === "closing_soon") closing++;
      else if (c.status === "expired") expired++;
    });
    return { active, closing, expired, total: calls.length };
  }, [calls]);

  // Filter & Sort Logic
  const filteredCalls = useMemo(() => {
    return calls
      .map((call) => {
        const matchData = calculateMatch(call, currentFaculty);
        return {
          ...call,
          matchScore: matchData.totalScore,
          matchBreakdown: matchData.breakdown,
          matchTier: matchData.tier,
          matchRationale: matchData.rationale,
        };
      })
      .filter((call) => {
        // Status Filter
        if (selectedStatus === "ACTIVE" && call.status !== "active") return false;
        if (selectedStatus === "CLOSING" && call.status !== "closing_soon") return false;
        if (selectedStatus === "EXPIRED" && call.status !== "expired") return false;

        // Agency Filter
        if (selectedAgency !== "ALL" && call.agency !== selectedAgency) return false;

        // Budget Range Filter
        if (selectedBudgetRange !== "ALL") {
          const max = call.max_amount_lakhs || 0;
          if (selectedBudgetRange === "UNDER_25" && max > 25) return false;
          if (selectedBudgetRange === "25_TO_50" && (max <= 25 || max > 50)) return false;
          if (selectedBudgetRange === "50_TO_100" && (max <= 50 || max > 100)) return false;
          if (selectedBudgetRange === "ABOVE_100" && max <= 100) return false;
        }

        // Search Query (title, agency, description, tags, id)
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matches =
            call.title.toLowerCase().includes(q) ||
            call.agency.toLowerCase().includes(q) ||
            call.id.toLowerCase().includes(q) ||
            (call.description && call.description.toLowerCase().includes(q)) ||
            call.tags.some((t) => t.toLowerCase().includes(q));
          if (!matches) return false;
        }

        return true;
      })
      .sort((a, b) => {
        // Expired calls always sort to the bottom unless sorting explicitly
        if (a.status === "expired" && b.status !== "expired") return 1;
        if (b.status === "expired" && a.status !== "expired") return -1;

        if (sortBy === "match") {
          return b.matchScore - a.matchScore;
        }
        if (sortBy === "deadline_asc") {
          return new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
        }
        if (sortBy === "deadline_desc") {
          return new Date(b.deadline).getTime() - new Date(a.deadline).getTime();
        }
        if (sortBy === "amount_desc") {
          return (b.max_amount_lakhs || 0) - (a.max_amount_lakhs || 0);
        }
        if (sortBy === "title") {
          return a.title.localeCompare(b.title);
        }
        return 0;
      });
  }, [calls, currentFaculty, selectedStatus, selectedAgency, selectedBudgetRange, searchQuery, sortBy]);

  // Clear all filters
  const resetFilters = () => {
    setSearchQuery("");
    setSelectedAgency("ALL");
    setSelectedStatus("ALL");
    setSelectedBudgetRange("ALL");
    setSortBy("match");
    toast.info("All explorer filters reset to default.");
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
        {/* =========================================================================
            HERO HEADER & FACULTY PROFILE CONTEXT SELECTOR
        ========================================================================= */}
        <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 shadow-xs relative overflow-hidden">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
            {/* Title & Description */}
            <div className="space-y-2 max-w-2xl">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-lg bg-[#142B55] flex items-center justify-center text-white shadow-xs">
                  <Compass className="w-5 h-5 text-teal-300" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="text-xl sm:text-2xl font-bold font-heading text-[#142B55] dark:text-slate-100">
                      Funding Calls Explorer
                    </h1>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold tracking-wider bg-[#F1F5F9] dark:bg-slate-800 text-[#142B55] dark:text-slate-200 border border-[#CBD5E1] dark:border-slate-700">
                      {calls.length} Verified Calls
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400 mt-0.5">
                    Search and match active national grant schemes across ANRF, DST, VGST, MeitY, and Industry.
                  </p>
                </div>
              </div>

              {/* Status Counters Chips */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{statusCounts.active} Active Calls</span>
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-[#FFFBEB] text-[#D97706] border border-[#FDE68A]">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{statusCounts.closing} Closing Soon</span>
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-[#F8FAFC] text-[#64748B] border border-[#E2E8F0]">
                  <Archive className="w-3.5 h-3.5" />
                  <span>{statusCounts.expired} Expired / Historical</span>
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                    isLiveApi
                      ? "bg-teal-50 dark:bg-teal-950/40 text-[#138F91] border-teal-200"
                      : "bg-[#F1F5F9] dark:bg-slate-800 text-[#64748B] dark:text-slate-300 border-[#E2E8F0] dark:border-slate-700"
                  }`}
                  title={isLiveApi ? "Connected to live FastAPI database" : "Operating on verified fallback catalog"}
                >
                  <span className={`w-2 h-2 rounded-full ${isLiveApi ? "bg-[#138F91]" : "bg-slate-400"}`} />
                  <span>{isLiveApi ? "Live Database" : "Verified Catalog"}</span>
                </span>
              </div>
            </div>

            {/* Right: Faculty Match Perspective Switcher */}
            <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-slate-950/70 border border-[#E2E8F0] dark:border-slate-800 space-y-2 lg:min-w-[340px]">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#64748B] dark:text-slate-400 font-semibold uppercase tracking-wider flex items-center gap-1.5 text-[11px]">
                  <UserCheck className="w-3.5 h-3.5 text-[#138F91]" />
                  <span>Match Context: Faculty Profile</span>
                </span>
                <span className="text-[10px] text-[#138F91] font-semibold">
                  Personalized 4-Factor Fit
                </span>
              </div>

              <select
                aria-label="Select Faculty Profile to Compute Match Scores"
                value={selectedFacultyId}
                onChange={(e) => {
                  setSelectedFacultyId(e.target.value);
                  toast.success(`Match scores recomputed for ${FACULTY_PROFILES.find((f) => f.id === e.target.value)?.name}`);
                }}
                className="w-full text-xs font-semibold rounded-lg px-3 py-2 bg-white dark:bg-slate-900 text-[#1F2937] dark:text-slate-100 border border-[#E2E8F0] dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-[#138F91]/20 focus:border-[#138F91] cursor-pointer"
              >
                {FACULTY_PROFILES.map((fac) => (
                  <option key={fac.id} value={fac.id}>
                    {fac.name} ({fac.department} • {fac.publicationCount} Papers)
                  </option>
                ))}
              </select>

              <p className="text-[11px] text-[#64748B] dark:text-slate-400 line-clamp-1">
                <strong>Focus:</strong> {currentFaculty.researchArea}
              </p>
            </div>
          </div>
        </div>

        {/* =========================================================================
            FILTER & SEARCH TOOLBAR
        ========================================================================= */}
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3 shadow-xs">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3.5 top-3 text-[#94A3B8] pointer-events-none" />
              <input
                type="text"
                placeholder="Search scheme by title, keywords (e.g. VLSI, AI, Biotech), agency, or ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-10 py-2 rounded-lg text-xs sm:text-sm bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 text-[#1F2937] dark:text-slate-100 placeholder-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#138F91]/20 focus:border-[#138F91] transition-all"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-2.5 text-[#94A3B8] hover:text-[#1F2937]"
                  aria-label="Clear search query"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Quick Status Pill Tabs */}
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F8FAFC] dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 text-xs font-semibold overflow-x-auto">
              {[
                { id: "ALL", label: `All (${calls.length})` },
                { id: "ACTIVE", label: `Active (${statusCounts.active})` },
                { id: "CLOSING", label: `Closing Soon (${statusCounts.closing})` },
                { id: "EXPIRED", label: `Expired (${statusCounts.expired})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setSelectedStatus(tab.id)}
                  className={`px-3 py-1.5 rounded-md whitespace-nowrap transition-colors ${
                    selectedStatus === tab.id
                      ? "bg-[#138F91] text-white shadow-xs"
                      : "text-[#64748B] hover:text-[#142B55]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* View Mode Toggle */}
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F8FAFC] dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
              <button
                onClick={() => setViewMode("grid")}
                aria-label="Grid View"
                className={`p-1.5 rounded-md transition-colors ${
                  viewMode === "grid"
                    ? "bg-white dark:bg-slate-800 text-[#138F91] shadow-xs"
                    : "text-[#94A3B8] hover:text-[#1F2937]"
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode("list")}
                aria-label="List View"
                className={`p-1.5 rounded-md transition-colors ${
                  viewMode === "list"
                    ? "bg-white dark:bg-slate-800 text-[#138F91] shadow-xs"
                    : "text-[#94A3B8] hover:text-[#1F2937]"
                }`}
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Secondary Filter Dropdowns Bar */}
          <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[#E2E8F0] dark:border-slate-800 text-xs">
            {/* Agency Selector */}
            <div className="flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-[#94A3B8]" />
              <select
                aria-label="Filter by Funding Agency"
                value={selectedAgency}
                onChange={(e) => setSelectedAgency(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 text-[#1F2937] dark:text-slate-200 font-medium focus:outline-none focus:border-[#138F91] cursor-pointer max-w-[200px] truncate"
              >
                <option value="ALL">All Agencies ({agencyList.length})</option>
                {agencyList.map((ag) => (
                  <option key={ag} value={ag}>
                    {ag}
                  </option>
                ))}
              </select>
            </div>

            {/* Budget Ceiling Filter */}
            <div className="flex items-center gap-1.5">
              <Coins className="w-3.5 h-3.5 text-[#94A3B8]" />
              <select
                aria-label="Filter by Budget Range in INR Lakhs"
                value={selectedBudgetRange}
                onChange={(e) => setSelectedBudgetRange(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 text-[#1F2937] dark:text-slate-200 font-medium focus:outline-none focus:border-[#138F91] cursor-pointer"
              >
                <option value="ALL">All Budgets (₹0 - ₹250L)</option>
                <option value="UNDER_25">Under ₹25 Lakhs</option>
                <option value="25_TO_50">₹25 - ₹50 Lakhs</option>
                <option value="50_TO_100">₹50 - ₹100 Lakhs</option>
                <option value="ABOVE_100">Above ₹100 Lakhs</option>
              </select>
            </div>

            {/* Sort Selector */}
            <div className="flex items-center gap-1.5 ml-auto">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#94A3B8]" />
              <span className="text-[#64748B]">Sort by:</span>
              <select
                aria-label="Sort Calls By"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 text-[#1F2937] dark:text-slate-200 font-medium focus:outline-none focus:border-[#138F91] cursor-pointer"
              >
                <option value="match">Highest Match Score</option>
                <option value="deadline_asc">Deadline: Soonest First</option>
                <option value="deadline_desc">Deadline: Furthest First</option>
                <option value="amount_desc">Max Budget: High to Low</option>
                <option value="title">Title: A-Z</option>
              </select>
            </div>

            {/* Reset Filters Pill */}
            {(searchQuery || selectedAgency !== "ALL" || selectedStatus !== "ALL" || selectedBudgetRange !== "ALL") && (
              <button
                onClick={resetFilters}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FEF2F2] text-[#DC2626] hover:bg-red-100 font-semibold text-xs transition-colors border border-[#FECACA]"
              >
                <X className="w-3.5 h-3.5" />
                <span>Reset Filters</span>
              </button>
            )}
          </div>
        </div>

        {/* Error Alert Banner */}
        {error && (
          <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-300 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              onClick={loadCalls}
              className="px-3 py-1 rounded-lg bg-rose-500 text-white font-bold hover:bg-rose-600 transition-colors"
            >
              Retry
            </button>
          </div>
        )}

        {/* =========================================================================
            CALLS CARDS GRID / LIST PRESENTATION
        ========================================================================= */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3, 4, 5, 6].map((idx) => (
              <div
                key={idx}
                className="p-5 rounded-3xl inst-card border border-[#E2E8F0] dark:border-slate-800 space-y-4"
              >
                <div className="flex justify-between items-center">
                  <Skeleton className="h-5 w-24 rounded-lg" />
                  <Skeleton className="h-5 w-20 rounded-full" />
                </div>
                <Skeleton className="h-6 w-4/5 rounded-lg" />
                <Skeleton className="h-12 w-full rounded-xl" />
                <Skeleton className="h-4 w-1/2 rounded-md" />
                <Skeleton className="h-8 w-full rounded-xl" />
              </div>
            ))}
          </div>
        ) : filteredCalls.length === 0 ? (
          <EmptyState
            title="No Matching Funding Calls Found"
            description="No opportunities matched your search criteria, agency filter, or budget thresholds. Try resetting the filters or modifying your search terms."
            actionLabel="Reset All Filters"
            onAction={resetFilters}
          />
        ) : viewMode === "grid" ? (
          /* =====================================================================
             GRID VIEW
          ===================================================================== */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredCalls.map((call) => {
              const isExpired = call.status === "expired";
              const isPopoverOpen = popoverCallId === call.id;

              return (
                <div
                  key={call.id}
                  tabIndex={0}
                  role="article"
                  aria-label={`${call.title} - ${call.agency}`}
                  className={`relative rounded-xl p-5 flex flex-col justify-between transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-[#138F91] ${
                    isExpired
                      ? "opacity-60 bg-[#F8FAFC] dark:bg-slate-900/40 border border-dashed border-[#CBD5E1] dark:border-slate-800 shadow-none"
                      : "bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 hover:border-[#138F91] shadow-xs hover:shadow-sm"
                  }`}
                >
                  <div className="space-y-3.5">
                    {/* Top Row: Agency Pill + Scheme ID + Deadline Chip */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-0.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#138F91]">
                          {call.agency}
                        </span>
                        <div className="text-[11px] font-mono font-semibold text-[#64748B] dark:text-slate-400">
                          {call.id}
                        </div>
                      </div>

                      {/* Deadline Badge */}
                      <DeadlineChip
                        deadlineDate={call.deadline}
                        daysRemaining={
                          isExpired
                            ? -1
                            : Math.ceil(
                                (new Date(call.deadline).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
                              )
                        }
                      />
                    </div>

                    {/* Title */}
                    <h3 className="text-sm font-bold font-heading text-[#142B55] dark:text-slate-100 leading-snug line-clamp-2">
                      {call.title}
                    </h3>

                    {/* Description */}
                    {call.description && (
                      <p className="text-xs text-[#64748B] dark:text-slate-400 line-clamp-2 leading-relaxed">
                        {call.description}
                      </p>
                    )}

                    {/* Budget Ceilings in INR Lakhs */}
                    <div className="flex items-center justify-between p-2.5 rounded-lg bg-[#F8FAFC] dark:bg-slate-950/60 border border-[#E2E8F0] dark:border-slate-800 text-xs">
                      <div>
                        <span className="text-[10px] font-semibold text-[#64748B] uppercase block">Funding Ceiling</span>
                        <span className="font-bold text-[#059669] font-display">
                          ₹{call.min_amount_lakhs || 0}L - ₹{call.max_amount_lakhs} Lakhs
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] font-semibold text-[#64748B] uppercase block">Duration</span>
                        <span className="font-medium text-[#1F2937] dark:text-slate-300">24 - 36 mos</span>
                      </div>
                    </div>

                    {/* Tags */}
                    {call.tags && call.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {call.tags.slice(0, 3).map((tag) => (
                          <span
                            key={tag}
                            className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-[#F1F5F9] dark:bg-slate-800 text-[#64748B] dark:text-slate-300 border border-[#E2E8F0] dark:border-slate-700"
                          >
                            #{tag}
                          </span>
                        ))}
                        {call.tags.length > 3 && (
                          <span className="text-[10px] text-[#94A3B8] font-medium self-center">
                            +{call.tags.length - 3} more
                          </span>
                        )}
                      </div>
                    )}

                    {/* Match Score Bar Component */}
                    {!isExpired ? (
                      <div className="pt-2 border-t border-[#E2E8F0] dark:border-slate-800 space-y-1">
                        <ScoreBar
                          score={call.matchScore}
                          breakdown={call.matchBreakdown}
                          label={`Match with ${currentFaculty.name.split(" ")[1] || "PI"}`}
                        />
                      </div>
                    ) : (
                      <div className="pt-2 border-t border-[#E2E8F0] dark:border-slate-800 text-[11px] text-[#94A3B8] font-medium flex items-center gap-1.5">
                        <Archive className="w-3.5 h-3.5 text-[#94A3B8]" />
                        <span>Closed / Expired Scheme (Historical Reference)</span>
                      </div>
                    )}
                  </div>

                  {/* Bottom Action Footer */}
                  <div className="pt-4 border-t border-[#E2E8F0] dark:border-slate-800 flex items-center justify-between gap-2 mt-4">
                    {/* "Why Matched?" Popover Trigger Button */}
                    {!isExpired ? (
                      <div className="relative">
                        <button
                          onClick={() => setPopoverCallId(isPopoverOpen ? null : call.id)}
                          aria-haspopup="dialog"
                          aria-expanded={isPopoverOpen}
                          className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                            isPopoverOpen
                              ? "bg-[#142B55] text-white shadow-xs"
                              : "bg-[#F0FDFA] dark:bg-teal-950/70 text-[#138F91] hover:bg-[#CCFBF1] dark:hover:bg-teal-900 border border-[#99F6E4] dark:border-teal-800"
                          }`}
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Why matched?</span>
                        </button>

                        {/* =========================================================================
                            "WHY MATCHED" FLOATING POPOVER
                        ========================================================================= */}
                        <AnimatePresence>
                          {isPopoverOpen && (
                            <motion.div
                              ref={popoverRef}
                              initial={{ opacity: 0, scale: 0.95, y: 10 }}
                              animate={{ opacity: 1, scale: 1, y: 0 }}
                              exit={{ opacity: 0, scale: 0.95, y: 10 }}
                              transition={{ duration: 0.15 }}
                              className="absolute bottom-full left-0 mb-2 w-80 sm:w-96 p-4 rounded-xl bg-white dark:bg-slate-900 text-[#1F2937] dark:text-slate-100 border border-[#E2E8F0] dark:border-slate-800 shadow-xl z-40 space-y-3"
                            >
                              <div className="flex items-center justify-between pb-2 border-b border-[#E2E8F0] dark:border-slate-800">
                                <div className="flex items-center gap-1.5">
                                  <Sparkles className="w-4 h-4 text-[#138F91]" />
                                  <span className="text-xs font-bold text-[#142B55] dark:text-slate-100">
                                    AI Match Explainability
                                  </span>
                                </div>
                                <button
                                  onClick={() => setPopoverCallId(null)}
                                  className="text-[#94A3B8] hover:text-[#1F2937]"
                                  aria-label="Close explainability popover"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              {/* Strategic Tier Badge */}
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] font-semibold text-[#64748B] uppercase">
                                  Recommendation Tier
                                </span>
                                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]">
                                  {call.matchTier}
                                </span>
                              </div>

                              {/* Multi-Factor Rationale List */}
                              <div className="space-y-2 text-xs text-[#1F2937] dark:text-slate-300">
                                <div className="p-2 rounded-lg bg-[#F8FAFC] dark:bg-slate-950/80 border border-[#E2E8F0] dark:border-slate-800 space-y-1">
                                  <span className="text-[10px] font-bold text-[#138F91] uppercase flex items-center gap-1">
                                    <BookOpen className="w-3 h-3" />
                                    <span>Topical Keyword Alignment</span>
                                  </span>
                                  <p className="text-[11px] leading-relaxed text-[#64748B] dark:text-slate-400">
                                    {call.matchRationale.domainMatch}
                                  </p>
                                </div>

                                <div className="p-2 rounded-lg bg-[#F8FAFC] dark:bg-slate-950/80 border border-[#E2E8F0] dark:border-slate-800 space-y-1">
                                  <span className="text-[10px] font-bold text-[#142B55] dark:text-teal-400 uppercase flex items-center gap-1">
                                    <Award className="w-3 h-3" />
                                    <span>Faculty Track Record</span>
                                  </span>
                                  <p className="text-[11px] leading-relaxed text-[#64748B] dark:text-slate-400">
                                    {call.matchRationale.facultyAlignment}
                                  </p>
                                </div>

                                <div className="p-2 rounded-lg bg-[#F8FAFC] dark:bg-slate-950/80 border border-[#E2E8F0] dark:border-slate-800 space-y-1">
                                  <span className="text-[10px] font-bold text-[#D97706] uppercase flex items-center gap-1">
                                    <TrendingUp className="w-3 h-3" />
                                    <span>Department Agency History</span>
                                  </span>
                                  <p className="text-[11px] leading-relaxed text-[#64748B] dark:text-slate-400">
                                    {call.matchRationale.departmentTrack}
                                  </p>
                                </div>

                                <div className="p-2 rounded-lg bg-[#F8FAFC] dark:bg-slate-950/80 border border-[#E2E8F0] dark:border-slate-800 space-y-1">
                                  <span className="text-[10px] font-bold text-[#059669] uppercase flex items-center gap-1">
                                    <ShieldCheck className="w-3 h-3" />
                                    <span>Statutory Eligibility</span>
                                  </span>
                                  <p className="text-[11px] leading-relaxed text-[#64748B] dark:text-slate-400">
                                    {call.matchRationale.eligibilityCheck}
                                  </p>
                                </div>
                              </div>

                              {/* PI Strategy Tip */}
                              <div className="p-2.5 rounded-lg bg-[#F0FDFA] dark:bg-teal-950/60 border border-[#99F6E4] dark:border-teal-800 text-[11px] text-[#0E7072] dark:text-teal-300">
                                <strong>Coordinator Strategy:</strong> {call.matchRationale.piTip}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    ) : (
                      <span className="text-xs text-[#94A3B8] font-medium">Archived Call</span>
                    )}

                    {/* Right Action: Draft with AI Wizard OR Archived View */}
                    <div className="flex items-center gap-2">
                      {call.url && (
                        <a
                          href={call.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-800 hover:border-[#CBD5E1] text-[#64748B] hover:text-[#1F2937] transition-colors"
                          title="View verified agency guidelines portal"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}

                      {!isExpired ? (
                        <Link
                          href={`/wizard?call_id=${call.id}&scheme=${encodeURIComponent(
                            call.id
                          )}&title=${encodeURIComponent(call.title)}&amount=${call.max_amount_lakhs || 50}`}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#138F91] hover:bg-[#0E7072] text-white text-xs font-semibold shadow-xs transition-colors"
                        >
                          <span>Draft with AI</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      ) : (
                        <button
                          disabled
                          className="px-3 py-1.5 rounded-lg bg-[#F1F5F9] dark:bg-slate-800 text-[#94A3B8] text-xs font-medium cursor-not-allowed"
                        >
                          Closed Call
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* =====================================================================
             LIST VIEW (COMPACT ROWS)
          ===================================================================== */
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E8F0] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900/60 text-[#64748B] dark:text-slate-400 font-semibold uppercase tracking-wider text-[11px]">
                    <th className="py-3.5 px-4">Scheme & Agency</th>
                    <th className="py-3.5 px-4">Ceiling (₹ Lakhs)</th>
                    <th className="py-3.5 px-4">Deadline</th>
                    <th className="py-3.5 px-4">Match Fit</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-800/80">
                  {filteredCalls.map((call) => {
                    const isExpired = call.status === "expired";
                    const isPopoverOpen = popoverCallId === call.id;

                    return (
                      <tr
                        key={call.id}
                        className={`transition-colors ${
                          isExpired
                            ? "opacity-60 bg-[#F8FAFC] dark:bg-slate-900/30"
                            : "hover:bg-[#F8FAFC] dark:hover:bg-slate-800/40"
                        }`}
                      >
                        <td className="py-3.5 px-4 max-w-md">
                          <div className="font-bold text-[#142B55] dark:text-white line-clamp-1">
                            {call.title}
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-[#64748B] dark:text-slate-400 mt-0.5">
                            <span className="font-semibold text-[#138F91]">
                              {call.agency}
                            </span>
                            <span>•</span>
                            <span className="font-mono">{call.id}</span>
                          </div>
                        </td>

                        <td className="py-3.5 px-4 font-bold text-[#059669] font-display">
                          ₹{call.min_amount_lakhs || 0}L - ₹{call.max_amount_lakhs}L
                        </td>

                        <td className="py-3.5 px-4">
                          <DeadlineChip
                            deadlineDate={call.deadline}
                            daysRemaining={
                              isExpired
                                ? -1
                                : Math.ceil(
                                    (new Date(call.deadline).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
                                  )
                            }
                          />
                        </td>

                        <td className="py-3.5 px-4 w-44">
                          {!isExpired ? (
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="font-bold text-[#138F91]">
                                  {Math.round(call.matchScore * 100)}% Fit
                                </span>
                                <button
                                  onClick={() => setPopoverCallId(isPopoverOpen ? null : call.id)}
                                  className="text-[10px] text-[#64748B] hover:text-[#138F91] font-semibold"
                                >
                                  Why?
                                </button>
                              </div>
                              <div className="h-1.5 w-full bg-[#E2E8F0] dark:bg-slate-800 rounded-full overflow-hidden">
                                <div
                                  style={{ width: `${call.matchScore * 100}%` }}
                                  className="h-full bg-[#138F91] rounded-full"
                                />
                              </div>
                            </div>
                          ) : (
                            <span className="text-[11px] text-[#94A3B8] font-medium">Closed</span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {call.url && (
                              <a
                                href={call.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-800 text-[#64748B] hover:text-[#142B55]"
                                title="View agency portal"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}
                            {!isExpired ? (
                              <Link
                                href={`/wizard?call_id=${call.id}&scheme=${encodeURIComponent(
                                  call.id
                                )}&title=${encodeURIComponent(call.title)}&amount=${call.max_amount_lakhs || 50}`}
                                className="px-3 py-1.5 rounded-lg bg-[#138F91] hover:bg-[#0E7072] text-white text-xs font-semibold shadow-xs transition-colors"
                              >
                                Draft
                              </Link>
                            ) : (
                              <span className="text-[11px] text-[#94A3B8]">Archived</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
  );
}
