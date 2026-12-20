"use client";

import React from "react";
import { CheckCircle2, Circle, AlertCircle, Clock, ShieldCheck } from "lucide-react";
import { StatusBadge, GrantStatus } from "./StatusBadge";

export interface TimelineEvent {
  id: string;
  title: string;
  description: string;
  timestamp: string;
  actor: string;
  status: GrantStatus;
  hash?: string;
  isCompleted?: boolean;
  isCurrent?: boolean;
}

export interface TimelineProps {
  events: TimelineEvent[];
  orientation?: "vertical" | "horizontal";
}

export function Timeline({ events, orientation = "vertical" }: TimelineProps) {
  if (orientation === "horizontal") {
    return (
      <div className="w-full overflow-x-auto pb-4">
        <div className="flex items-start gap-4 min-w-[700px]">
          {events.map((ev, index) => {
            const isLast = index === events.length - 1;
            return (
              <div key={ev.id} className="flex-1 flex flex-col relative">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-7 h-7 rounded-full bg-indigo-50 dark:bg-indigo-950 flex items-center justify-center text-indigo-600 dark:text-cyan-400 font-bold text-xs shrink-0 border border-indigo-200 dark:border-indigo-800">
                    {index + 1}
                  </div>
                  {!isLast && (
                    <div className="h-0.5 flex-1 bg-slate-200 dark:bg-slate-800" />
                  )}
                </div>
                <h5 className="text-xs font-bold text-slate-900 dark:text-white truncate">{ev.title}</h5>
                <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">{ev.description}</p>
                <span className="text-[10px] text-slate-400 mt-1">{ev.timestamp}</span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800">
      {events.map((ev) => (
        <div key={ev.id} className="relative group">
          {/* Timeline Node Dot */}
          <div
            className={`absolute -left-6 top-1 w-5 h-5 rounded-full flex items-center justify-center bg-white dark:bg-[#0F172A] border-2 ${
              ev.isCompleted
                ? "border-emerald-500 text-emerald-500"
                : ev.isCurrent
                ? "border-indigo-500 text-indigo-500 ring-4 ring-indigo-500/20"
                : "border-slate-300 dark:border-slate-700 text-slate-400"
            }`}
          >
            {ev.isCompleted ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : ev.isCurrent ? (
              <div className="w-2 h-2 rounded-full bg-indigo-500 animate-ping" />
            ) : (
              <Circle className="w-2.5 h-2.5" />
            )}
          </div>

          {/* Event Content Card */}
          <div className="p-4 rounded-2xl glass-card glass-hover ml-2">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">{ev.title}</h4>
                <StatusBadge status={ev.status} size="sm" />
              </div>
              <span className="text-xs text-slate-400 flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {ev.timestamp}
              </span>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed mb-3">
              {ev.description}
            </p>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-[11px] text-slate-500">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                Actor: <strong className="text-indigo-600 dark:text-cyan-400">{ev.actor}</strong>
              </span>

              {ev.hash && (
                <span className="inline-flex items-center gap-1 font-mono text-[10px] text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                  <ShieldCheck className="w-3 h-3 text-emerald-500" />
                  SHA: {ev.hash.slice(0, 10)}...
                </span>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
