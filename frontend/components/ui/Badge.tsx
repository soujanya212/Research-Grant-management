"use client";

import React from "react";

export type BadgeVariant =
  | "approved"
  | "compliant"
  | "pending"
  | "rejected"
  | "failed"
  | "teal"
  | "navy"
  | "neutral";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: "sm" | "md";
  dot?: boolean;
}

export function Badge({
  children,
  variant = "neutral",
  size = "md",
  dot = false,
  className = "",
  ...props
}: BadgeProps) {
  const sizeClasses = {
    sm: "text-[10px] px-2 py-0.5 gap-1",
    md: "text-xs px-2.5 py-1 gap-1.5",
  };

  // Strict semantic styling adhering to institutional palette
  const variantClasses: Record<BadgeVariant, { container: string; dot: string }> = {
    // Green: approved, compliant, successful
    approved: {
      container: "bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]",
      dot: "bg-[#059669]",
    },
    compliant: {
      container: "bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]",
      dot: "bg-[#059669]",
    },
    // Amber: pending, needs attention
    pending: {
      container: "bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]",
      dot: "bg-[#D97706]",
    },
    // Red: rejected, failed, flagged
    rejected: {
      container: "bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]",
      dot: "bg-[#DC2626]",
    },
    failed: {
      container: "bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]",
      dot: "bg-[#DC2626]",
    },
    // Primary Teal Accent
    teal: {
      container: "bg-[#F0FDFA] text-[#0F7476] border border-[#99F6E4]",
      dot: "bg-[#138F91]",
    },
    // Primary Navy Accent
    navy: {
      container: "bg-[#F0F4FA] text-[#142B55] border border-[#B3C5E3]",
      dot: "bg-[#142B55]",
    },
    // Neutral Grey
    neutral: {
      container: "bg-[#F1F5F9] text-[#334155] border border-[#CBD5E1]",
      dot: "bg-[#64748B]",
    },
  };

  const style = variantClasses[variant] || variantClasses.neutral;

  return (
    <span
      className={`inline-flex items-center font-semibold rounded-full tracking-wide shrink-0 ${sizeClasses[size]} ${style.container} ${className}`}
      {...props}
    >
      {dot && (
        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${style.dot}`} />
      )}
      <span>{children}</span>
    </span>
  );
}
