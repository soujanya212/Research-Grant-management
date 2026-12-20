"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  FileText,
  Sparkles,
  ShieldCheck,
  BarChart3,
  Moon,
  Sun,
  UserCheck,
  X,
  ArrowRight,
  ExternalLink,
  GraduationCap,
} from "lucide-react";
import { useThemeContext, Role } from "@/lib/theme";
import { useToast } from "@/lib/toast";
import { fetchFacultyDirectory, FacultyDirectoryItem } from "@/lib/facultyApi";

interface ActionItem {
  id: string;
  category: "Navigation" | "Quick Action" | "Role Switch" | "Theme" | "Faculty";
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  onSelect: () => void;
}

export function CommandPalette() {
  const { searchOpen, setSearchOpen, theme, toggleTheme, role, setRole } = useThemeContext();
  const { toast } = useToast();
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [facultyResults, setFacultyResults] = useState<FacultyDirectoryItem[]>([]);
  const [facultyLoading, setFacultyLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
      setQuery("");
      setSelectedIndex(0);
      setFacultyResults([]);
    }
  }, [searchOpen]);

  // Debounced faculty search whenever query changes
  const searchFaculty = useCallback(async (q: string) => {
    const trimmed = q.trim();
    if (trimmed.length < 2) {
      setFacultyResults([]);
      return;
    }
    setFacultyLoading(true);
    try {
      const res = await fetchFacultyDirectory(undefined, trimmed, 8);
      setFacultyResults(res.data.faculty);
    } catch {
      setFacultyResults([]);
    } finally {
      setFacultyLoading(false);
    }
  }, []);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => searchFaculty(query), 250);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, searchFaculty]);

  // Faculty results converted to ActionItems
  const facultyActions: ActionItem[] = facultyResults.map((f) => ({
    id: `faculty-${f.faculty_id}`,
    category: "Faculty" as const,
    title: f.name,
    subtitle: [
      f.dept_name || f.dept_id || "KLE Tech",
      f.total_grants_count > 0 ? `${f.total_grants_count} Grants` : null,
      f.publications_count > 0 ? `${f.publications_count} Publications` : null,
      f.top_areas.length > 0 ? f.top_areas.slice(0, 2).join(", ") : null,
    ]
      .filter(Boolean)
      .join(" • "),
    icon: <GraduationCap className="w-4 h-4 text-teal-500" />,
    onSelect: () => {
      window.location.href = `/faculty?id=${encodeURIComponent(f.faculty_id)}`;
      setSearchOpen(false);
    },
  }));

  const actions: ActionItem[] = [
    {
      id: "nav-dashboard",
      category: "Navigation",
      title: "Executive Dashboard",
      subtitle: "Dean R&D overview, grant totals, success rate",
      icon: <BarChart3 className="w-4 h-4 text-indigo-500" />,
      onSelect: () => {
        window.location.href = "/";
      },
    },
    {
      id: "action-new-grant",
      category: "Quick Action",
      title: "Start New Grant Intake",
      subtitle: "Trigger AI Coordinator pipeline for a faculty member",
      icon: <Sparkles className="w-4 h-4 text-amber-500" />,
      onSelect: () => {
        toast.info("Intake Initialized", "Redirecting to Intake Assistant...");
        setSearchOpen(false);
      },
    },
    {
      id: "action-audit-export",
      category: "Quick Action",
      title: "Export Append-Only Audit Trail (CSV)",
      subtitle: "RFC-4180 cryptographic log with tamper-evident hashes",
      icon: <ShieldCheck className="w-4 h-4 text-emerald-500" />,
      onSelect: () => {
        toast.success("Audit Export Ready", "Exporting append-only log CSV...");
        setSearchOpen(false);
      },
    },
    {
      id: "role-dean",
      category: "Role Switch",
      title: "Switch Role: Dean R&D",
      subtitle: "Full institutional sign-off, publish, override & rollback authority",
      icon: <UserCheck className="w-4 h-4 text-indigo-600" />,
      onSelect: () => {
        setRole("Dean");
        toast.success("Role Switched", "Active view updated to Dean R&D");
        setSearchOpen(false);
      },
    },
    {
      id: "role-hod",
      category: "Role Switch",
      title: "Switch Role: Head of Department (HoD)",
      subtitle: "Department-isolated reviews and faculty endorsements",
      icon: <UserCheck className="w-4 h-4 text-cyan-600" />,
      onSelect: () => {
        setRole("HoD");
        toast.success("Role Switched", "Active view updated to Head of Department (HoD)");
        setSearchOpen(false);
      },
    },
    {
      id: "role-faculty",
      category: "Role Switch",
      title: "Switch Role: Faculty / Principal Investigator",
      subtitle: "Proposal authoring, publications list, and matched calls",
      icon: <UserCheck className="w-4 h-4 text-emerald-600" />,
      onSelect: () => {
        setRole("Faculty");
        toast.success("Role Switched", "Active view updated to Faculty / PI");
        setSearchOpen(false);
      },
    },
    {
      id: "role-ro",
      category: "Role Switch",
      title: "Switch Role: Research Office",
      subtitle: "Statutory checklists, UC tracking, and external submissions",
      icon: <UserCheck className="w-4 h-4 text-violet-600" />,
      onSelect: () => {
        setRole("Research Office");
        toast.success("Role Switched", "Active view updated to Research Office");
        setSearchOpen(false);
      },
    },
    {
      id: "toggle-theme",
      category: "Theme",
      title: theme === "light" ? "Switch to Dark Mode" : "Switch to Light Mode",
      subtitle: "Deep indigo dark slate vs crisp high-contrast light mode",
      icon: theme === "light" ? <Moon className="w-4 h-4 text-indigo-400" /> : <Sun className="w-4 h-4 text-amber-400" />,
      onSelect: () => {
        toggleTheme();
        setSearchOpen(false);
      },
    },
  ];

  const filteredStaticActions = actions.filter(
    (a) =>
      a.title.toLowerCase().includes(query.toLowerCase()) ||
      (a.subtitle && a.subtitle.toLowerCase().includes(query.toLowerCase())) ||
      a.category.toLowerCase().includes(query.toLowerCase())
  );

  // Faculty results appear first when query is typed, followed by matching static actions
  const filtered: ActionItem[] =
    query.trim().length >= 2
      ? [...facultyActions, ...filteredStaticActions]
      : filteredStaticActions;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % (filtered.length || 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + (filtered.length || 1)) % (filtered.length || 1));
    } else if (e.key === "Enter" && filtered[selectedIndex]) {
      e.preventDefault();
      filtered[selectedIndex].onSelect();
    } else if (e.key === "Escape") {
      e.preventDefault();
      setSearchOpen(false);
    }
  };

  return (
    <AnimatePresence>
      {searchOpen && (
        <div className="fixed inset-0 z-[100] flex items-start justify-center pt-20 px-4 sm:px-6">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 bg-slate-900/60 dark:bg-black/80 backdrop-blur-sm"
            onClick={() => setSearchOpen(false)}
          />

          {/* Modal Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -10 }}
            transition={{ duration: 0.2 }}
            className="relative w-full max-w-2xl rounded-2xl glass-panel shadow-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0F172A]/95"
          >
            {/* Search Input Bar */}
            <div className="flex items-center px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 gap-3">
              <Search className="w-5 h-5 text-indigo-500 shrink-0" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSelectedIndex(0);
                }}
                onKeyDown={handleKeyDown}
                placeholder="Type a command or search (grants, faculty, actions, roles)..."
                className="w-full bg-transparent text-sm sm:text-base text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none"
              />
              <kbd className="hidden sm:inline-flex items-center px-2 py-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded">
                ESC
              </kbd>
              <button
                onClick={() => setSearchOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Results List */}
            <div className="max-h-96 overflow-y-auto p-2 space-y-1">
              {/* Loading indicator while fetching faculty */}
              {facultyLoading && query.trim().length >= 2 && (
                <div className="px-3.5 py-2 text-xs text-slate-400 dark:text-slate-500 flex items-center gap-2">
                  <span className="inline-block w-3 h-3 border-2 border-teal-400 border-t-transparent rounded-full animate-spin" />
                  Searching faculty directory…
                </div>
              )}
              {!facultyLoading && filtered.length === 0 ? (
                <div className="py-12 text-center text-slate-500 dark:text-slate-400 text-sm">
                  {query.trim().length >= 2
                    ? `No faculty or commands matching "${query}".`
                    : `No matching commands or resources found for "${query}".`}
                </div>
              ) : (
                filtered.map((item, idx) => {
                  const isSelected = idx === selectedIndex;
                  return (
                    <div
                      key={item.id}
                      onClick={item.onSelect}
                      onMouseEnter={() => setSelectedIndex(idx)}
                      className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl cursor-pointer transition-all ${
                        isSelected
                          ? "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-900 dark:text-cyan-300 border border-indigo-200 dark:border-indigo-800/60"
                          : "text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`p-2 rounded-lg shrink-0 ${
                            isSelected ? "bg-white dark:bg-slate-800 shadow-sm" : "bg-slate-100 dark:bg-slate-800/60"
                          }`}
                        >
                          {item.icon}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold truncate leading-tight">{item.title}</p>
                          {item.subtitle && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                              {item.subtitle}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 ml-3">
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                          {item.category}
                        </span>
                        {isSelected && <ArrowRight className="w-4 h-4 text-indigo-500" />}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer Navigation Bar */}
            <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-900/50 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span>Navigate <kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-800 border rounded">↑</kbd> <kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-800 border rounded">↓</kbd></span>
                <span>Select <kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-800 border rounded">↵</kbd></span>
                <span className="hidden sm:inline text-teal-500 dark:text-teal-400">Type 2+ chars to search faculty</span>
              </div>
              <div>Role: <strong className="text-indigo-600 dark:text-cyan-400">{role}</strong></div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
