"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { PageHeader } from "@/components/ui/PageHeader";
import {
  UserCheck,
  Search,
  Sparkles,
  BookOpen,
  Award,
  TrendingUp,
  ExternalLink,
  RefreshCw,
  SlidersHorizontal,
  ChevronRight,
  ChevronDown,
  Building2,
  Mail,
  FileText,
  Clock,
  CheckCircle2,
  AlertCircle,
  Tag,
  Coins,
  ArrowUpRight,
  Filter,
  Check,
  X,
  Keyboard,
  Compass,
  GraduationCap,
  Layers,
  Flame,
  Info,
} from "lucide-react";
import {
  FacultyDossier,
  FacultyDirectoryItem,
  FacultyPublicationItem,
  WordCloudItem,
  MatchedFundingCallItem,
  fetchFacultyDossier,
  fetchFacultyDirectory,
} from "@/lib/facultyApi";
import { useToast } from "@/lib/toast";

const POPULAR_RESEARCHERS = [
  { id: "fac_satyadhyan-chickerur", name: "Dr. Satyadhyan Chickerur", dept: "CSE", highlight: "AI & Distributed Systems" },
  { id: "fac_uma-mudengudi", name: "Dr. Uma Mudengudi", dept: "CSE", highlight: "Computer Vision & Mining" },
  { id: "fac_saroja-siddamal", name: "Dr. Saroja Siddamal", dept: "ECE", highlight: "MATOMAC LPWAN ASIC" },
  { id: "fac_uday-kulkarni", name: "Dr. Uday Kulkarni", dept: "CSE", highlight: "105 Scopus Publications" },
  { id: "fac_n-r-banapurmath", name: "Dr. N R Banapurmath", dept: "ME", highlight: "6 Sanctioned Grants" },
];

const DEPARTMENTS = ["All", "CSE", "ECE", "ME", "BT", "CIVIL", "EEE", "PHYS", "CHEM"];

function FacultyProfileContent() {
  const searchParams = useSearchParams();
  const initialFacultyId = searchParams?.get("id") || "fac_satyadhyan-chickerur";
  const { toast } = useToast();

  // State
  const [selectedFacultyId, setSelectedFacultyId] = useState<string>(initialFacultyId);
  const [dossier, setDossier] = useState<FacultyDossier | null>(null);
  const [isLive, setIsLive] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Directory / Search switcher
  const [directory, setDirectory] = useState<FacultyDirectoryItem[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedDept, setSelectedDept] = useState<string>("All");
  const [isSearchOpen, setIsSearchOpen] = useState<boolean>(false);
  const [directoryLoading, setDirectoryLoading] = useState<boolean>(false);

  // Interactive filters
  const [activeTab, setActiveTab] = useState<"overview" | "publications" | "grants" | "matched">("overview");
  const [activeKeywordFilter, setActiveKeywordFilter] = useState<string | null>(null);
  const [selectedQuartile, setSelectedQuartile] = useState<string>("All");
  const [publicationSearch, setPublicationSearch] = useState<string>("");
  const [sortBy, setSortBy] = useState<"year_desc" | "sjr_desc" | "title_asc">("year_desc");
  const [showShortcutsModal, setShowShortcutsModal] = useState<boolean>(false);

  // Load Directory for Search Switcher
  const loadDirectory = useCallback(async (dept: string, query: string) => {
    setDirectoryLoading(true);
    try {
      const res = await fetchFacultyDirectory(dept, query, 50);
      setDirectory(res.data.faculty);
    } catch {
      // handled inside API client
    } finally {
      setDirectoryLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDirectory(selectedDept, searchQuery);
  }, [selectedDept, searchQuery, loadDirectory]);

  // Load Faculty Dossier
  const loadDossier = useCallback(
    async (facId: string, nocache: boolean = false) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchFacultyDossier(facId, nocache);
        setDossier(res.data);
        setIsLive(res.isLive);
        if (nocache) {
          toast.success(
            "Dossier Synchronized",
            `Refreshed real-time records for ${res.data.name}.`
          );
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Failed to load faculty profile";
        setError(msg);
        toast.warning(
          "Connection Alert",
          "Could not retrieve live data. Switched to offline verified snapshot."
        );
      } finally {
        setLoading(false);
      }
    },
    [toast]
  );

  useEffect(() => {
    if (selectedFacultyId) {
      loadDossier(selectedFacultyId);
      setActiveKeywordFilter(null);
      setPublicationSearch("");
      setSelectedQuartile("All");
    }
  }, [selectedFacultyId, loadDossier]);

  // Global Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        if (e.key === "Escape") {
          setIsSearchOpen(false);
          (e.target as HTMLElement).blur();
        }
        return;
      }

      if (e.key === "/" || (e.ctrlKey && e.key === "k")) {
        e.preventDefault();
        setIsSearchOpen(true);
      } else if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        if (selectedFacultyId) loadDossier(selectedFacultyId, true);
      } else if (e.key === "1") {
        setActiveTab("overview");
      } else if (e.key === "2") {
        setActiveTab("publications");
      } else if (e.key === "3") {
        setActiveTab("grants");
      } else if (e.key === "4") {
        setActiveTab("matched");
      } else if (e.key === "Escape") {
        setIsSearchOpen(false);
        setActiveKeywordFilter(null);
        setShowShortcutsModal(false);
      } else if (e.key === "?") {
        setShowShortcutsModal((prev) => !prev);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedFacultyId, loadDossier]);

  // Filtered & Sorted Publications
  const filteredPublications = useMemo(() => {
    if (!dossier?.publications) return [];
    let list = [...dossier.publications];

    // Keyword filter from Word Cloud
    if (activeKeywordFilter) {
      const kw = activeKeywordFilter.toLowerCase();
      list = list.filter((p) => {
        const inAreas = p.technology_areas.some((ta) => ta.toLowerCase().includes(kw));
        const inTitle = p.title.toLowerCase().includes(kw);
        return inAreas || inTitle;
      });
    }

    // Quartile filter
    if (selectedQuartile !== "All") {
      if (selectedQuartile === "Unranked") {
        list = list.filter((p) => !p.q_rank);
      } else {
        list = list.filter((p) => p.q_rank?.toUpperCase().includes(selectedQuartile));
      }
    }

    // Search query within publications
    if (publicationSearch.trim()) {
      const q = publicationSearch.toLowerCase();
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.source?.toLowerCase().includes(q) ||
          p.doi?.toLowerCase().includes(q) ||
          p.technology_areas.some((t) => t.toLowerCase().includes(q))
      );
    }

    // Sort
    if (sortBy === "year_desc") {
      list.sort((a, b) => (b.year || 0) - (a.year || 0));
    } else if (sortBy === "sjr_desc") {
      list.sort((a, b) => (b.sjr || 0) - (a.sjr || 0));
    } else if (sortBy === "title_asc") {
      list.sort((a, b) => a.title.localeCompare(b.title));
    }

    return list;
  }, [dossier?.publications, activeKeywordFilter, selectedQuartile, publicationSearch, sortBy]);

  // Filtered Matched Calls
  const filteredMatchedCalls = useMemo(() => {
    if (!dossier?.matched_calls) return [];
    if (!activeKeywordFilter) return dossier.matched_calls;

    const kw = activeKeywordFilter.toLowerCase();
    return dossier.matched_calls.filter(
      (c) =>
        c.title.toLowerCase().includes(kw) ||
        c.tags.some((t) => t.toLowerCase().includes(kw)) ||
        c.match_reasons.some((r) => r.toLowerCase().includes(kw))
    );
  }, [dossier?.matched_calls, activeKeywordFilter]);

  // Max weight in word cloud for scaling
  const maxWordWeight = useMemo(() => {
    if (!dossier?.word_cloud?.length) return 1;
    return Math.max(...dossier.word_cloud.map((w) => w.weight), 1);
  }, [dossier?.word_cloud]);

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        icon={<GraduationCap className="w-5 h-5 text-[#138F91]" />}
        title="Faculty Research Dossier"
        description="Verified Scopus/WoS indexed bibliometrics, historical grants in INR Lakhs, and ML-matched funding calls."
        isLive={isLive}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => selectedFacultyId && loadDossier(selectedFacultyId, true)}
              disabled={loading}
              title="Refresh Dossier"
              aria-label="Refresh Dossier"
              className="p-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#F8FAFC] text-[#64748B] disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-[#138F91]" : ""}`} />
            </button>
            <button
              onClick={() => setIsSearchOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#138F91] hover:bg-[#0F7476] text-white text-xs font-semibold shadow-xs transition-all"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Switch Researcher</span>
              <kbd className="hidden sm:inline-block px-1 py-0.2 text-[10px] bg-white/20 rounded text-white ml-1">
                /
              </kbd>
            </button>
          </div>
        }
      />

      {/* Quick Select Popular Researchers */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-thin">
        <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 whitespace-nowrap uppercase tracking-wider flex items-center gap-1">
          <Flame className="w-3.5 h-3.5 text-amber-500" />
          Featured PIs:
        </span>
        {POPULAR_RESEARCHERS.map((rec) => {
          const isActive = selectedFacultyId === rec.id;
          return (
            <button
              key={rec.id}
              onClick={() => setSelectedFacultyId(rec.id)}
              className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-all border ${
                isActive
                  ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                  : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500"
              }`}
            >
              <span>{rec.name}</span>
              <span
                className={`ml-1.5 px-1.5 py-0.2 rounded text-[10px] ${
                  isActive ? "bg-indigo-700 text-indigo-100" : "bg-slate-100 dark:bg-slate-800 text-slate-500"
                }`}
              >
                {rec.dept}
              </span>
            </button>
          );
        })}
      </div>

      {/* Error State */}
      {error && (
        <div className="p-4 rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 flex items-start justify-between gap-3 text-red-700 dark:text-red-300">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 mt-0.5 flex-shrink-0 text-red-600" />
            <div>
              <p className="font-semibold text-sm">Failed to retrieve research dossier</p>
              <p className="text-xs mt-0.5 opacity-90">{error}</p>
            </div>
          </div>
          <button
            onClick={() => loadDossier(selectedFacultyId, true)}
            className="px-3 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-medium transition-colors"
          >
            Retry
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && (
        <div className="space-y-6 animate-pulse">
          <div className="h-44 rounded-2xl bg-slate-200 dark:bg-slate-800" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-28 rounded-xl bg-slate-200 dark:bg-slate-800" />
            ))}
          </div>
          <div className="h-56 rounded-2xl bg-slate-200 dark:bg-slate-800" />
        </div>
      )}

      {/* Main Content Area */}
      {!loading && dossier && (
        <div className="space-y-6">
          {/* Researcher Hero Card */}
          <div className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm p-6 md:p-8">
            <div className="absolute top-0 right-0 w-80 h-80 bg-gradient-to-bl from-indigo-500/10 via-purple-500/5 to-transparent rounded-full blur-2xl pointer-events-none" />

            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative z-10">
              <div className="flex items-start gap-4 md:gap-6">
                {/* Monogram Avatar */}
                <div className="w-16 h-16 md:w-20 md:h-20 rounded-2xl bg-gradient-to-tr from-indigo-600 to-purple-600 text-white flex items-center justify-center font-bold text-2xl md:text-3xl shadow-md border-2 border-white dark:border-slate-800">
                  {dossier.name
                    .split(" ")
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join("")}
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-xl md:text-2xl font-bold text-slate-900 dark:text-white">
                      {dossier.name}
                    </h2>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                      {dossier.dept_id || "Dept"}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> Scopus Verified
                    </span>
                  </div>

                  <p className="text-xs md:text-sm text-slate-600 dark:text-slate-300 font-medium">
                    {dossier.designation || "Faculty Researcher & Project Lead"}
                  </p>

                  <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400 flex-wrap pt-1">
                    <span className="flex items-center gap-1">
                      <Building2 className="w-3.5 h-3.5 text-slate-400" />
                      {dossier.dept_name || "KLE Technological University"}
                    </span>
                    {dossier.email && (
                      <a
                        href={`mailto:${dossier.email}`}
                        className="flex items-center gap-1 text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        {dossier.email}
                      </a>
                    )}
                    <span className="flex items-center gap-1 text-slate-400">
                      ID: <code className="text-[11px] font-mono">{dossier.faculty_id}</code>
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2.5 self-stretch md:self-auto flex-wrap">
                <Link
                  href={`/wizard?faculty_id=${encodeURIComponent(dossier.faculty_id)}`}
                  className="flex-1 md:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white text-xs md:text-sm font-semibold shadow-md transition-all hover:scale-[1.02]"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Draft Proposal</span>
                </Link>

                <button
                  onClick={() => {
                    navigator.clipboard.writeText(window.location.href);
                    toast.success(
                      "Link Copied",
                      `Profile URL for ${dossier.name} copied to clipboard.`
                    );
                  }}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-medium transition-colors"
                  title="Share Profile Link"
                >
                  Share
                </button>
              </div>
            </div>
          </div>

          {/* Hero KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* KPI 1: Sanctioned Outlay */}
            <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm relative overflow-hidden group">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider">
                <span className="flex items-center gap-1.5" title="Total INR Lakhs awarded across verified institutional projects as PI or Co-PI.">
                  <span>Sanctioned Outlay</span>
                  <Info className="w-3 h-3 text-slate-400 opacity-60 group-hover:opacity-100 transition-opacity" />
                </span>
                <Coins className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="mt-2 text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                ₹{dossier.total_sanctioned_lakhs.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                <span className="text-sm font-semibold text-slate-500 ml-1">L</span>
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  {dossier.pi_grants_count} PI
                </span>
                <span>•</span>
                <span>{dossier.copi_grants_count} Co-PI Roles</span>
              </div>
            </div>

            {/* KPI 2: Success Rate */}
            <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm relative overflow-hidden group">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider">
                <span className="flex items-center gap-1.5" title="Ratio of awarded to submitted proposals; displays N/A when historical rejected/submitted counts were not systematically tracked.">
                  <span>Success / Win Rate</span>
                  <Info className="w-3 h-3 text-slate-400 opacity-60 group-hover:opacity-100 transition-opacity" />
                </span>
                <TrendingUp className="w-4 h-4 text-indigo-500" />
              </div>
              <div className="mt-2 text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                {dossier.success_rate_percent !== null && dossier.success_rate_percent !== undefined
                  ? `${dossier.success_rate_percent.toFixed(1)}%`
                  : "N/A"}
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                {dossier.success_rate_percent !== null && dossier.success_rate_percent !== undefined ? (
                  <span>Awarded proposal win percentage</span>
                ) : dossier.total_grants_count === 0 ? (
                  <span className="text-slate-400 italic">No grant applications on record</span>
                ) : (
                  <span className="text-slate-400 italic" title="Historical university spreadsheets only recorded sanctioned awards; rejected proposals were not tracked.">
                    Application history untracked
                  </span>
                )}
              </div>
            </div>

            {/* KPI 3: Grants Portfolio */}
            <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm relative overflow-hidden group">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider">
                <span className="flex items-center gap-1.5" title="Total count of verified projects (PI and Co-PI roles).">
                  <span>Grant Awards</span>
                  <Info className="w-3 h-3 text-slate-400 opacity-60 group-hover:opacity-100 transition-opacity" />
                </span>
                <Award className="w-4 h-4 text-amber-500" />
              </div>
              <div className="mt-2 text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                {dossier.total_grants_count}
                <span className="text-sm font-semibold text-slate-500 ml-1">Projects</span>
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <span className="text-indigo-600 dark:text-indigo-400 font-semibold">{dossier.active_grants_count} Active</span>
                <span>•</span>
                <span>{dossier.completed_grants_count} Completed</span>
              </div>
            </div>

            {/* KPI 4: Publications Volume */}
            <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm relative overflow-hidden group">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider">
                <span className="flex items-center gap-1.5" title="Peer-reviewed publications indexed in Scopus/Web of Science.">
                  <span>Indexed Articles</span>
                  <Info className="w-3 h-3 text-slate-400 opacity-60 group-hover:opacity-100 transition-opacity" />
                </span>
                <BookOpen className="w-4 h-4 text-purple-500" />
              </div>
              <div className="mt-2 text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                {dossier.total_publications_count}
                <span className="text-sm font-semibold text-slate-500 ml-1">Scopus/WoS</span>
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <span className="text-purple-600 dark:text-purple-400 font-semibold">
                  Q1: {dossier.quartiles.q1}
                </span>
                <span>•</span>
                <span>Avg SJR: {dossier.avg_sjr || "N/A"}</span>
              </div>
            </div>
          </div>

          {/* Interactive Word Cloud Card */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Tag className="w-4 h-4 text-indigo-500" />
                  Research Domain & Expertise Word-Cloud
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Extracted from publication technology areas and funded project titles. Click any keyword to filter articles and highlight matched calls.
                </p>
              </div>

              {activeKeywordFilter && (
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 text-xs font-semibold">
                  <span>Filtered by: &ldquo;{activeKeywordFilter}&rdquo;</span>
                  <button
                    onClick={() => setActiveKeywordFilter(null)}
                    className="p-0.5 hover:bg-indigo-200 dark:hover:bg-indigo-800 rounded-full transition-colors"
                    title="Clear filter"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>

            {dossier.word_cloud.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-xs italic">
                No publication technology areas found for this researcher.
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-2.5 py-4 px-2 min-h-[140px] rounded-xl bg-slate-50/70 dark:bg-slate-950/50 border border-slate-100 dark:border-slate-800/80">
                {dossier.word_cloud.map((item, idx) => {
                  const isSelected = activeKeywordFilter === item.text;
                  const ratio = item.weight / maxWordWeight;

                  // Scale text sizing
                  let sizeClass = "text-xs";
                  if (ratio > 0.8) sizeClass = "text-lg md:text-xl font-bold";
                  else if (ratio > 0.5) sizeClass = "text-sm md:text-base font-semibold";
                  else if (ratio > 0.3) sizeClass = "text-xs md:text-sm font-medium";

                  // Color gradient
                  const colors = [
                    "hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-400",
                    "hover:border-purple-400 hover:text-purple-600 dark:hover:text-purple-400",
                    "hover:border-emerald-400 hover:text-emerald-600 dark:hover:text-emerald-400",
                    "hover:border-cyan-400 hover:text-cyan-600 dark:hover:text-cyan-400",
                  ];
                  const hoverColor = colors[idx % colors.length];

                  return (
                    <button
                      key={item.text}
                      onClick={() =>
                        setActiveKeywordFilter(isSelected ? null : item.text)
                      }
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full transition-all border ${
                        isSelected
                          ? "bg-indigo-600 text-white border-indigo-600 shadow-md scale-105"
                          : `bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 ${hoverColor} hover:scale-105`
                      } ${sizeClass}`}
                    >
                      <span>{item.text}</span>
                      <span
                        className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                          isSelected
                            ? "bg-indigo-700 text-indigo-100"
                            : "bg-slate-100 dark:bg-slate-800 text-slate-500"
                        }`}
                      >
                        {item.weight}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Tab Navigation */}
          <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 overflow-x-auto">
            <button
              onClick={() => setActiveTab("overview")}
              className={`px-4 py-2.5 text-xs md:text-sm font-semibold whitespace-nowrap border-b-2 transition-all flex items-center gap-2 ${
                activeTab === "overview"
                  ? "border-indigo-600 text-indigo-600 dark:text-indigo-400"
                  : "border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
              }`}
            >
              <Compass className="w-4 h-4" />
              <span>Dossier Overview</span>
            </button>

            <button
              onClick={() => setActiveTab("matched")}
              className={`px-4 py-2.5 text-xs md:text-sm font-semibold whitespace-nowrap border-b-2 transition-all flex items-center gap-2 ${
                activeTab === "matched"
                  ? "border-indigo-600 text-indigo-600 dark:text-indigo-400"
                  : "border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>Matched Funding Calls</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-bold">
                {dossier.matched_calls.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab("publications")}
              className={`px-4 py-2.5 text-xs md:text-sm font-semibold whitespace-nowrap border-b-2 transition-all flex items-center gap-2 ${
                activeTab === "publications"
                  ? "border-indigo-600 text-indigo-600 dark:text-indigo-400"
                  : "border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
              }`}
            >
              <BookOpen className="w-4 h-4" />
              <span>Publications ({dossier.total_publications_count})</span>
            </button>

            <button
              onClick={() => setActiveTab("grants")}
              className={`px-4 py-2.5 text-xs md:text-sm font-semibold whitespace-nowrap border-b-2 transition-all flex items-center gap-2 ${
                activeTab === "grants"
                  ? "border-indigo-600 text-indigo-600 dark:text-indigo-400"
                  : "border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
              }`}
            >
              <Award className="w-4 h-4" />
              <span>Grant History ({dossier.total_grants_count})</span>
            </button>
          </div>

          {/* TAB 1: OVERVIEW */}
          {activeTab === "overview" && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Left Column: Top Matched Call Preview */}
              <div className="lg:col-span-2 space-y-6">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-indigo-500" />
                      Priority Matched Opportunities
                    </h3>
                    <button
                      onClick={() => setActiveTab("matched")}
                      className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline font-semibold flex items-center gap-1"
                    >
                      <span>View All ({dossier.matched_calls.length})</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="space-y-3">
                    {dossier.matched_calls.slice(0, 3).map((call) => (
                      <div
                        key={call.id}
                        className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 hover:border-indigo-300 dark:hover:border-indigo-700 transition-all flex flex-col md:flex-row md:items-center justify-between gap-4"
                      >
                        <div className="space-y-1.5 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300">
                              {call.match_score}% Match
                            </span>
                            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                              {call.agency}
                            </span>
                          </div>
                          <h4 className="text-sm font-bold text-slate-900 dark:text-white hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                            {call.title}
                          </h4>
                          <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
                            <span>
                              Ceiling:{" "}
                              <strong className="text-slate-700 dark:text-slate-200">
                                ₹{call.max_amount_lakhs || "N/A"} Lakhs
                              </strong>
                            </span>
                            <span>•</span>
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3 text-amber-500" />
                              {call.days_remaining} days left ({call.deadline})
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <Link
                            href={`/wizard?faculty_id=${encodeURIComponent(
                              dossier.faculty_id
                            )}&call_id=${encodeURIComponent(call.id)}`}
                            className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 shadow-sm"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Apply</span>
                          </Link>
                          <a
                            href={call.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            title="Official Portal"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Recent Grants Highlights */}
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <Award className="w-4 h-4 text-amber-500" />
                      Sanctioned Research Grants
                    </h3>
                    <button
                      onClick={() => setActiveTab("grants")}
                      className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline font-semibold flex items-center gap-1"
                    >
                      <span>View All ({dossier.grants.length})</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {dossier.grants.length === 0 ? (
                    <div className="p-6 text-center text-slate-400 text-xs italic">
                      No historical grant records indexed yet.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {dossier.grants.slice(0, 3).map((grant) => (
                        <div
                          key={grant.project_id}
                          className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300">
                                {grant.role}
                              </span>
                              <span className="text-xs font-semibold text-slate-500">
                                {grant.agency_name}
                              </span>
                              <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                                {grant.academic_year || "Historical"}
                              </span>
                            </div>
                            <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                              {grant.title}
                            </h4>
                          </div>

                          <div className="text-right sm:flex-shrink-0">
                            <div className="text-base font-bold text-slate-900 dark:text-white">
                              ₹{grant.sanctioned_lakhs?.toFixed(2) || "0.00"}L
                            </div>
                            <span
                              className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
                                grant.status === "In Progress" || grant.status === "Sanctioned"
                                  ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                                  : "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                              }`}
                            >
                              {grant.status}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Bibliometrics & Quartiles */}
              <div className="space-y-6">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm p-6 space-y-4">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-purple-500" />
                    Quartile Distribution (SJR/Scopus)
                  </h3>

                  <div className="space-y-3">
                    {[
                      { label: "Q1 - Top 25% Impact", count: dossier.quartiles.q1, color: "bg-emerald-500" },
                      { label: "Q2 - High Impact", count: dossier.quartiles.q2, color: "bg-blue-500" },
                      { label: "Q3 - Moderate Impact", count: dossier.quartiles.q3, color: "bg-amber-500" },
                      { label: "Q4 - Foundation Venues", count: dossier.quartiles.q4, color: "bg-slate-400" },
                      { label: "Other / Unranked", count: dossier.quartiles.unranked, color: "bg-slate-300 dark:bg-slate-700" },
                    ].map((item) => {
                      const total = dossier.total_publications_count || 1;
                      const pct = Math.round((item.count / total) * 100);
                      return (
                        <div key={item.label} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-slate-600 dark:text-slate-300">
                              {item.label}
                            </span>
                            <span className="font-mono font-bold text-slate-900 dark:text-white">
                              {item.count}{" "}
                              <span className="text-[10px] text-slate-400 font-normal">
                                ({pct}%)
                              </span>
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${item.color} transition-all duration-500`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                    <span className="text-slate-500">Average SJR Metric</span>
                    <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                      {dossier.avg_sjr > 0 ? `${dossier.avg_sjr} SJR` : "Uncalculated"}
                    </span>
                  </div>
                </div>

                {/* Institutional Standing */}
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm p-6 space-y-3">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    Institutional Governance
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    This profile is automatically reconciled against University ERP and Scopus registries.
                  </p>
                  <ul className="text-xs space-y-2 text-slate-600 dark:text-slate-300">
                    <li className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      <span>Direct eligibility for DST & MeitY grants</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      <span>Statutory UC compliance record maintained</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      <span>Automated publication deduplication verified</span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: MATCHED FUNDING CALLS */}
          {activeTab === "matched" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-indigo-500" />
                    ML-Matched Funding Opportunities
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Scored using semantic similarity to {dossier.name}&apos;s research portfolio, department mandate, and historical agency grants.
                  </p>
                </div>
              </div>

              {filteredMatchedCalls.length === 0 ? (
                <div className="p-12 text-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
                  <Compass className="w-8 h-8 text-slate-400 mx-auto" />
                  <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                    No matching calls for active keyword &ldquo;{activeKeywordFilter}&rdquo;
                  </p>
                  <button
                    onClick={() => setActiveKeywordFilter(null)}
                    className="px-4 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold"
                  >
                    Clear Filter
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredMatchedCalls.map((call) => (
                    <div
                      key={call.id}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm p-5 space-y-4 flex flex-col justify-between hover:border-indigo-400 dark:hover:border-indigo-600 transition-all hover:shadow-md"
                    >
                      <div className="space-y-3">
                        {/* Header: Score & Agency */}
                        <div className="flex items-center justify-between">
                          <span
                            className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                              call.match_score >= 85
                                ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                                : call.match_score >= 70
                                ? "bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300"
                                : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                            }`}
                          >
                            {call.match_score}% Match Score
                          </span>

                          <span className="text-xs font-medium text-slate-400">
                            {call.id}
                          </span>
                        </div>

                        {/* Title & Agency */}
                        <div>
                          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                            {call.agency}
                          </p>
                          <h4 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 line-clamp-2">
                            {call.title}
                          </h4>
                        </div>

                        {/* Ceiling & Deadline */}
                        <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800/80 text-xs">
                          <div>
                            <span className="text-slate-400 text-[10px] uppercase font-semibold">
                              Max Ceiling
                            </span>
                            <div className="font-extrabold text-slate-900 dark:text-white">
                              ₹{call.max_amount_lakhs || "N/A"}L
                            </div>
                          </div>
                          <div>
                            <span className="text-slate-400 text-[10px] uppercase font-semibold">
                              Deadline
                            </span>
                            <div className="font-extrabold text-amber-600 dark:text-amber-400 flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {call.days_remaining}d left
                            </div>
                          </div>
                        </div>

                        {/* Why Matched Reasons */}
                        <div className="space-y-1">
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                            Why Matched:
                          </span>
                          <ul className="text-xs space-y-1 text-slate-600 dark:text-slate-300">
                            {call.match_reasons.map((r, i) => (
                              <li key={i} className="flex items-start gap-1.5">
                                <Check className="w-3 h-3 text-emerald-500 mt-0.5 flex-shrink-0" />
                                <span className="line-clamp-2">{r}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
                        <Link
                          href={`/wizard?faculty_id=${encodeURIComponent(
                            dossier.faculty_id
                          )}&call_id=${encodeURIComponent(call.id)}`}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition-colors"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Draft Proposal</span>
                        </Link>
                        <a
                          href={call.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 transition-colors"
                          title="Official Portal Guidelines"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: PUBLICATIONS PORTFOLIO */}
          {activeTab === "publications" && (
            <div className="space-y-4">
              {/* Publication Toolbar */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
                {/* Search in publications */}
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={publicationSearch}
                    onChange={(e) => setPublicationSearch(e.target.value)}
                    placeholder="Search articles by title, venue, DOI, or keyword..."
                    className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  {publicationSearch && (
                    <button
                      onClick={() => setPublicationSearch("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {/* Quartile Filters */}
                <div className="flex items-center gap-1.5 overflow-x-auto">
                  <span className="text-xs text-slate-400 font-semibold uppercase mr-1">
                    Quartile:
                  </span>
                  {["All", "Q1", "Q2", "Q3", "Q4", "Unranked"].map((q) => (
                    <button
                      key={q}
                      onClick={() => setSelectedQuartile(q)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                        selectedQuartile === q
                          ? "bg-indigo-600 text-white shadow-sm"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>

                {/* Sort dropdown */}
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400" />
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as any)}
                    className="text-xs py-1.5 px-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 focus:outline-none"
                  >
                    <option value="year_desc">Newest First</option>
                    <option value="sjr_desc">Highest SJR Impact</option>
                    <option value="title_asc">Title A-Z</option>
                  </select>
                </div>
              </div>

              {/* Publication Cards / Table */}
              {filteredPublications.length === 0 ? (
                <div className="p-12 text-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2">
                  <BookOpen className="w-8 h-8 text-slate-400 mx-auto" />
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                    No publications matched active filters.
                  </p>
                  <p className="text-xs text-slate-400">
                    Try adjusting search query or clearing the keyword filter.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredPublications.map((pub, idx) => (
                    <div
                      key={pub.pub_id || idx}
                      className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm hover:border-slate-300 dark:hover:border-slate-700 transition-all space-y-3"
                    >
                      <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                        <div className="space-y-1.5 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            {pub.q_rank && (
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                                  pub.q_rank.includes("Q1")
                                    ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                                    : pub.q_rank.includes("Q2")
                                    ? "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300"
                                    : pub.q_rank.includes("Q3")
                                    ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                                    : "bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-300"
                                }`}
                              >
                                {pub.q_rank}
                              </span>
                            )}

                            {pub.is_home_author && (
                              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                                KLE Tech Author
                              </span>
                            )}

                            {pub.year && (
                              <span className="text-xs font-semibold text-slate-500">
                                {pub.year}
                              </span>
                            )}

                            {pub.sjr && (
                              <span className="text-[11px] font-mono text-purple-600 dark:text-purple-400 font-bold">
                                SJR: {pub.sjr}
                              </span>
                            )}
                          </div>

                          <h4 className="text-sm md:text-base font-bold text-slate-900 dark:text-white leading-snug">
                            {pub.title}
                          </h4>

                          {pub.source && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 italic">
                              {pub.source}
                            </p>
                          )}
                        </div>

                        {/* Verified DOI Link */}
                        {pub.doi && (
                          <a
                            href={
                              pub.doi.startsWith("http")
                                ? pub.doi
                                : `https://doi.org/${pub.doi}`
                            }
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 hover:text-indigo-600 dark:hover:text-indigo-400 text-slate-600 dark:text-slate-300 text-xs font-medium transition-colors flex-shrink-0"
                            title="Open Article via DOI"
                          >
                            <span>DOI</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>

                      {/* Technology Area Keyword Tags */}
                      {pub.technology_areas.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                          {pub.technology_areas.map((area) => (
                            <button
                              key={area}
                              onClick={() => setActiveKeywordFilter(area)}
                              className="px-2 py-0.5 rounded-md text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-indigo-100 dark:hover:bg-indigo-950 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors"
                            >
                              #{area}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: GRANT HISTORY */}
          {activeTab === "grants" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Award className="w-4 h-4 text-amber-500" />
                    Sponsored Projects & Extramural Grant Portfolio
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Itemized institutional grant records in INR Lakhs (₹) with statutory PI / Co-PI tracking.
                  </p>
                </div>
              </div>

              {dossier.grants.length === 0 ? (
                <div className="p-12 text-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
                  <Award className="w-8 h-8 text-slate-400 mx-auto" />
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                    No historical grant records indexed yet for this researcher.
                  </p>
                  {dossier.total_publications_count > 0 ? (
                    <div className="space-y-3 pt-2">
                      <p className="text-xs text-slate-500 max-w-md mx-auto">
                        This faculty member has <strong className="text-purple-600 dark:text-purple-400 font-semibold">{dossier.total_publications_count} Scopus/WoS indexed publications</strong> in the university repository.
                      </p>
                      <button
                        onClick={() => setActiveTab("publications")}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-purple-50 dark:bg-purple-950/60 border border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-300 text-xs font-semibold hover:bg-purple-100 dark:hover:bg-purple-900 transition-colors"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>View Verified Publications ({dossier.total_publications_count})</span>
                      </button>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 max-w-sm mx-auto">
                      Genuinely zero-project faculty profile. New grant proposal drafts can be initiated using the Draft Proposal wizard.
                    </p>
                  )}
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs md:text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-950/60 text-slate-500 uppercase tracking-wider text-[11px] font-semibold">
                          <th className="p-4">Project Title & ID</th>
                          <th className="p-4">Funding Agency</th>
                          <th className="p-4">Role</th>
                          <th className="p-4">Academic Year</th>
                          <th className="p-4">Status</th>
                          <th className="p-4 text-right">Outlay (₹ Lakhs)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {dossier.grants.map((grant) => (
                          <tr
                            key={grant.project_id}
                            className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors"
                          >
                            <td className="p-4 max-w-md">
                              <div className="font-bold text-slate-900 dark:text-white">
                                {grant.title}
                              </div>
                              <code className="text-[11px] font-mono text-slate-400">
                                {grant.project_id}
                              </code>
                            </td>
                            <td className="p-4 font-medium text-slate-700 dark:text-slate-300">
                              {grant.agency_name || "Extramural Agency"}
                            </td>
                            <td className="p-4">
                              <span
                                className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                                  grant.role === "PI"
                                    ? "bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300"
                                    : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                                }`}
                              >
                                {grant.role}
                              </span>
                            </td>
                            <td className="p-4 font-mono text-xs text-slate-600 dark:text-slate-400">
                              {grant.academic_year || "Historical"}
                            </td>
                            <td className="p-4">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                                  grant.status === "In Progress" || grant.status === "Sanctioned"
                                    ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                                    : grant.status === "Completed"
                                    ? "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                                    : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                                }`}
                              >
                                {grant.status}
                              </span>
                            </td>
                            <td className="p-4 text-right font-mono font-extrabold text-slate-900 dark:text-white">
                              ₹{grant.sanctioned_lakhs?.toFixed(2) || "0.00"}L
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Faculty Switcher Modal / Drawer */}
      <AnimatePresence>
        {isSearchOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
            >
              {/* Modal Search Header */}
              <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Search className="w-4 h-4 text-indigo-500" />
                    University Faculty Researcher Directory
                  </h3>
                  <button
                    onClick={() => setIsSearchOpen(false)}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Input */}
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    autoFocus
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by faculty name or research topic..."
                    className="w-full pl-9 pr-4 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                {/* Dept Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
                  {DEPARTMENTS.map((dept) => (
                    <button
                      key={dept}
                      onClick={() => setSelectedDept(dept)}
                      className={`px-2.5 py-0.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                        selectedDept === dept
                          ? "bg-indigo-600 text-white"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"
                      }`}
                    >
                      {dept}
                    </button>
                  ))}
                </div>
              </div>

              {/* Faculty Directory Results List */}
              <div className="overflow-y-auto p-4 space-y-2 flex-1">
                {directoryLoading ? (
                  <div className="p-8 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                    <RefreshCw className="w-4 h-4 animate-spin text-indigo-500" />
                    <span>Searching university researchers...</span>
                  </div>
                ) : directory.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400">
                    No faculty found matching &ldquo;{searchQuery}&rdquo;.
                  </div>
                ) : (
                  directory.map((f) => {
                    const isSelected = selectedFacultyId === f.faculty_id;
                    return (
                      <button
                        key={f.faculty_id}
                        onClick={() => {
                          setSelectedFacultyId(f.faculty_id);
                          setIsSearchOpen(false);
                        }}
                        className={`w-full text-left p-3 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                          isSelected
                            ? "bg-indigo-50 dark:bg-indigo-950/60 border-indigo-400 dark:border-indigo-700 shadow-sm"
                            : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                        }`}
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm text-slate-900 dark:text-white truncate">
                              {f.name}
                            </span>
                            <span className="px-2 py-0.2 rounded text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 flex-shrink-0">
                              {f.dept_id || "Dept"}
                            </span>
                          </div>
                          {f.top_areas.length > 0 && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                              {f.top_areas.join(" • ")}
                            </p>
                          )}
                        </div>

                        <div className="text-right flex-shrink-0 text-xs">
                          {f.sanctioned_lakhs > 0 ? (
                            <div className="font-bold text-emerald-600 dark:text-emerald-400">
                              ₹{f.sanctioned_lakhs}L
                            </div>
                          ) : (
                            <div className="text-slate-400">0 Grants</div>
                          )}
                          <div className="text-[11px] text-slate-400">
                            {f.publications_count} Pubs
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Modal Footer */}
              <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs text-slate-500 flex items-center justify-between">
                <span>Press <kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-800 rounded border">Esc</kbd> to close</span>
                <span>{directory.length} researchers loaded</span>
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
                  { key: "/", desc: "Open Faculty Switcher / Directory search" },
                  { key: "R", desc: "Refresh dossier with live API sync" },
                  { key: "1", desc: "Switch to Dossier Overview tab" },
                  { key: "2", desc: "Switch to Publications Portfolio tab" },
                  { key: "3", desc: "Switch to Grant History tab" },
                  { key: "4", desc: "Switch to Matched Funding Calls tab" },
                  { key: "Esc", desc: "Clear active keyword filter or close modal" },
                  { key: "?", desc: "Toggle this keyboard shortcuts cheat-sheet" },
                ].map((sc) => (
                  <div key={sc.key} className="flex items-center justify-between py-1 border-b border-slate-100 dark:border-slate-800">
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

export default function FacultyProfilePage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-8 space-y-6 animate-pulse">
          <div className="h-10 w-64 rounded-xl bg-slate-200 dark:bg-slate-800" />
          <div className="h-44 rounded-2xl bg-slate-200 dark:bg-slate-800" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="h-28 rounded-xl bg-slate-200 dark:bg-slate-800" />
            <div className="h-28 rounded-xl bg-slate-200 dark:bg-slate-800" />
            <div className="h-28 rounded-xl bg-slate-200 dark:bg-slate-800" />
            <div className="h-28 rounded-xl bg-slate-200 dark:bg-slate-800" />
          </div>
        </div>
      }
    >
      <FacultyProfileContent />
    </React.Suspense>
  );
}
