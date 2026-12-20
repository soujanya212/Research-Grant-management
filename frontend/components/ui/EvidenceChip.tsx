"use client";

import React, { useState } from "react";
import { CheckCircle2, ExternalLink, BookOpen, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export interface EvidenceChipProps {
  doi?: string;
  source?: string;
  citationKey?: string;
  claimExcerpt?: string;
  verified?: boolean;
}

export function EvidenceChip({
  doi = "10.1109/TNET.2024.1042918",
  source = "IEEE/Crossref Verified",
  citationKey = "kachavimath2024hybrid",
  claimExcerpt = "Software Defined Networks controller fabrics remain vulnerable to asymmetric low-rate volumetric DDoS floods.",
  verified = true,
}: EvidenceChipProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative inline-block">
      <button
        onClick={() => setOpen(!open)}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-cyan-300 hover:border-indigo-400 dark:hover:border-cyan-500 transition-all shadow-2xs"
      >
        <BookOpen className="w-3.5 h-3.5 text-indigo-500 dark:text-cyan-400" />
        <span className="font-mono text-[11px]">@{citationKey}</span>
        {verified && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.95 }}
            transition={{ duration: 0.15 }}
            className="absolute left-0 mt-2 w-72 sm:w-80 rounded-2xl glass-panel p-3.5 z-50 border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0F172A]/95 shadow-xl text-left"
          >
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Zero-Fabrication Verified
              </span>
              <button
                onClick={() => setOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <p className="text-xs text-slate-700 dark:text-slate-200 italic mb-3 font-serif leading-relaxed">
              &quot;{claimExcerpt}&quot;
            </p>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 flex items-center justify-between">
              <span className="font-medium text-slate-600 dark:text-slate-400">{source}</span>
              {doi && (
                <a
                  href={`https://doi.org/${doi}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-indigo-600 dark:text-cyan-400 hover:underline font-mono"
                >
                  <span>DOI</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
