"use client";

import React, { useState, useMemo } from "react";
import {
  ChevronUp,
  ChevronDown,
  ChevronsUpDown,
  Search,
  Download,
  Filter,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { StatusBadge, GrantStatus } from "./StatusBadge";

export interface DataColumn<T> {
  key: keyof T | string;
  header: string;
  sortable?: boolean;
  render?: (row: T) => React.ReactNode;
}

export interface DataTableProps<T> {
  data: T[];
  columns: DataColumn<T>[];
  searchPlaceholder?: string;
  searchKey?: keyof T | string;
  filterOptions?: {
    label: string;
    key: keyof T | string;
    options: { label: string; value: string }[];
  }[];
  title?: string;
  pageSize?: number;
}

export function DataTable<T extends Record<string, any>>({
  data,
  columns,
  searchPlaceholder = "Filter records...",
  searchKey = "title",
  filterOptions = [],
  title,
  pageSize = 5,
}: DataTableProps<T>) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedFilter, setSelectedFilter] = useState<Record<string, string>>({});
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const [currentPage, setCurrentPage] = useState(1);

  // Search & Filter Logic
  const filteredData = useMemo(() => {
    return data.filter((row) => {
      // Search matching
      if (searchTerm) {
        const val = row[searchKey as string];
        const str = String(val || "").toLowerCase();
        if (!str.includes(searchTerm.toLowerCase())) {
          return false;
        }
      }

      // Filter options matching
      for (const [key, filterVal] of Object.entries(selectedFilter)) {
        if (filterVal && String(row[key]) !== filterVal) {
          return false;
        }
      }

      return true;
    });
  }, [data, searchTerm, searchKey, selectedFilter]);

  // Sort Logic
  const sortedData = useMemo(() => {
    if (!sortKey) return filteredData;

    return [...filteredData].sort((a, b) => {
      const aVal = a[sortKey];
      const bVal = b[sortKey];

      if (typeof aVal === "number" && typeof bVal === "number") {
        return sortDirection === "asc" ? aVal - bVal : bVal - aVal;
      }

      const aStr = String(aVal || "");
      const bStr = String(bVal || "");
      return sortDirection === "asc"
        ? aStr.localeCompare(bStr)
        : bStr.localeCompare(aStr);
    });
  }, [filteredData, sortKey, sortDirection]);

  // Pagination Logic
  const totalPages = Math.ceil(sortedData.length / pageSize) || 1;
  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedData.slice(start, start + pageSize);
  }, [sortedData, currentPage, pageSize]);

  const handleSort = (key: string) => {
    if (sortKey === key) {
      if (sortDirection === "asc") {
        setSortDirection("desc");
      } else {
        setSortKey(null);
        setSortDirection("asc");
      }
    } else {
      setSortKey(key);
      setSortDirection("asc");
    }
  };

  // CSV Export
  const exportCSV = () => {
    const headers = columns.map((c) => String(c.header)).join(",");
    const rows = sortedData.map((row) =>
      columns
        .map((c) => {
          const val = row[c.key as string];
          return `"${String(val ?? "").replace(/"/g, '""')}"`;
        })
        .join(",")
    );
    const csvContent = "data:text/csv;charset=utf-8," + [headers, ...rows].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `grants_export_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 shadow-xs overflow-hidden">
      {/* Table Toolbar */}
      <div className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] dark:border-slate-800">
        <div>
          {title && (
            <h3 className="font-heading text-sm sm:text-base font-bold text-[#142B55] dark:text-slate-100">
              {title}
            </h3>
          )}
          <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
            Showing {filteredData.length} of {data.length} records
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Search Bar */}
          <div className="relative">
            <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              placeholder={searchPlaceholder}
              className="pl-9 pr-3 py-1.5 rounded-lg text-xs bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-[#1F2937] dark:text-slate-100 placeholder-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#138F91]/20 focus:border-[#138F91] w-44 sm:w-56"
            />
          </div>

          {/* Filter Selects */}
          {filterOptions.map((f) => (
            <select
              key={String(f.key)}
              value={selectedFilter[String(f.key)] || ""}
              onChange={(e) => {
                setSelectedFilter({ ...selectedFilter, [String(f.key)]: e.target.value });
                setCurrentPage(1);
              }}
              className="px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-[#1F2937] dark:text-slate-300 focus:outline-none focus:border-[#138F91]"
            >
              <option value="">All {f.label}</option>
              {f.options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          ))}

          {/* Export Button */}
          <button
            onClick={exportCSV}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-[#F8FAFC] dark:hover:bg-slate-700 border border-[#E2E8F0] dark:border-slate-700 text-[#1F2937] dark:text-slate-300 text-xs font-medium transition-colors"
            title="Export CSV"
          >
            <Download className="w-3.5 h-3.5 text-[#138F91]" />
            <span>Export</span>
          </button>
        </div>
      </div>

      {/* Table Scroller */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-[#F8FAFC] dark:bg-slate-900/60 border-b border-[#E2E8F0] dark:border-slate-800 text-[#64748B] dark:text-slate-400 uppercase tracking-wider text-[11px] font-semibold">
              {columns.map((col) => (
                <th
                  key={String(col.key)}
                  onClick={() => col.sortable && handleSort(String(col.key))}
                  className={`p-3.5 ${
                    col.sortable ? "cursor-pointer select-none hover:text-[#138F91]" : ""
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <span>{col.header}</span>
                    {col.sortable && (
                      <span className="text-[#94A3B8]">
                        {sortKey === col.key ? (
                          sortDirection === "asc" ? (
                            <ChevronUp className="w-3.5 h-3.5 text-[#138F91]" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5 text-[#138F91]" />
                          )
                        ) : (
                          <ChevronsUpDown className="w-3.5 h-3.5 opacity-40" />
                        )}
                      </span>
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-800/80">
            {paginatedData.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="p-8 text-center text-[#94A3B8]">
                  No records matching the filter criteria.
                </td>
              </tr>
            ) : (
              paginatedData.map((row, idx) => (
                <tr
                  key={idx}
                  className="hover:bg-[#F8FAFC] dark:hover:bg-slate-800/40 transition-colors"
                >
                  {columns.map((col) => (
                    <td key={String(col.key)} className="p-3.5 text-[#1F2937] dark:text-slate-300">
                      {col.render ? col.render(row) : String(row[col.key as string] ?? "—")}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="p-3.5 sm:px-5 flex items-center justify-between border-t border-[#E2E8F0] dark:border-slate-800 text-xs text-[#64748B]">
        <div>
          Page {currentPage} of {totalPages}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
            disabled={currentPage === 1}
            className="p-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 disabled:opacity-40 hover:bg-[#F8FAFC] dark:hover:bg-slate-800 text-[#1F2937]"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
            disabled={currentPage === totalPages}
            className="p-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 disabled:opacity-40 hover:bg-[#F8FAFC] dark:hover:bg-slate-800 text-[#1F2937]"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
