"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { User, Calendar, ShieldCheck, ArrowRight, ArrowLeft } from "lucide-react";
import { StatusBadge, GrantStatus } from "./StatusBadge";

export interface KanbanCardItem {
  id: string;
  title: string;
  piName: string;
  department: string;
  amountLakhs: number;
  agency: string;
  deadlineDays: number;
  complianceCleared: boolean;
  columnId: string;
}

export interface KanbanColumn {
  id: string;
  title: string;
  status: GrantStatus;
  color: string;
}

export interface KanbanProps {
  columns?: KanbanColumn[];
  initialCards?: KanbanCardItem[];
  onCardMove?: (cardId: string, newColumnId: string) => void;
}

const defaultColumns: KanbanColumn[] = [
  { id: "drafting", title: "1. Intake & Drafting", status: "IN_PROGRESS", color: "indigo" },
  { id: "validation", title: "2. Hard Validation Gate", status: "WAITING_HUMAN_APPROVAL", color: "amber" },
  { id: "review", title: "3. Institutional Review", status: "PLAN_LOCKED", color: "purple" },
  { id: "published", title: "4. Governed Published", status: "PUBLISHED", color: "emerald" },
];

export function Kanban({
  columns = defaultColumns,
  initialCards = [],
  onCardMove,
}: KanbanProps) {
  const [cards, setCards] = useState<KanbanCardItem[]>(initialCards);

  const moveCard = (cardId: string, direction: "prev" | "next") => {
    setCards((prev) =>
      prev.map((card) => {
        if (card.id !== cardId) return card;
        const currentIndex = columns.findIndex((c) => c.id === card.columnId);
        const nextIndex =
          direction === "next"
            ? Math.min(currentIndex + 1, columns.length - 1)
            : Math.max(currentIndex - 1, 0);
        const newColId = columns[nextIndex].id;
        if (onCardMove) onCardMove(cardId, newColId);
        return { ...card, columnId: newColId };
      })
    );
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 w-full">
      {columns.map((col, colIdx) => {
        const columnCards = cards.filter((c) => c.columnId === col.id);
        return (
          <div
            key={col.id}
            className="rounded-2xl glass-card p-3 sm:p-4 border border-slate-200 dark:border-slate-800 flex flex-col justify-between"
          >
            {/* Column Header */}
            <div>
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100 dark:border-slate-800/80">
                <div className="flex items-center gap-2">
                  <h4 className="font-display text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                    {col.title}
                  </h4>
                  <span className="w-5 h-5 rounded-full bg-slate-100 dark:bg-slate-800 text-[11px] font-bold text-slate-600 dark:text-slate-400 flex items-center justify-center">
                    {columnCards.length}
                  </span>
                </div>
                <StatusBadge status={col.status} size="sm" showDot={false} />
              </div>

              {/* Cards List */}
              <div className="space-y-3 min-h-[140px]">
                {columnCards.length === 0 ? (
                  <div className="h-28 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 flex items-center justify-center text-xs text-slate-400">
                    No active proposals
                  </div>
                ) : (
                  columnCards.map((card) => (
                    <motion.div
                      layout
                      key={card.id}
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.2 }}
                      className="p-3.5 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 shadow-xs hover:shadow-md transition-all relative group"
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
                        <span className="font-semibold text-indigo-600 dark:text-cyan-400">
                          {card.agency}
                        </span>
                        <span>{card.department}</span>
                      </div>

                      <h5 className="text-xs font-bold text-slate-900 dark:text-slate-100 line-clamp-2 leading-snug">
                        {card.title}
                      </h5>

                      <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-700/60 text-xs">
                        <span className="font-bold text-slate-900 dark:text-white">
                          ₹{card.amountLakhs.toFixed(2)} L
                        </span>

                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                            card.deadlineDays < 15
                              ? "bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-400"
                              : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                          }`}
                        >
                          {card.deadlineDays}d left
                        </span>
                      </div>

                      {/* PI and Move controls */}
                      <div className="flex items-center justify-between mt-2.5 text-[11px] text-slate-500">
                        <span className="flex items-center gap-1 truncate max-w-[120px]">
                          <User className="w-3 h-3 text-slate-400" />
                          <span className="truncate">{card.piName}</span>
                        </span>

                        <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100">
                          {colIdx > 0 && (
                            <button
                              onClick={() => moveCard(card.id, "prev")}
                              className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-600"
                              title="Move to previous stage"
                            >
                              <ArrowLeft className="w-3 h-3" />
                            </button>
                          )}
                          {colIdx < columns.length - 1 && (
                            <button
                              onClick={() => moveCard(card.id, "next")}
                              className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-700 text-indigo-500 hover:text-indigo-600"
                              title="Advance to next stage"
                            >
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  ))
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
