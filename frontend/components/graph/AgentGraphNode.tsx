"use client";

import React from "react";
import { Handle, Position, NodeProps } from "reactflow";
import { motion } from "framer-motion";
import {
  CheckCircle2,
  Clock,
  PlayCircle,
  PauseCircle,
  AlertCircle,
  Cpu,
  Coins,
  ShieldCheck,
  ShieldAlert,
  Sparkles,
  ArrowRight,
  Layers,
  ChevronRight,
  RotateCcw,
} from "lucide-react";

export interface AgentGraphNodeData {
  label: string;
  subtitle: string;
  stageBadge: string;
  agentId: string;
  status: "idle" | "running" | "completed" | "waiting_human" | "failed" | "skipped";
  isHumanGate?: boolean;
  tokensConsumed?: number;
  durationSeconds?: number;
  summary?: string;
  isRetryActive?: boolean;
  retryCount?: number;
  onInspect?: (agentId: string) => void;
}

export function AgentGraphNode({ data, selected }: NodeProps<AgentGraphNodeData>) {
  const {
    label,
    subtitle,
    stageBadge,
    agentId,
    status = "idle",
    isHumanGate = false,
    tokensConsumed = 0,
    durationSeconds = 0,
    summary = "",
    isRetryActive = false,
    retryCount = 0,
    onInspect,
  } = data;

  // Status Styling & Pulse Configuration
  const getStatusStyle = () => {
    if (isHumanGate) {
      return {
        badgeBg: "bg-amber-500/20 text-amber-500 dark:text-amber-300 border-amber-500/40",
        border: "border-amber-500 shadow-[0_0_25px_-3px_rgba(245,158,11,0.35)]",
        ring: status === "waiting_human" ? "ring-2 ring-amber-400 animate-pulse" : "",
        icon: <PauseCircle className="w-4 h-4 text-amber-500 animate-pulse" />,
        statusText: "Awaiting Dean Sign-Off",
        accentColor: "from-amber-500/20 via-slate-900 to-amber-950/20",
      };
    }

    switch (status) {
      case "completed":
        return {
          badgeBg: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
          border: "border-emerald-500/80 shadow-[0_0_15px_-3px_rgba(16,185,129,0.25)]",
          ring: "",
          icon: <CheckCircle2 className="w-4 h-4 text-emerald-500" />,
          statusText: "Gate Cleared",
          accentColor: "from-emerald-950/20 via-slate-900 to-slate-900",
        };
      case "running":
        return {
          badgeBg: "bg-cyan-500/15 text-cyan-500 dark:text-cyan-300 border-cyan-500/30",
          border: "border-cyan-400 ring-2 ring-cyan-400/50 shadow-[0_0_20px_-3px_rgba(6,182,212,0.4)]",
          ring: "animate-pulse",
          icon: <PlayCircle className="w-4 h-4 text-cyan-400 animate-spin" />,
          statusText: "Executing Stage...",
          accentColor: "from-cyan-950/30 via-slate-900 to-indigo-950/20",
        };
      case "failed":
        return {
          badgeBg: "bg-rose-500/20 text-rose-500 dark:text-rose-300 border-rose-500/40",
          border: "border-rose-500 shadow-[0_0_20px_-3px_rgba(244,63,94,0.35)]",
          ring: "ring-2 ring-rose-400 animate-pulse",
          icon: <AlertCircle className="w-4 h-4 text-rose-500" />,
          statusText: "Ceiling Violation",
          accentColor: "from-rose-950/30 via-slate-900 to-slate-900",
        };
      default:
        return {
          badgeBg: "bg-slate-100 dark:bg-slate-800 text-slate-500 border-slate-300 dark:border-slate-700",
          border: "border-slate-200 dark:border-slate-800",
          ring: "",
          icon: <Clock className="w-4 h-4 text-slate-400" />,
          statusText: "Queued",
          accentColor: "from-slate-900 to-slate-900",
        };
    }
  };

  const statusConfig = getStatusStyle();

  return (
    <div
      tabIndex={0}
      role="button"
      aria-label={`${label} stage, status: ${statusConfig.statusText}. Press Enter or Space to inspect telemetry.`}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          if (onInspect) onInspect(agentId);
        }
      }}
      onClick={() => onInspect && onInspect(agentId)}
      className={`relative rounded-3xl p-4 w-72 glass-card cursor-pointer transition-all duration-300 select-none border outline-none focus-visible:ring-4 focus-visible:ring-indigo-400 ${
        statusConfig.border
      } ${statusConfig.ring} ${
        selected ? "ring-2 ring-indigo-400 scale-[1.02]" : "hover:scale-[1.01]"
      } bg-gradient-to-br ${statusConfig.accentColor} text-slate-900 dark:text-slate-100 shadow-xl`}
    >
      {/* React Flow Handles for Directed Graph Connections */}
      <Handle
        type="target"
        position={Position.Left}
        id="in-left"
        className="!w-3 !h-3 !bg-indigo-500 !border-2 !border-slate-900 transition-colors"
      />
      <Handle
        type="source"
        position={Position.Right}
        id="out-right"
        className="!w-3 !h-3 !bg-cyan-400 !border-2 !border-slate-900 transition-colors"
      />
      {/* Handles for Red Retry Back-Edge */}
      <Handle
        type="target"
        position={Position.Top}
        id="in-top"
        className="!w-2.5 !h-2.5 !bg-rose-500 !border-2 !border-slate-900"
      />
      <Handle
        type="source"
        position={Position.Top}
        id="out-top"
        className="!w-2.5 !h-2.5 !bg-rose-500 !border-2 !border-slate-900"
      />

      {/* Ambient Halo Pulse Effect if Running or Human Gate */}
      {(status === "running" || (isHumanGate && status === "waiting_human")) && (
        <span className="absolute -inset-1 rounded-3xl bg-cyan-400/10 dark:bg-cyan-400/15 blur-md -z-10 animate-pulse pointer-events-none" />
      )}

      {/* Top Header: Stage Code & Status Badge */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold uppercase tracking-wider bg-white/10 dark:bg-slate-800 text-slate-300 border border-white/10">
          {stageBadge}
        </span>

        <span
          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border flex items-center gap-1 ${statusConfig.badgeBg}`}
        >
          {statusConfig.icon}
          <span>{statusConfig.statusText}</span>
        </span>
      </div>

      {/* Title & Subtitle */}
      <div className="mb-2.5">
        <h4 className="text-sm font-extrabold text-slate-900 dark:text-white leading-snug truncate">
          {label}
        </h4>
        <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
          {subtitle}
        </p>
      </div>

      {/* Summary Snippet */}
      {summary && (
        <div className="p-2 rounded-xl bg-slate-50/70 dark:bg-slate-950/60 border border-slate-200/60 dark:border-slate-800/80 text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed mb-2.5">
          {summary}
        </div>
      )}

      {/* Special Red Retry Back-Edge Indicator Alert */}
      {isRetryActive && (
        <div className="p-1.5 rounded-lg bg-rose-500/20 border border-rose-500/40 text-[10px] font-bold text-rose-300 flex items-center gap-1.5 mb-2.5 animate-pulse">
          <RotateCcw className="w-3 h-3 text-rose-400" />
          <span>Self-Healing Loop: Retry #{retryCount} in Progress</span>
        </div>
      )}

      {/* Bottom Telemetry Bar: Tokens & Duration */}
      <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200/60 dark:border-slate-800/80">
        <div className="flex items-center gap-1">
          <Coins className="w-3 h-3 text-indigo-400" />
          <span>{tokensConsumed.toLocaleString()} tok</span>
        </div>

        <div className="flex items-center gap-1">
          <Clock className="w-3 h-3 text-cyan-400" />
          <span>{durationSeconds > 0 ? `${durationSeconds.toFixed(1)}s` : "0.0s"}</span>
        </div>

        <div className="text-indigo-400 dark:text-cyan-400 font-semibold flex items-center gap-0.5">
          <span>Logs</span>
          <ChevronRight className="w-3 h-3" />
        </div>
      </div>
    </div>
  );
}
