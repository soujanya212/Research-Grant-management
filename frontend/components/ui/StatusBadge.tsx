"use client";

import React from "react";

export type GrantStatus =
  | "OPEN"
  | "CLOSED"
  | "UPCOMING"
  | "UNVERIFIED"
  | "Applied"
  | "Sanctioned"
  | "In Progress"
  | "Completed"
  | "Cancelled"
  | "APPLIED"
  | "SANCTIONED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED"
  | "WAITING_HUMAN_APPROVAL"
  | "APPROVED"
  | "EDITED_PENDING_RECHECK"
  | "REJECTED"
  | "SELF_HEALED"
  | "PUBLISHED"
  | "ROLLED_BACK"
  | "PLAN_LOCKED"
  | "RUNNING";

interface StatusBadgeProps {
  status: GrantStatus | string;
  size?: "sm" | "md" | "lg";
  showDot?: boolean;
}

export function StatusBadge({ status, size = "md", showDot = true }: StatusBadgeProps) {
  const norm = status.trim().toUpperCase().replace(/ /g, "_");

  // Determine color scheme based strictly on institutional semantic rules:
  // Green: approved, compliant, successful
  // Amber: pending, in progress, needs attention
  // Red: rejected, failed, flagged
  // Neutral: default / archival
  let bg = "bg-[#F1F5F9] dark:bg-slate-800";
  let text = "text-[#334155] dark:text-slate-300";
  let border = "border-[#CBD5E1] dark:border-slate-700";
  let dot = "bg-[#64748B]";
  let label = status;

  switch (norm) {
    // Green: Approved / Successful / Compliant
    case "OPEN":
    case "SANCTIONED":
    case "APPROVED":
    case "PUBLISHED":
    case "COMPLETED":
    case "SELF_HEALED":
    case "PASS":
      bg = "bg-[#ECFDF5] dark:bg-emerald-950/40";
      text = "text-[#065F46] dark:text-emerald-300";
      border = "border-[#A7F3D0] dark:border-emerald-800";
      dot = "bg-[#059669]";
      break;

    // Amber: Pending / In Progress / Needs Attention
    case "WAITING_HUMAN_APPROVAL":
    case "UPCOMING":
    case "EDITED_PENDING_RECHECK":
    case "PLAN_LOCKED":
    case "IN_PROGRESS":
    case "RUNNING":
    case "APPLIED":
    case "NEEDS_HUMAN":
      bg = "bg-[#FFFBEB] dark:bg-amber-950/40";
      text = "text-[#92400E] dark:text-amber-300";
      border = "border-[#FDE68A] dark:border-amber-800";
      dot = "bg-[#D97706]";
      break;

    // Red: Rejected / Failed / Flagged / Cancelled
    case "CLOSED":
    case "CANCELLED":
    case "REJECTED":
    case "ROLLED_BACK":
    case "FAIL":
    case "FLAGGED":
      bg = "bg-[#FEF2F2] dark:bg-rose-950/40";
      text = "text-[#991B1B] dark:text-rose-300";
      border = "border-[#FECACA] dark:border-rose-800";
      dot = "bg-[#DC2626]";
      break;

    // Neutral fallback
    default:
      bg = "bg-[#F1F5F9] dark:bg-slate-800";
      text = "text-[#334155] dark:text-slate-300";
      border = "border-[#CBD5E1] dark:border-slate-700";
      dot = "bg-[#64748B]";
      break;
  }

  const sizeClasses = {
    sm: "px-2 py-0.5 text-[10px]",
    md: "px-2.5 py-1 text-xs",
    lg: "px-3.5 py-1.5 text-sm",
  }[size];

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-semibold rounded-full border shadow-xs transition-colors ${sizeClasses} ${bg} ${text} ${border}`}
    >
      {showDot && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dot}`} />}
      <span className="truncate">{label}</span>
    </span>
  );
}
