"use client";

import React from "react";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "navy" | "secondary" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  icon?: React.ReactNode;
  iconPosition?: "left" | "right";
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      children,
      variant = "primary",
      size = "md",
      icon,
      iconPosition = "left",
      loading = false,
      className = "",
      disabled,
      ...props
    },
    ref
  ) => {
    // Base styles: consistent typography, focus ring in teal, smooth transitions
    const baseClasses =
      "inline-flex items-center justify-center font-semibold rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-[#138F91]/25 disabled:opacity-50 disabled:pointer-events-none active:scale-[0.99]";

    // Size variants
    const sizeClasses = {
      sm: "text-xs px-2.5 py-1.5 gap-1.5",
      md: "text-xs sm:text-sm px-3.5 py-2 gap-2",
      lg: "text-sm sm:text-base px-5 py-2.5 gap-2.5",
    };

    // Style variants strictly adhering to institutional palette
    const variantClasses = {
      // Primary Teal Accent CTA
      primary:
        "bg-[#138F91] hover:bg-[#0F7476] text-white shadow-xs",
      // Authoritative Primary Navy
      navy:
        "bg-[#142B55] hover:bg-[#0E1F3D] text-white shadow-xs",
      // Secondary: White with neutral border
      secondary:
        "bg-white hover:bg-[#F8FAFC] text-[#1F2937] border border-[#E2E8F0] shadow-xs",
      // Outline: Transparent with neutral border
      outline:
        "bg-transparent hover:bg-[#F1F5F9] text-[#142B55] border border-[#CBD5E1]",
      // Ghost: Subtle hover only
      ghost:
        "bg-transparent hover:bg-[#F1F5F9] text-[#64748B] hover:text-[#142B55]",
      // Semantic Danger: Red status action
      danger:
        "bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#DC2626] border border-[#FECACA]",
    };

    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={`${baseClasses} ${sizeClasses[size]} ${variantClasses[variant]} ${className}`}
        {...props}
      >
        {loading && (
          <span className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin shrink-0" />
        )}
        {!loading && icon && iconPosition === "left" && (
          <span className="shrink-0">{icon}</span>
        )}
        <span>{children}</span>
        {!loading && icon && iconPosition === "right" && (
          <span className="shrink-0">{icon}</span>
        )}
      </button>
    );
  }
);

Button.displayName = "Button";
