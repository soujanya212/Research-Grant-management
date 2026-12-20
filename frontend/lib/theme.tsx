"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export type CanonicalRole = "FACULTY" | "HOD" | "RESEARCH_OFFICE" | "DEAN_RD";
export type Role = "Faculty" | "HoD" | "Dean" | "Research Office" | "Dean R&D";
export type Theme = "light" | "dark";

export interface RolePermissions {
  can_review: boolean;
  can_inspect_evidence: boolean;
  can_reject: boolean;
  can_edit: boolean;
  can_override: boolean;
  can_approve: boolean;
  can_publish: boolean;
  can_rollback: boolean;
  institution_wide: boolean;
}

const PERMISSION_DEFAULTS: Record<CanonicalRole, RolePermissions> = {
  DEAN_RD: {
    can_review: true,
    can_inspect_evidence: true,
    can_reject: true,
    can_edit: true,
    can_override: true,
    can_approve: true,
    can_publish: true,
    can_rollback: true,
    institution_wide: true,
  },
  RESEARCH_OFFICE: {
    can_review: true,
    can_inspect_evidence: true,
    can_reject: true,
    can_edit: true,
    can_override: true,
    can_approve: true,
    can_publish: false,
    can_rollback: true,
    institution_wide: true,
  },
  HOD: {
    can_review: true,
    can_inspect_evidence: true,
    can_reject: true,
    can_edit: true,
    can_override: false,
    can_approve: false,
    can_publish: false,
    can_rollback: false,
    institution_wide: false,
  },
  FACULTY: {
    can_review: true,
    can_inspect_evidence: true,
    can_reject: false,
    can_edit: true,
    can_override: false,
    can_approve: false,
    can_publish: false,
    can_rollback: false,
    institution_wide: false,
  },
};

export function toCanonicalRole(roleStr: string): CanonicalRole {
  const norm = (roleStr || "").trim().toUpperCase();
  if (norm.includes("DEAN")) return "DEAN_RD";
  if (norm.includes("HOD") || norm.includes("HEAD")) return "HOD";
  if (norm.includes("RESEARCH")) return "RESEARCH_OFFICE";
  return "FACULTY";
}

export function toDisplayRole(canon: CanonicalRole | string): string {
  const c = typeof canon === "string" ? toCanonicalRole(canon) : canon;
  switch (c) {
    case "DEAN_RD":
      return "Dean R&D";
    case "HOD":
      return "Head of Department (HoD)";
    case "RESEARCH_OFFICE":
      return "Research Office";
    case "FACULTY":
    default:
      return "Faculty Member";
  }
}

interface ThemeContextType {
  theme: Theme;
  toggleTheme: () => void;
  role: Role;
  canonicalRole: CanonicalRole;
  displayRole: string;
  permissions: RolePermissions;
  token: string | null;
  setRole: (role: Role) => Promise<void>;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebar: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>("light");
  const [role, setRoleState] = useState<Role>("Dean");
  const [token, setToken] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mounted, setMounted] = useState(false);

  const canonicalRole = toCanonicalRole(role);
  const displayRole = toDisplayRole(canonicalRole);
  const permissions = PERMISSION_DEFAULTS[canonicalRole];

  useEffect(() => {
    // Initial theme detection: enterprise light default
    const savedTheme = localStorage.getItem("kle-theme") as Theme | null;
    const initialTheme = savedTheme || "light";
    setTheme(initialTheme);
    if (initialTheme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }

    // Role detection: default to Dean R&D if not explicitly configured
    const savedRole = localStorage.getItem("kle-role") as Role | null;
    const initialRole = savedRole || "Dean";
    setRoleState(initialRole);

    const savedToken = localStorage.getItem("kle-token");
    if (savedToken) {
      setToken(savedToken);
    } else {
      // Obtain official session token from server
      syncServerToken(initialRole);
    }

    setMounted(true);
  }, []);

  const syncServerToken = async (targetRole: Role) => {
    try {
      const canon = toCanonicalRole(targetRole);
      const res = await fetch("http://127.0.0.1:8000/api/auth/switch-role", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: canon }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.token) {
          setToken(data.token);
          localStorage.setItem("kle-token", data.token);
          localStorage.setItem("kle-role", data.display_role || targetRole);
          localStorage.setItem("kle-dept", data.department || "Dean Office");
          localStorage.setItem("kle-canonical-role", data.canonical_role);
        }
      }
    } catch {
      // Fallback offline handling
    }
  };

  const toggleTheme = () => {
    const nextTheme: Theme = theme === "light" ? "dark" : "light";
    setTheme(nextTheme);
    localStorage.setItem("kle-theme", nextTheme);
    if (nextTheme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  };

  const handleSetRole = async (newRole: Role) => {
    setRoleState(newRole);
    localStorage.setItem("kle-role", newRole);
    const canon = toCanonicalRole(newRole);
    localStorage.setItem("kle-canonical-role", canon);
    const dept = canon === "DEAN_RD" ? "Dean Office" : canon === "HOD" ? "CSE" : canon === "RESEARCH_OFFICE" ? "Admin Section" : "CSE";
    localStorage.setItem("kle-dept", dept);
    await syncServerToken(newRole);
  };

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => !prev);
  };

  // Keyboard shortcut listener for Cmd+K / Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        toggleTheme,
        role,
        canonicalRole,
        displayRole,
        permissions,
        token,
        setRole: handleSetRole,
        searchOpen,
        setSearchOpen,
        sidebarCollapsed,
        setSidebarCollapsed,
        toggleSidebar,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useThemeContext() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useThemeContext must be used within a ThemeProvider");
  }
  return context;
}
