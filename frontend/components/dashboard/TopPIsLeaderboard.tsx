"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { Trophy, Award, Search, Users, ExternalLink, ShieldCheck } from "lucide-react";
import { TopPIItem } from "@/lib/api";

interface TopPIsLeaderboardProps {
  data: TopPIItem[];
  loading?: boolean;
}

export function TopPIsLeaderboard({ data, loading = false }: TopPIsLeaderboardProps) {
  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState<string>("ALL");

  if (loading) {
    return (
      <div className="p-6 rounded-2xl glass-card h-[380px] flex items-center justify-center">
        <div className="animate-pulse space-y-4 w-full">
          <div className="h-6 bg-slate-200 dark:bg-slate-800 rounded w-1/3"></div>
          <div className="h-60 bg-slate-100 dark:bg-slate-800/50 rounded-xl"></div>
        </div>
      </div>
    );
  }

  // Filter by department and search query
  const filteredPIs = data.filter((pi) => {
    const matchesDept = deptFilter === "ALL" || pi.dept_id === deptFilter;
    const matchesSearch = pi.name.toLowerCase().includes(search.toLowerCase()) ||
      (pi.dept_name && pi.dept_name.toLowerCase().includes(search.toLowerCase()));
    return matchesDept && matchesSearch;
  });

  const getRankBadge = (rank: number) => {
    if (rank === 1) {
      return (
        <span className="w-7 h-7 rounded-full bg-amber-500/20 text-amber-500 flex items-center justify-center font-bold text-xs border border-amber-500/40 shadow-sm">
          🥇
        </span>
      );
    }
    if (rank === 2) {
      return (
        <span className="w-7 h-7 rounded-full bg-slate-300/30 text-slate-300 flex items-center justify-center font-bold text-xs border border-slate-300/50 shadow-sm">
          🥈
        </span>
      );
    }
    if (rank === 3) {
      return (
        <span className="w-7 h-7 rounded-full bg-amber-700/20 text-amber-600 dark:text-amber-500 flex items-center justify-center font-bold text-xs border border-amber-700/40 shadow-sm">
          🥉
        </span>
      );
    }
    return (
      <span className="w-7 h-7 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center font-semibold text-xs border border-slate-200 dark:border-slate-700">
        #{rank}
      </span>
    );
  };

  return (
    <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 shadow-xs relative flex flex-col justify-between">
      {/* Header, Search & Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="text-base font-bold text-[#142B55] dark:text-slate-100 flex items-center gap-2">
            <Trophy className="w-5 h-5 text-[#138F91]" />
            Top Principal Investigators Leaderboard
          </h3>
          <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
            Faculty investigators ranked by total sanctioned funding and collaborative research networks.
          </p>
        </div>

        {/* Search Input & Dept Filter */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Department Pills */}
          <div className="flex items-center gap-1 bg-[#F1F5F9] dark:bg-slate-800 p-0.5 rounded-lg text-xs font-semibold border border-[#E2E8F0] dark:border-slate-700">
            {["ALL", "ECE", "ME", "CSE"].map((dept) => (
              <button
                key={dept}
                onClick={() => setDeptFilter(dept)}
                className={`px-2 py-1 rounded-md transition-colors ${
                  deptFilter === dept
                    ? "bg-white dark:bg-slate-700 text-[#138F91] shadow-xs font-bold"
                    : "text-[#64748B] hover:text-[#142B55]"
                }`}
              >
                {dept}
              </button>
            ))}
          </div>

          {/* Quick Search Box */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-2.5 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search PI name..."
              className="pl-8 pr-3 py-1.5 rounded-lg text-xs bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-[#1F2937] dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#138F91]/20 focus:border-[#138F91] w-36 sm:w-44"
            />
          </div>
        </div>
      </div>

      {/* Leaderboard Table */}
      <div className="overflow-x-auto my-2">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 uppercase tracking-wider text-[10px]">
              <th className="py-2.5 px-3">Rank & Investigator</th>
              <th className="py-2.5 px-3">Department</th>
              <th className="py-2.5 px-3">Total Sanctioned</th>
              <th className="py-2.5 px-3">Grants (PI / Co-PI)</th>
              <th className="py-2.5 px-3 text-right">Collaborators</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/50">
            {filteredPIs.map((pi, idx) => (
              <motion.tr
                key={pi.faculty_id}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: idx * 0.04 }}
                className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
              >
                {/* Rank & Investigator Name */}
                <td className="py-3 px-3">
                  <div className="flex items-center gap-2.5">
                    {getRankBadge(pi.rank)}
                    <div>
                      <div className="font-bold text-slate-900 dark:text-slate-100 hover:text-indigo-600 dark:hover:text-cyan-400 cursor-pointer flex items-center gap-1">
                        {pi.name}
                        {pi.rank === 1 && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                            MATOMAC PI
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-400">{pi.faculty_id}</div>
                    </div>
                  </div>
                </td>

                {/* Department Badge */}
                <td className="py-3 px-3">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-cyan-400 border border-indigo-200 dark:border-indigo-800/50">
                    {pi.dept_id || "KLE Tech"}
                  </span>
                </td>

                {/* Total Sanctioned Lakhs */}
                <td className="py-3 px-3">
                  <span className="font-extrabold text-sm text-slate-900 dark:text-slate-100">
                    ₹{pi.total_sanctioned_lakhs.toFixed(2)}{" "}
                    <span className="text-xs font-normal text-slate-500">Lakhs</span>
                  </span>
                </td>

                {/* Grants Breakdown */}
                <td className="py-3 px-3">
                  <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {pi.total_grants_count}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      ({pi.pi_grants_count} PI • {pi.copi_grants_count} Co-PI)
                    </span>
                  </div>
                </td>

                {/* Collaborators */}
                <td className="py-3 px-3 text-right">
                  <div className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                    <Users className="w-3.5 h-3.5 text-cyan-500" />
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {pi.collaborators_count}
                    </span>
                  </div>
                </td>
              </motion.tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Footer Info */}
      <div className="mt-3 pt-3 border-t border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <div>
          Showing {filteredPIs.length} ranked investigators
        </div>
        <div className="text-[11px] text-slate-400">
          *Aggregated from confirmed grant awards across 2016-2026.
        </div>
      </div>
    </div>
  );
}
