"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  FileText,
  Search,
  Compass,
  BarChart3,
  ShieldAlert,
  ChevronLeft,
  ChevronRight,
  Bell,
  Sun,
  Moon,
  ChevronDown,
  UserCheck,
  Building2,
  CheckCircle2,
  Sparkles,
  Menu,
  X,
  Sliders,
  GitBranch,
  Activity,
  BookOpen,
  Coins,
} from "lucide-react";
import { useThemeContext, Role } from "@/lib/theme";
import { useToast } from "@/lib/toast";

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    theme,
    toggleTheme,
    role,
    displayRole,
    canonicalRole,
    setRole,
    searchOpen,
    setSearchOpen,
    sidebarCollapsed,
    toggleSidebar,
  } = useThemeContext();
  const { toast } = useToast();

  const [roleDropdownOpen, setRoleDropdownOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Grouped navigation — keeps the sidebar scannable for first-time users
  const navGroups = [
    {
      label: "Grant Workflow",
      items: [
        { label: "Dashboard", href: "/", icon: LayoutDashboard },
        { label: "Calls Explorer", href: "/calls", icon: Compass },
        { label: "New Proposal Wizard", href: "/wizard", icon: Sparkles },
        { label: "Funding Pipeline", href: "/pipeline", icon: GitBranch },
      ],
    },
    {
      label: "Analysis",
      items: [
        { label: "Literature & Novelty", href: "/literature", icon: BookOpen },
        { label: "Faculty Profiles", href: "/faculty", icon: UserCheck },
        { label: "Proposal Editor", href: "/editor", icon: FileText },
        { label: "Budget & Compliance", href: "/budget", icon: Coins },
      ],
    },
    {
      label: "Governance",
      items: [
        { label: "Review Gate", href: "/review", icon: CheckCircle2 },
        { label: "Live Agent Graph", href: "/graph", icon: Activity },
        { label: "Audit Trail", href: "/audit", icon: ShieldAlert },
      ],
    },
  ];

  // Flat list for mobile drawer (simpler display)
  const allNavItems = navGroups.flatMap((g) => g.items);

  const roles: { role: Role; label: string; desc: string; dept: string }[] = [
    {
      role: "Dean",
      label: "Dean R&D",
      desc: "Full institutional review, statutory overrides & publication authority",
      dept: "Dean Office",
    },
    {
      role: "HoD",
      label: "Head of Dept (HoD)",
      desc: "Departmental review & peer endorsement for CSE faculty",
      dept: "CSE Dept",
    },
    {
      role: "Faculty",
      label: "Faculty / PI",
      desc: "Proposal drafting, publication profile & personal grant applications",
      dept: "Dr. Amit V. K.",
    },
    {
      role: "Research Office",
      label: "Research Office",
      desc: "Financial ceiling validation, UC pending alerts & agency packaging",
      dept: "Admin Section",
    },
  ];

  // Notifications — no hardcoded fake data; real implementation pending API endpoint
  const sampleNotifications: { id: string; title: string; message: string; time: string; read: boolean }[] = [];

  return (
    <div className="min-h-screen flex bg-[#F3F6FA] dark:bg-[#0B0F19] text-[#1F2937] dark:text-slate-100 font-sans antialiased">
      {/* Skip to Content for Screen Readers & Keyboard Accessibility */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 z-50 px-4 py-2 bg-[#138F91] text-white font-medium rounded-lg shadow-xl ring-2 ring-white transition"
      >
        Skip to main content
      </a>

      {/* ===================================================================== */}
      {/* 1. Collapsible Sidebar (Desktop)                                      */}
      {/* ===================================================================== */}
      <aside
        className={`hidden md:flex flex-col border-r border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-[#0F172A] sticky top-0 h-screen transition-all duration-200 z-40 ${
          sidebarCollapsed ? "w-20" : "w-64"
        }`}
      >
        {/* Sidebar Header Brand Logo */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-[#E2E8F0] dark:border-slate-800">
          <Link href="/" className="flex items-center gap-3 min-w-0" aria-label="KLE Tech Grant Management Home">
            <div className="w-9 h-9 rounded-lg bg-[#142B55] flex items-center justify-center text-white font-bold text-base shadow-xs shrink-0">
              <Sparkles className="w-4 h-4 text-[#138F91]" />
            </div>
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <span className="font-bold text-sm tracking-tight text-[#142B55] dark:text-white block leading-tight truncate">
                  KLE Tech R&D
                </span>
                <span className="text-[11px] font-semibold text-[#138F91] block truncate">
                  Grant Management
                </span>
              </div>
            )}
          </Link>
          <button
            onClick={toggleSidebar}
            className="p-1.5 rounded-lg text-[#64748B] hover:text-[#142B55] dark:hover:text-slate-200 hover:bg-[#F1F5F9] dark:hover:bg-slate-800 transition-colors"
            title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {sidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {/* Sidebar Navigation Links — grouped */}
        <div className="flex-1 py-3 px-3 space-y-4 overflow-y-auto">
          {navGroups.map((group) => (
            <div key={group.label}>
              {!sidebarCollapsed && (
                <p className="px-3 mb-1 text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-500">
                  {group.label}
                </p>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const isActive = pathname === item.href;
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.label}
                      href={item.href}
                      className={`flex items-center gap-3 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors relative ${
                        isActive
                          ? "bg-[#F0FDFA] dark:bg-teal-950/40 text-[#138F91] dark:text-teal-300 font-semibold border-l-4 border-[#138F91]"
                          : "text-[#64748B] dark:text-slate-400 hover:bg-[#F8FAFC] dark:hover:bg-slate-800/50 hover:text-[#142B55] dark:hover:text-white"
                      } ${sidebarCollapsed ? "justify-center px-2" : ""}`}
                      title={sidebarCollapsed ? item.label : undefined}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-[#138F91]" : "text-[#64748B]"}`} />
                      {!sidebarCollapsed && (
                        <span className="truncate flex-1">{item.label}</span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Institutional Footer Pill */}
        <div className="p-3 border-t border-[#E2E8F0] dark:border-slate-800 space-y-2">
          <div
            className={`p-2.5 rounded-lg bg-[#F8FAFC] dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 ${
              sidebarCollapsed ? "text-center p-2" : ""
            }`}
          >
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#138F91] shrink-0" />
              {!sidebarCollapsed && (
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#142B55] dark:text-slate-200 truncate">
                    KLE Technological Univ
                  </p>
                  <p className="text-[10px] text-[#64748B] dark:text-slate-500 truncate">
                    INR Lakhs (₹) • Dean R&D
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </aside>

      {/* ===================================================================== */}
      {/* 2. Main Viewport & Top Bar                                            */}
      {/* ===================================================================== */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Header */}
        <header className="h-16 border-b border-[#E2E8F0] dark:border-slate-800 bg-white/95 dark:bg-[#0F172A]/95 sticky top-0 z-30 px-4 sm:px-8 flex items-center justify-between gap-4 shadow-xs">
          {/* Left: Mobile Toggle & Global Search Pill */}
          <div className="flex items-center gap-3 flex-1 max-w-xl">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2 rounded-lg text-[#64748B] hover:bg-[#F1F5F9] dark:hover:bg-slate-800"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Global Search Button that triggers Cmd+K */}
            <button
              onClick={() => setSearchOpen(true)}
              className="w-full max-w-md flex items-center justify-between px-3.5 py-2 rounded-lg text-xs sm:text-sm bg-[#F3F6FA] dark:bg-slate-800/80 border border-[#E2E8F0] dark:border-slate-700 text-[#64748B] hover:border-[#138F91]/50 transition-colors"
              aria-label="Search grants, faculty, schemes, audit trail (Command+K)"
            >
              <span className="flex items-center gap-2.5 truncate">
                <Search className="w-4 h-4 text-[#64748B]" />
                <span>Search grants, faculty, schemes, audit...</span>
              </span>
              <kbd className="hidden sm:inline-flex items-center gap-0.5 px-2 py-0.5 text-[10px] font-semibold bg-white dark:bg-slate-900 border border-[#CBD5E1] dark:border-slate-700 rounded text-[#64748B]">
                ⌘K
              </kbd>
            </button>
          </div>

          {/* Right: Actions, Notifications, Role Switcher, Theme Toggle */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Notifications Dropdown */}
            <div className="relative">
              <button
                onClick={() => {
                  setNotificationsOpen(!notificationsOpen);
                  setRoleDropdownOpen(false);
                }}
                className="relative p-2 rounded-lg text-[#64748B] hover:text-[#142B55] hover:bg-[#F1F5F9] dark:hover:bg-slate-800 transition-colors"
                title="Notifications"
                aria-label="View notifications"
                aria-expanded={notificationsOpen}
              >
                <Bell className="w-5 h-5" />
                {sampleNotifications.some((n) => !n.read) && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#138F91] ring-2 ring-white" />
                )}
              </button>

              <AnimatePresence>
                {notificationsOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.98 }}
                    transition={{ duration: 0.12 }}
                    className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl shadow-dropdown p-3 z-50 border border-[#E2E8F0] bg-white dark:bg-[#0F172A]"
                  >
                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#E2E8F0] px-1">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#142B55]">
                        Governance Alerts
                      </span>
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#F1F5F9] text-[#64748B]">
                        {sampleNotifications.filter((n) => !n.read).length} unread
                      </span>
                    </div>

                    <div className="space-y-2">
                      {sampleNotifications.length === 0 ? (
                        <p className="text-xs text-[#64748B] text-center py-4">
                          No governance alerts at this time.
                        </p>
                      ) : (
                        sampleNotifications.map((notif) => (
                          <div
                            key={notif.id}
                            className="p-2.5 rounded-lg bg-[#F8FAFC] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-semibold text-[#142B55]">
                                {notif.title}
                              </span>
                              <span className="text-[10px] text-[#64748B]">{notif.time}</span>
                            </div>
                            <p className="text-[11px] text-[#64748B] mt-0.5">
                              {notif.message}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Role Switcher Pill & Dropdown */}
            <div className="relative">
              <button
                onClick={() => {
                  setRoleDropdownOpen(!roleDropdownOpen);
                  setNotificationsOpen(false);
                }}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#F0F4FA] dark:bg-slate-800 border border-[#D9E2F1] dark:border-slate-700 text-[#142B55] dark:text-cyan-300 text-xs font-semibold hover:border-[#138F91] transition-colors shadow-xs"
                aria-label={`Current Role: ${role}. Click to switch role.`}
                aria-expanded={roleDropdownOpen}
              >
                <UserCheck className="w-3.5 h-3.5 text-[#138F91]" />
                <span className="hidden sm:inline text-[#64748B]">Role:</span>
                <span className="font-bold text-[#142B55] dark:text-white">{displayRole || role}</span>
                <ChevronDown className="w-3.5 h-3.5 ml-0.5 text-[#64748B]" />
              </button>

              <AnimatePresence>
                {roleDropdownOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.98 }}
                    transition={{ duration: 0.12 }}
                    className="absolute right-0 mt-2 w-72 rounded-xl shadow-dropdown p-2 z-50 border border-[#E2E8F0] bg-white dark:bg-[#0F172A]"
                  >
                    <div className="px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-[#64748B] border-b border-[#E2E8F0]">
                      Switch Active Role
                    </div>
                    <div className="py-1 space-y-1">
                      {roles.map((r) => {
                        const isCurrent = r.role === role;
                        return (
                          <div
                            key={r.role}
                            onClick={() => {
                              setRole(r.role);
                              setRoleDropdownOpen(false);
                              toast.info("Role Active", `Switched interface context to ${r.label}`);
                            }}
                            className={`p-2.5 rounded-lg cursor-pointer transition-colors flex items-start gap-2.5 ${
                              isCurrent
                                ? "bg-[#F0FDFA] border border-[#99F6E4]"
                                : "hover:bg-[#F8FAFC]"
                            }`}
                          >
                            <div className="mt-0.5 shrink-0">
                              {isCurrent ? (
                                <CheckCircle2 className="w-4 h-4 text-[#138F91]" />
                              ) : (
                                <div className="w-4 h-4 rounded-full border border-[#CBD5E1]" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#142B55] flex items-center justify-between">
                                <span>{r.label}</span>
                                <span className="text-[10px] text-[#64748B] font-normal">{r.dept}</span>
                              </p>
                              <p className="text-[10px] text-[#64748B] mt-0.5 leading-snug">
                                {r.desc}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Dark/Light Mode Toggle Button */}
            <button
              onClick={toggleTheme}
              className="p-2 rounded-lg text-[#64748B] hover:text-[#142B55] hover:bg-[#F1F5F9] transition-colors"
              title={theme === "light" ? "Switch to Dark theme" : "Switch to Light theme"}
              aria-label="Toggle theme"
            >
              {theme === "light" ? (
                <Moon className="w-4 h-4 text-[#142B55]" />
              ) : (
                <Sun className="w-4 h-4 text-amber-400" />
              )}
            </button>
          </div>
        </header>

        {/* Viewport Content */}
        <main id="main-content" className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto" tabIndex={-1}>
          {children}
        </main>
      </div>

      {/* Mobile Drawer Menu */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 md:hidden flex" role="dialog" aria-modal="true" aria-label="Mobile Navigation Menu">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            />
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.2 }}
              className="relative w-72 bg-white dark:bg-[#0F172A] border-r border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg brand-gradient flex items-center justify-center text-white font-bold text-sm">
                      KLE
                    </div>
                    <span className="font-bold text-sm">Dean R&D Portal</span>
                  </div>
                  <button onClick={() => setMobileMenuOpen(false)} aria-label="Close navigation menu" className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="space-y-1">
                  {allNavItems.map((item) => (
                    <Link
                      key={item.label}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <item.icon className="w-4 h-4 text-indigo-500" />
                      <span>{item.label}</span>
                    </Link>
                  ))}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
