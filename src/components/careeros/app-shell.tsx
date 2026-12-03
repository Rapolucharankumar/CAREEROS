"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  LayoutDashboard,
  Compass,
  Map,
  GraduationCap,
  Hammer,
  Trophy,
  IdCard,
  Briefcase,
  Bot,
  Settings,
  Menu,
  Cpu,
  Database,
  Activity,
  LogOut,
  AlertTriangle,
} from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useWorkspace } from "./workspace-provider";
import { DemoJourneyTrigger } from "./demo-journey-sheet";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/discover", label: "Discover", icon: Compass },
  { href: "/roadmap", label: "My Roadmap", icon: Map },
  { href: "/learn", label: "Learn & Upskill", icon: GraduationCap },
  { href: "/build", label: "Build & Showcase", icon: Hammer },
  { href: "/opportunities", label: "Opportunities", icon: Trophy },
  { href: "/identity", label: "Professional Identity", icon: IdCard },
  { href: "/jobs", label: "Internships & Jobs", icon: Briefcase },
  { href: "/agent", label: "AI Career Agent", icon: Bot, highlight: true },
  { href: "/settings", label: "Settings", icon: Settings },
];

function SidebarContent({
  onNavigate,
  onSignOut,
}: {
  onNavigate?: () => void;
  onSignOut: () => void;
}) {
  const pathname = usePathname();
  const { snapshot } = useWorkspace();
  const activeProject = snapshot.projects.find((p) => p.status === "in_progress");
  const openGapsCount = snapshot.skills.filter((s) => s.gap > 0).length;

  return (
    <div className="flex h-full flex-col justify-between bg-[#070B15] text-slate-200 select-none">
      <div>
        {/* Brand Header */}
        <div className="flex items-center gap-3 px-4 py-5 border-b border-white/[0.06]">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-violet-600 shadow-inner">
            <Cpu className="h-4 w-4 text-white" />
          </div>
          <div>
            <div className="text-sm font-semibold tracking-wider text-slate-50">
              CAREEROS
            </div>
            <div className="font-mono text-[10px] tracking-[0.14em] text-slate-400">
              {snapshot.accessMode === "demo" ? "DEMO SANDBOX" : "LIVE WORKSPACE"}
            </div>
          </div>
        </div>

        {/* Navigation Links */}
        <nav aria-label="CareerOS Modules" className="px-2.5 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);

            let badgeText: string | null = null;
            if (item.href === "/learn" && openGapsCount > 0) {
              badgeText = `${openGapsCount}`;
            } else if (item.href === "/build" && activeProject) {
              badgeText = "ACTIVE";
            } else if (item.href === "/roadmap" && snapshot.roadmap) {
              badgeText = `${snapshot.roadmap.completionPct}%`;
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                className={cn(
                  "relative flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors",
                  isActive
                    ? "text-white"
                    : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-100"
                )}
              >
                {isActive ? (
                  <motion.span
                    layoutId="careeros-nav-pill"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                    className={cn(
                      "absolute inset-0 rounded-xl border",
                      item.highlight
                        ? "border-violet-500/35 bg-gradient-to-r from-violet-500/20 to-blue-500/15"
                        : "border-blue-500/30 bg-blue-500/15"
                    )}
                  />
                ) : null}
                <span className="relative flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      isActive
                        ? item.highlight
                          ? "text-violet-300"
                          : "text-blue-400"
                        : item.highlight
                        ? "text-violet-400/80"
                        : "text-slate-400"
                    )}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {badgeText ? (
                  <span
                    className={cn(
                      "relative rounded-full px-1.5 py-0.5 font-mono text-[10px] tabular-nums",
                      isActive
                        ? "bg-white/10 text-slate-100"
                        : "bg-white/[0.04] text-slate-400"
                    )}
                  >
                    {badgeText}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Student Readiness & Auth Footer Card */}
      <div className="p-3 border-t border-white/[0.06] space-y-2">
        <div className="rounded-xl border border-white/[0.08] bg-[#0B1120] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-100 truncate">
                {snapshot.profile.displayName}
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {snapshot.activeGoal?.targetRole ?? "Onboarding Pending"}
              </div>
            </div>
            <div className="font-mono text-sm font-semibold text-blue-400 tabular-nums">
              {snapshot.progress.overallReadinessScore}%
            </div>
          </div>
          <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-blue-500 to-violet-500 transition-all duration-500"
              style={{ width: `${snapshot.progress.overallReadinessScore}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
            <span className="inline-flex items-center gap-1">
              <Database className="h-3 w-3 text-slate-500" />
              {snapshot.accessMode === "live" ? "Supabase RLS" : "Demo Local"}
            </span>
            <span className="inline-flex items-center gap-1">
              <Activity
                className={cn(
                  "h-3 w-3",
                  snapshot.runtimeStatus.aiMode === "gemini"
                    ? "text-emerald-400"
                    : "text-amber-400"
                )}
              />
              {snapshot.runtimeStatus.aiMode === "gemini" ? "Gemini Live" : "Fallback AI"}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onSignOut}
          className="w-full flex items-center justify-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-xs text-slate-300 hover:bg-white/[0.07] hover:text-white transition-colors cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>{snapshot.accessMode === "demo" ? "Exit Demo Mode" : "Sign Out"}</span>
        </button>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { snapshot, isMutating } = useWorkspace();

  const handleSignOut = async () => {
    await fetch("/api/auth/signout", { method: "POST" });
    router.push("/auth");
    router.refresh();
  };

  return (
    <div className="min-h-[100dvh] flex flex-col lg:flex-row">
      {/* Desktop Rail */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:border-r lg:border-white/[0.07] lg:sticky lg:top-0 lg:h-[100dvh]">
        <SidebarContent onSignOut={handleSignOut} />
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Explicit Demo Mode Isolation Banner */}
        {snapshot.accessMode === "demo" ? (
          <div className="bg-amber-500/15 border-b border-amber-500/30 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-100">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0" />
              <span>
                <strong>DEMO MODE ACTIVE:</strong> Viewing isolated sample profile (Alex). Not
                connected to your real student account.
              </span>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="rounded-full border border-amber-400/40 bg-amber-500/20 px-3 py-0.5 text-[11px] font-medium text-amber-100 hover:bg-amber-500/30 cursor-pointer"
            >
              Exit Demo & Sign In
            </button>
          </div>
        ) : null}

        {/* Sticky Top Command Bar */}
        <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#060913]/85 backdrop-blur-xl">
          <div className="flex h-14 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 min-w-0">
              <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                <SheetTrigger asChild>
                  <button
                    type="button"
                    aria-label="Open navigation menu"
                    className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-slate-200 hover:bg-white/[0.08]"
                  >
                    <Menu className="h-4 w-4" />
                  </button>
                </SheetTrigger>
                <SheetContent
                  side="left"
                  className="w-68 p-0 bg-[#070B15] border-r border-white/[0.08]"
                >
                  <SheetTitle className="sr-only">CareerOS Navigation</SheetTitle>
                  <SidebarContent
                    onNavigate={() => setMobileOpen(false)}
                    onSignOut={handleSignOut}
                  />
                </SheetContent>
              </Sheet>

              <div className="flex items-center gap-2 min-w-0">
                <span className="hidden sm:inline-block font-mono text-[11px] uppercase tracking-[0.14em] text-slate-500">
                  Target Vector
                </span>
                <span className="truncate rounded-full border border-blue-500/25 bg-blue-500/10 px-2.5 py-0.5 text-xs font-medium text-blue-300">
                  {snapshot.activeGoal?.targetRole ?? "Onboarding Pending"}
                </span>
                {isMutating ? (
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-violet-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-violet-400 animate-ping" />
                    Syncing...
                  </span>
                ) : null}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <DemoJourneyTrigger />
              <Link
                href="/agent"
                className="inline-flex items-center gap-1.5 rounded-full border border-blue-500/35 bg-blue-600/90 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-500 transition-colors"
              >
                <Bot className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">AI Career Agent</span>
                <span className="sm:hidden">Agent</span>
              </Link>
            </div>
          </div>
        </header>

        {/* Page Container */}
        <main className="flex-1 w-full max-w-[1380px] mx-auto px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
