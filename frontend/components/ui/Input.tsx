"use client";

import React from "react";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  icon?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, helperText, icon, className = "", id, ...props }, ref) => {
    const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, "-") : undefined);

    return (
      <div className="w-full space-y-1.5 text-left">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-xs font-semibold uppercase tracking-wider text-[#142B55] dark:text-slate-200"
          >
            {label}
          </label>
        )}
        <div className="relative flex items-center">
          {icon && (
            <span className="absolute left-3 text-[#64748B] dark:text-slate-400 pointer-events-none">
              {icon}
            </span>
          )}
          <input
            id={inputId}
            ref={ref}
            className={`w-full rounded-lg bg-white dark:bg-slate-900 border text-xs sm:text-sm text-[#1F2937] dark:text-white placeholder-[#94A3B8] transition-colors focus:outline-none focus:ring-2 focus:ring-[#138F91]/20 focus:border-[#138F91] disabled:bg-[#F1F5F9] disabled:cursor-not-allowed ${
              icon ? "pl-9 pr-3 py-2" : "px-3 py-2"
            } ${
              error
                ? "border-[#DC2626] focus:border-[#DC2626] focus:ring-[#DC2626]/20 bg-[#FEF2F2]/30"
                : "border-[#E2E8F0] dark:border-slate-800"
            } ${className}`}
            {...props}
          />
        </div>
        {error ? (
          <p className="text-[11px] font-medium text-[#DC2626]">{error}</p>
        ) : helperText ? (
          <p className="text-[11px] text-[#64748B] dark:text-slate-400">{helperText}</p>
        ) : null}
      </div>
    );
  }
);

Input.displayName = "Input";

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, helperText, children, className = "", id, ...props }, ref) => {
    const selectId = id || (label ? label.toLowerCase().replace(/\s+/g, "-") : undefined);

    return (
      <div className="w-full space-y-1.5 text-left">
        {label && (
          <label
            htmlFor={selectId}
            className="block text-xs font-semibold uppercase tracking-wider text-[#142B55] dark:text-slate-200"
          >
            {label}
          </label>
        )}
        <select
          id={selectId}
          ref={ref}
          className={`w-full rounded-lg bg-white dark:bg-slate-900 border text-xs sm:text-sm text-[#1F2937] dark:text-white transition-colors focus:outline-none focus:ring-2 focus:ring-[#138F91]/20 focus:border-[#138F91] px-3 py-2 cursor-pointer disabled:bg-[#F1F5F9] disabled:cursor-not-allowed ${
            error
              ? "border-[#DC2626] focus:border-[#DC2626] focus:ring-[#DC2626]/20"
              : "border-[#E2E8F0] dark:border-slate-800"
          } ${className}`}
          {...props}
        >
          {children}
        </select>
        {error ? (
          <p className="text-[11px] font-medium text-[#DC2626]">{error}</p>
        ) : helperText ? (
          <p className="text-[11px] text-[#64748B] dark:text-slate-400">{helperText}</p>
        ) : null}
      </div>
    );
  }
);

Select.displayName = "Select";
