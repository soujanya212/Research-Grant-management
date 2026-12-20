"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle2,
  Clock,
  Coins,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  PlayCircle,
  PauseCircle,
  Cpu,
  Layers,
  Sparkles,
} from "lucide-react";

export type AgentStatus = "idle" | "running" | "completed" | "waiting_human" | "failed" | "skipped";

export interface AgentNodeProps {
  stageIndex: number;
  name: string;
  agentId: string;
  status: AgentStatus;
  executionType?: "SEQUENTIAL" | "PARALLEL" | "PACKAGING" | "HARD_GATE" | "HUMAN_MANDATORY_GATE" | "GOVERNED_PUBLISH" | "DASHBOARD";
  durationSeconds?: number;
  tokensConsumed?: number;
  model?: string;
  summary?: string;
  details?: Record<string, any>;
  onInspect?: () => void;
}

export function AgentNode({
  stageIndex,
  name,
  agentId,
  status,
  executionType = "SEQUENTIAL",
  durationSeconds,
  tokensConsumed,
  model = "mock-deterministic-v1",
  summary,
  details,
  onInspect,
}: AgentNodeProps) {
  const [expanded, setExpanded] = useState(false);

  const getStatusConfig = () => {
    switch (status) {
      case "completed":
        return {
          icon: <CheckCircle2 className="w-5 h-5 text-emerald-500" />,
          border: "border-emerald-300/80 dark:border-emerald-700/60",
          glow: "shadow-[0_0_15px_-3px_rgba(16,185,129,0.2)]",
          badgeBg: "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400",
          label: "Completed",
        };
      case "running":
        return {
          icon: <PlayCircle className="w-5 h-5 text-indigo-500 animate-spin-slow" />,
          border: "border-indigo-400 dark:border-cyan-400 ring-2 ring-indigo-400/20 dark:ring-cyan-400/20",
          glow: "shadow-glow-indigo",
          badgeBg: "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-cyan-300",
          label: "Executing...",
        };
      case "waiting_human":
        return {
          icon: <PauseCircle className="w-5 h-5 text-amber-500 animate-pulse" />,
          border: "border-amber-400/80 dark:border-amber-600/60 ring-2 ring-amber-400/20",
          glow: "shadow-[0_0_15px_-3px_rgba(245,158,11,0.2)]",
          badgeBg: "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400",
          label: "Waiting Review",
        };
      case "failed":
        return {
          icon: <AlertCircle className="w-5 h-5 text-rose-500" />,
          border: "border-rose-400 dark:border-rose-700",
          glow: "shadow-[0_0_15px_-3px_rgba(244,63,94,0.2)]",
          badgeBg: "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400",
          label: "Gate Blocked",
        };
      case "skipped":
        return {
          icon: <Layers className="w-5 h-5 text-slate-400" />,
          border: "border-slate-300 dark:border-slate-700 border-dashed",
          glow: "",
          badgeBg: "bg-slate-100 dark:bg-slate-800 text-slate-500",
          label: "Skipped (Cached)",
        };
      default:
        return {
          icon: <Clock className="w-5 h-5 text-slate-400" />,
          border: "border-slate-200 dark:border-slate-800",
          glow: "",
          badgeBg: "bg-slate-100 dark:bg-slate-800 text-slate-500",
          label: "Queued",
        };
    }
  };

  const config = getStatusConfig();

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`rounded-2xl glass-card transition-all overflow-hidden border ${config.border} ${config.glow}`}
    >
      <div className="p-4 sm:p-5">
        {/* Top Header Row */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-display font-bold text-xs text-indigo-600 dark:text-cyan-400 shrink-0">
              {stageIndex}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">{name}</h4>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500">
                  {executionType}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate font-mono mt-0.5">
                {agentId}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className={`text-xs font-semibold px-2.5 py-1 rounded-full flex items-center gap-1.5 ${config.badgeBg}`}>
              {config.icon}
              <span className="hidden sm:inline">{config.label}</span>
            </span>
            <button
              onClick={() => setExpanded(!expanded)}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="Toggle node details"
            >
              {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Telemetry Metrics Strip */}
        <div className="flex flex-wrap items-center gap-4 mt-3 pt-3 border-t border-slate-100 dark:border-slate-800/80 text-xs text-slate-600 dark:text-slate-400">
          {durationSeconds !== undefined && (
            <div className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-indigo-500" />
              <span>{durationSeconds.toFixed(2)}s</span>
            </div>
          )}
          {tokensConsumed !== undefined && (
            <div className="flex items-center gap-1.5">
              <Coins className="w-3.5 h-3.5 text-cyan-500" />
              <span>{tokensConsumed.toLocaleString()} tokens</span>
            </div>
          )}
          <div className="flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5 text-purple-500" />
            <span className="font-mono text-[11px]">{model}</span>
          </div>
        </div>

        {summary && (
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
            {summary}
          </p>
        )}
      </div>

      {/* Expandable Inspection Drawer */}
      <AnimatePresence>
        {expanded && details && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-black/30 p-4 font-mono text-xs overflow-x-auto"
          >
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-200/60 dark:border-slate-800/60 text-[11px] font-sans font-semibold text-slate-500">
              <span>Agent Telemetry & State Payload</span>
              {onInspect && (
                <button
                  onClick={onInspect}
                  className="text-indigo-600 dark:text-cyan-400 hover:underline"
                >
                  Deep Inspection →
                </button>
              )}
            </div>
            <pre className="text-slate-700 dark:text-cyan-300 text-[11px] leading-relaxed">
              {JSON.stringify(details, null, 2)}
            </pre>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
