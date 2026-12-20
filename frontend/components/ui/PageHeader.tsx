/**
 * PageHeader — Shared component for consistent page-level headers
 * across all pages in the Research Grant Management System.
 *
 * Usage:
 *   <PageHeader
 *     icon={<Compass className="w-5 h-5" />}
 *     title="Funding Calls Explorer"
 *     description="Browse and match active national grant schemes."
 *     badge="14 Active Calls"
 *     isLive={true}
 *     actions={<button>...</button>}
 *   />
 */
import React from "react";

interface PageHeaderProps {
  /** Lucide icon element rendered in the navy icon box */
  icon: React.ReactNode;
  /** Primary page title */
  title: string;
  /** One-sentence description of the page's purpose */
  description?: string;
  /** Optional short badge text shown next to the title (e.g. "23 records") */
  badge?: string;
  /** When true, shows a green "Live" pill; when false, shows teal "Snapshot" */
  isLive?: boolean;
  /** Optional right-side action buttons / selects */
  actions?: React.ReactNode;
  /** Optional extra content below the title row (e.g. filter chips) */
  children?: React.ReactNode;
}

export function PageHeader({
  icon,
  title,
  description,
  badge,
  isLive,
  actions,
  children,
}: PageHeaderProps) {
  return (
    <header className="bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 rounded-xl px-6 py-4 shadow-xs mb-5">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        {/* Left: icon + title + description */}
        <div className="flex items-start gap-4 min-w-0">
          {/* Icon box */}
          <div
            className="w-10 h-10 rounded-lg bg-[#142B55] flex items-center justify-center text-white shrink-0 shadow-xs"
            aria-hidden="true"
          >
            {icon}
          </div>

          <div className="min-w-0">
            {/* Title row */}
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold text-[#142B55] dark:text-white leading-tight">
                {title}
              </h1>
              {badge && (
                <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#F1F5F9] text-[#142B55] border border-[#E2E8F0]">
                  {badge}
                </span>
              )}
              {isLive !== undefined && (
                <span
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                    isLive
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-[#F0FDFA] text-[#138F91] border-teal-200"
                  }`}
                  title={isLive ? "Connected to live backend" : "Verified institutional snapshot"}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isLive ? "bg-emerald-500" : "bg-[#138F91]"
                    }`}
                  />
                  {isLive ? "Live" : "Verified snapshot"}
                </span>
              )}
            </div>

            {/* Description */}
            {description && (
              <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400 leading-relaxed">
                {description}
              </p>
            )}
          </div>
        </div>

        {/* Right: actions */}
        {actions && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>
        )}
      </div>

      {/* Optional extra content (filters, stat chips, etc.) */}
      {children && (
        <div className="mt-4 pt-4 border-t border-[#E2E8F0] dark:border-slate-800">
          {children}
        </div>
      )}
    </header>
  );
}
