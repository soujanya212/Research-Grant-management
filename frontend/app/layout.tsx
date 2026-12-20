import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ThemeProvider } from "@/lib/theme";
import { ToastProvider } from "@/lib/toast";
import { Shell } from "@/components/layout/Shell";
import { CommandPalette } from "@/components/layout/CommandPalette";

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0B0F19" },
  ],
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: "Dean R&D - Research Grant Management System | KLE Technological University",
  description:
    "Autonomous Governed Multi-Agent Research Grant Orchestration Engine with Hard Compliance Gates, Tamper-Evident SHA-256 Audit Trail & Real-Time Analytics for KLE Tech.",
  keywords: [
    "KLE Tech",
    "Research Grant Management",
    "Multi-Agent AI",
    "Dean R&D",
    "DST ANRF",
    "Compliance Gate",
    "Audit Ledger",
    "Grant Orchestration",
  ],
  authors: [{ name: "KLE Technological University - R&D Cell" }],
  creator: "Dean R&D Office",
  publisher: "KLE Technological University",
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: "Dean R&D - Research Grant Management System | KLE Tech",
    description:
      "Enterprise Grant Proposal Orchestration Engine with Multi-Agent Verification, Hard Statutory Gates, and Full Cryptographic Audit Trail.",
    type: "website",
    locale: "en_IN",
    siteName: "KLE Tech Grant Management",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      {/* Theme is set synchronously by ThemeProvider via useEffect reading localStorage.
          suppressHydrationWarning prevents React from warning about the className mismatch
          that occurs when the server renders without a class and the client adds 'dark'. */}
      <body className="font-sans antialiased bg-slate-50 dark:bg-[#0B0F19] text-slate-900 dark:text-slate-100 min-h-screen">
        <ThemeProvider>
          <ToastProvider>
            <CommandPalette />
            <Shell>{children}</Shell>
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
