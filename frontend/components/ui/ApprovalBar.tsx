"use client";

import React, { useState } from "react";
import { Check, Edit3, AlertTriangle, XCircle, ShieldCheck, Lock } from "lucide-react";
import { useToast } from "@/lib/toast";

export interface ApprovalBarProps {
  proposalId?: string;
  department?: string;
  amountLakhs?: number;
  schemeCode?: string;
  onApprove?: () => void;
  onRequestEdits?: (instructions: string) => void;
  onOverride?: (reason: string) => void;
  onReject?: (reason: string) => void;
}

export function ApprovalBar({
  proposalId = "KLE-PROP-CSE-2026-081",
  department = "CSE",
  amountLakhs = 48.09,
  schemeCode = "ANRF_CRG",
  onApprove,
  onRequestEdits,
  onOverride,
  onReject,
}: ApprovalBarProps) {
  const { toast } = useToast();
  const [modalMode, setModalMode] = useState<"override" | "edit" | "reject" | null>(null);
  const [comment, setComment] = useState("");

  const handleApprove = () => {
    toast.success("Institutional Sign-Off Complete", `Approved ${proposalId} for governed publication.`);
    if (onApprove) onApprove();
  };

  const handleConfirmAction = () => {
    if (!comment.trim()) {
      toast.error("Comment Mandatory", "A written justification is strictly required by institutional policy.");
      return;
    }

    if (modalMode === "override") {
      toast.warning("Administrative Override Recorded", `Reason logged in audit trail: "${comment}"`);
      if (onOverride) onOverride(comment);
    } else if (modalMode === "edit") {
      toast.info("Edits Requested", `Returned to PI: "${comment}"`);
      if (onRequestEdits) onRequestEdits(comment);
    } else if (modalMode === "reject") {
      toast.error("Proposal Rejected", `Archived with comment: "${comment}"`);
      if (onReject) onReject(comment);
    }

    setModalMode(null);
    setComment("");
  };

  return (
    <div className="w-full rounded-2xl glass-panel p-4 sm:p-5 border border-slate-200 dark:border-slate-800 shadow-xl flex flex-wrap items-center justify-between gap-4">
      {/* Proposal Metadata Summary */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950 flex items-center justify-center text-indigo-600 dark:text-cyan-400 font-bold shrink-0 border border-indigo-200 dark:border-indigo-800">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-bold text-slate-900 dark:text-white truncate">
              {proposalId}
            </span>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
              {department}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Budget: <strong className="text-slate-800 dark:text-slate-200">₹{amountLakhs.toFixed(2)} Lakhs</strong> • Scheme: <strong className="text-indigo-600 dark:text-cyan-400">{schemeCode}</strong>
          </p>
        </div>
      </div>

      {/* Decision Buttons */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={handleApprove}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md hover:shadow-emerald-500/20 transition-all"
        >
          <Check className="w-4 h-4" />
          <span>Approve & Publish</span>
        </button>

        <button
          onClick={() => {
            setModalMode("edit");
            setComment("");
          }}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-all"
        >
          <Edit3 className="w-4 h-4 text-indigo-500" />
          <span>Request Edits</span>
        </button>

        <button
          onClick={() => {
            setModalMode("override");
            setComment("");
          }}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-400 text-xs font-semibold hover:bg-amber-100 transition-all"
        >
          <AlertTriangle className="w-4 h-4" />
          <span>Dean Policy Override</span>
        </button>

        <button
          onClick={() => {
            setModalMode("reject");
            setComment("");
          }}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold transition-all"
        >
          <XCircle className="w-4 h-4" />
          <span>Reject</span>
        </button>
      </div>

      {/* Action Justification Modal */}
      {modalMode && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/80 backdrop-blur-sm">
          <div className="relative w-full max-w-md rounded-2xl glass-panel p-5 bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 shadow-2xl">
            <h4 className="font-display text-base font-bold text-slate-900 dark:text-white mb-1 flex items-center gap-2">
              {modalMode === "override" && <AlertTriangle className="w-5 h-5 text-amber-500" />}
              {modalMode === "edit" && <Edit3 className="w-5 h-5 text-indigo-500" />}
              {modalMode === "reject" && <XCircle className="w-5 h-5 text-rose-500" />}
              <span>
                {modalMode === "override" && "Dean Policy Override Reason (Mandatory)"}
                {modalMode === "edit" && "Instructions for Faculty Revision"}
                {modalMode === "reject" && "Rejection Justification"}
              </span>
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
              This decision will be cryptographically hashed into the append-only audit log.
            </p>

            <textarea
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Enter official rationale (min 10 characters)..."
              className="w-full p-3 rounded-xl text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 mb-4"
            />

            <div className="flex items-center justify-end gap-2">
              <button
                onClick={() => setModalMode(null)}
                className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmAction}
                className="px-4 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm"
              >
                Confirm & Sign-Off
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
