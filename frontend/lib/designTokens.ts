/**
 * Institutional Design System Tokens
 * Research Grant Management System — KLE Technological University
 *
 * Primary visual reference: Enterprise university research office dashboard
 * - Background: Light grey-blue (#F3F6FA)
 * - Card surface: Pure white (#FFFFFF)
 * - Primary Navy: #142B55 (headings, primary branding, authoritative chrome)
 * - Primary Teal: #138F91 (primary action accent, active tabs, highlights)
 * - Main text: #1F2937
 * - Secondary text: #64748B
 * - Subtle border: #E2E8F0
 *
 * Status Rules (Strict Semantic Mapping):
 * - Green (approved, compliant, successful): #059669 / #10B981
 * - Amber (pending, in progress, attention): #D97706 / #F59E0B
 * - Red (rejected, failed, flagged, ceiling breach): #DC2626 / #EF4444
 */

export const colors = {
  // Brand Archetype
  navy: {
    50: "#F0F4FA",
    100: "#D9E2F1",
    200: "#B3C5E3",
    300: "#8CA8D5",
    400: "#4D77BA",
    500: "#25529A",
    600: "#1D417B",
    700: "#183665",
    800: "#142B55", // Primary Navy
    900: "#0E1F3D",
    950: "#081224",
    DEFAULT: "#142B55",
  },
  teal: {
    50: "#F0FDFA",
    100: "#CCFBF1",
    200: "#99F6E4",
    300: "#5EEAD4",
    400: "#2DD4BF",
    500: "#138F91", // Primary Teal
    600: "#0F7476",
    700: "#0C5B5C",
    800: "#0A4546",
    900: "#073233",
    DEFAULT: "#138F91",
  },
  // Surfaces
  surface: {
    background: "#F3F6FA",
    card: "#FFFFFF",
    sidebar: "#FFFFFF",
    header: "#FFFFFF",
    hover: "#F8FAFC",
    active: "#F1F5F9",
  },
  // Typography
  text: {
    primary: "#1F2937",    // Main body text
    heading: "#142B55",    // Deep navy for all titles/headers
    secondary: "#64748B",  // Neutral grey for metadata/labels
    muted: "#94A3B8",      // Captions & placeholders
    white: "#FFFFFF",
  },
  // Borders
  border: {
    DEFAULT: "#E2E8F0",
    subtle: "#EDF2F7",
    strong: "#CBD5E1",
    teal: "#138F91",
    navy: "#142B55",
  },
  // Status Semantics (Strictly limited to meaningful states)
  status: {
    approved: {
      text: "#065F46",
      bg: "#ECFDF5",
      border: "#A7F3D0",
      dot: "#059669",
    },
    compliant: {
      text: "#065F46",
      bg: "#ECFDF5",
      border: "#A7F3D0",
      dot: "#059669",
    },
    pending: {
      text: "#92400E",
      bg: "#FFFBEB",
      border: "#FDE68A",
      dot: "#D97706",
    },
    needsAttention: {
      text: "#92400E",
      bg: "#FFFBEB",
      border: "#FDE68A",
      dot: "#D97706",
    },
    rejected: {
      text: "#991B1B",
      bg: "#FEF2F2",
      border: "#FECACA",
      dot: "#DC2626",
    },
    failed: {
      text: "#991B1B",
      bg: "#FEF2F2",
      border: "#FECACA",
      dot: "#DC2626",
    },
    neutral: {
      text: "#334155",
      bg: "#F1F5F9",
      border: "#CBD5E1",
      dot: "#64748B",
    },
  },
} as const;

export const shadows = {
  card: "0 1px 3px 0 rgba(0, 0, 0, 0.04), 0 1px 2px -1px rgba(0, 0, 0, 0.04)",
  cardHover: "0 4px 6px -1px rgba(20, 43, 85, 0.06), 0 2px 4px -2px rgba(20, 43, 85, 0.04)",
  dropdown: "0 10px 15px -3px rgba(20, 43, 85, 0.08), 0 4px 6px -4px rgba(20, 43, 85, 0.04)",
  modal: "0 20px 25px -5px rgba(20, 43, 85, 0.1), 0 8px 10px -6px rgba(20, 43, 85, 0.05)",
} as const;

export const typography = {
  h1: "text-2xl sm:text-3xl font-bold tracking-tight text-[#142B55]",
  h2: "text-xl sm:text-2xl font-bold text-[#142B55]",
  h3: "text-lg font-bold text-[#142B55]",
  h4: "text-sm sm:text-base font-semibold text-[#142B55]",
  subtitle: "text-xs sm:text-sm text-[#64748B]",
  body: "text-xs sm:text-sm text-[#1F2937]",
  caption: "text-[11px] text-[#64748B]",
  metric: "text-2xl sm:text-3xl font-extrabold font-mono text-[#142B55]",
} as const;
