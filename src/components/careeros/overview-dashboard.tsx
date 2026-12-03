"use client";

import React, { useSyncExternalStore } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  CartesianGrid,
} from "recharts";
import {
  ArrowUpRight,
  Bot,
  CheckCircle2,
  Circle,
  Compass,
  Flame,
  Hammer,
  Layers,
  Sparkles,
  Trophy,
  Zap,
  Briefcase,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/components/careeros/workspace-provider";
import {
  MetricTile,
  StatusPill,
  SurfacePanel,
} from "@/components/careeros/ui-primitives";

const emptySubscribe = () => () => {};

export function OverviewDashboard() {
  const { snapshot, runAction, isMutating } = useWorkspace();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const {
    profile,
    activeGoal,
    progress,
    skills,
    milestones,
    learningMissions,
    projects,
    opportunities,
    jobs,
    publicJobPortals,
  } = snapshot;

  const skillChartData = skills.slice(0, 7).map((s) => ({
    name: s.name.length > 14 ? `${s.name.slice(0, 12)}..` : s.name,
    Current: s.proficiency,
    Target: s.targetProficiency,
  }));

  const activeProject = projects.find((p) => p.status === "in_progress") ?? projects[0] ?? null;
  const upcomingMilestones = milestones.filter((m) => m.status !== "completed").slice(0, 3);
  const completedMissions = learningMissions.filter((m) => m.status === "completed").length;
  const totalXp = learningMissions.reduce((acc, m) => acc + m.xpEarned, 0);
  const topOpp = opportunities[0];
  const topJob = jobs[0];

  return (
    <div className="space-y-6">
      {!profile.onboardingCompleted ? (
        <SurfacePanel className="border-amber-500/30">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <StatusPill tone="amber" label="Onboarding Required" />
              <h2 className="text-lg font-semibold text-slate-50">
                Calibrate your real CareerOS profile
              </h2>
              <p className="text-sm text-slate-400">
                Your account starts completely clean. Enter your real education background,
                interests, and baseline skills in Discover to generate personalized AI roadmaps and
                skill gap analysis.
              </p>
            </div>
            <Button asChild className="rounded-full bg-blue-600 hover:bg-blue-500 text-white px-5">
              <Link href="/discover">
                Complete Onboarding
                <ArrowUpRight className="ml-1.5 h-4 w-4" />
              </Link>
            </Button>
          </div>
        </SurfacePanel>
      ) : null}

      {/* Top Bento Row */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-8"
        >
          <SurfacePanel className="h-full" innerClassName="h-full flex flex-col justify-between gap-6">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusPill
                    tone="blue"
                    icon={<Sparkles className="h-3 w-3" />}
                    label={
                      profile.degreeProgram
                        ? `${profile.degreeProgram}${profile.currentSemester ? ` · ${profile.currentSemester}` : ""}`
                        : "Education pending onboarding"
                    }
                  />
                  {activeGoal ? (
                    <StatusPill
                      tone="violet"
                      label={`Goal: ${activeGoal.targetRole} (${activeGoal.fitScore}% Fit)`}
                    />
                  ) : null}
                </div>
                <h1 className="text-2xl font-semibold tracking-tight text-slate-50 sm:text-3xl">
                  Welcome, {profile.displayName}
                </h1>
                <p className="text-sm text-slate-400 max-w-xl leading-relaxed">
                  {activeGoal?.suitabilitySummary ??
                    "No target career path selected yet. Complete onboarding in Discover to evaluate your profile against real engineering tracks."}
                </p>
              </div>

              <div className="shrink-0 rounded-2xl border border-blue-500/25 bg-[#080E1D] px-5 py-4 text-center sm:min-w-[164px]">
                <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-slate-400">
                  Career Readiness
                </div>
                <div className="mt-1 text-4xl font-semibold tracking-tight text-slate-50 tabular-nums">
                  {progress.overallReadinessScore}
                  <span className="text-lg text-blue-400">%</span>
                </div>
                <div className="mt-2 h-1.5 w-full rounded-full bg-white/[0.07] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-blue-500 via-violet-500 to-emerald-400 transition-all duration-700"
                    style={{ width: `${progress.overallReadinessScore}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <MetricTile
                label="Skill Coverage"
                value={`${progress.skillCoveragePct}%`}
                sublabel={skills.length > 0 ? `${skills.filter((s) => s.gap > 0).length} gaps active` : "No skills rated yet"}
                accent="blue"
                progress={progress.skillCoveragePct}
              />
              <MetricTile
                label="Roadmap"
                value={`${progress.roadmapCompletionPct}%`}
                sublabel={milestones.length > 0 ? `${milestones.filter((m) => m.status === "completed").length}/${milestones.length} phases` : "No roadmap yet"}
                accent="violet"
                progress={progress.roadmapCompletionPct}
              />
              <MetricTile
                label="Portfolio"
                value={`${progress.portfolioStrengthPct}%`}
                sublabel={projects.length > 0 ? `${projects.length} project(s)` : "No projects yet"}
                accent="emerald"
                progress={progress.portfolioStrengthPct}
              />
              <MetricTile
                label="Identity ATS"
                value={`${progress.identityStrengthPct}%`}
                sublabel={snapshot.resume ? "Resume saved" : "No resume yet"}
                accent="blue"
                progress={progress.identityStrengthPct}
              />
              <MetricTile
                label="Momentum"
                value={`${progress.opportunityMomentumPct}%`}
                sublabel={`${snapshot.achievements.length} badge(s)`}
                accent="amber"
                progress={progress.opportunityMomentumPct}
              />
            </div>

            {/* AI Next-Best-Action */}
            <div className="rounded-xl border border-violet-500/30 bg-gradient-to-r from-violet-500/10 via-blue-500/10 to-transparent p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.14em] text-violet-300">
                  <Zap className="h-3.5 w-3.5 text-violet-400" />
                  Next-Best-Action · {progress.nextBestAction.module}
                </div>
                <div className="text-sm font-semibold text-slate-50">
                  {progress.nextBestAction.title}
                </div>
                <p className="text-xs text-slate-300">{progress.nextBestAction.reason}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  asChild
                  size="sm"
                  className="rounded-full bg-blue-600 hover:bg-blue-500 text-white"
                >
                  <Link href={progress.nextBestAction.href}>
                    Open {progress.nextBestAction.module}
                    <ArrowUpRight className="ml-1 h-3.5 w-3.5" />
                  </Link>
                </Button>
                <Button
                  asChild
                  size="sm"
                  variant="outline"
                  className="rounded-full border-white/15 bg-white/[0.04] hover:bg-white/[0.09]"
                >
                  <Link href="/agent">
                    <Bot className="mr-1.5 h-3.5 w-3.5 text-violet-300" />
                    Ask Agent
                  </Link>
                </Button>
              </div>
            </div>
          </SurfacePanel>
        </motion.div>

        {/* Cross-Module Intelligence Feed */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-4"
        >
          <SurfacePanel className="h-full" innerClassName="h-full flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-blue-400">
                  Activity Stream
                </div>
                <h2 className="text-base font-semibold text-slate-50">
                  Cross-Module Updates
                </h2>
              </div>
              <Layers className="h-4 w-4 text-slate-400" />
            </div>

            {progress.intelligenceEvents.length > 0 ? (
              <div className="space-y-2.5 flex-1 max-h-[340px] overflow-y-auto pr-1">
                {progress.intelligenceEvents.slice(0, 6).map((evt) => (
                  <div
                    key={evt.id}
                    className="rounded-xl border border-white/[0.06] bg-[#0B1120] p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-100 truncate">
                        {evt.trigger}
                      </span>
                      <span className="font-mono text-[10px] text-slate-500 shrink-0">
                        {evt.modulesAffected.length} modules
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">{evt.summary}</p>
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {evt.modulesAffected.slice(0, 4).map((mod) => (
                        <span
                          key={mod}
                          className="rounded-md bg-white/[0.04] px-1.5 py-0.5 text-[10px] text-blue-300"
                        >
                          {mod}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex-1 flex items-center justify-center rounded-xl border border-dashed border-white/10 p-6 text-center">
                <p className="text-xs text-slate-400">
                  No recorded activity yet. Complete onboarding or execute a module action to log
                  real cross-module updates.
                </p>
              </div>
            )}

            <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between text-xs text-slate-400">
              <span>{snapshot.achievements.length} achievement(s)</span>
              <Link href="/discover" className="text-blue-400 hover:text-blue-300 inline-flex items-center gap-1">
                <Compass className="h-3.5 w-3.5" />
                Discover Paths
              </Link>
            </div>
          </SurfacePanel>
        </motion.div>
      </div>

      {/* Middle Row: Skill Chart + Active Project */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <SurfacePanel className="lg:col-span-7">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between mb-4">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-blue-400">
                Skill Telemetry
              </div>
              <h2 className="text-base font-semibold text-slate-50">
                {activeGoal
                  ? `Your Skills vs. ${activeGoal.targetRole} Benchmark`
                  : "Skill Proficiency Overview"}
              </h2>
            </div>
            <Link
              href="/learn"
              className="text-xs text-blue-400 hover:text-blue-300 inline-flex items-center gap-1"
            >
              View Skill Matrix <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {skills.length > 0 ? (
            <div className="h-[260px] w-full">
              {mounted ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={skillChartData} margin={{ top: 8, right: 12, left: -18, bottom: 8 }}>
                    <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fill: "#94a3b8", fontSize: 11 }}
                      axisLine={{ stroke: "rgba(255,255,255,0.08)" }}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fill: "#94a3b8", fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <RechartsTooltip
                      contentStyle={{
                        backgroundColor: "#0B101D",
                        borderColor: "rgba(255,255,255,0.12)",
                        borderRadius: "10px",
                        fontSize: "12px",
                        color: "#e2e8f0",
                      }}
                    />
                    <Bar dataKey="Current" fill="#3b82f6" radius={[5, 5, 0, 0]} />
                    <Bar dataKey="Target" fill="rgba(139, 92, 246, 0.35)" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full w-full rounded-xl bg-white/[0.02] animate-pulse" />
              )}
            </div>
          ) : (
            <div className="h-[220px] rounded-xl border border-dashed border-white/10 flex flex-col items-center justify-center p-6 text-center space-y-2">
              <p className="text-xs text-slate-400">
                No skills assessed yet. Complete onboarding in Discover to populate your skill
                matrix.
              </p>
              <Button asChild size="sm" variant="outline">
                <Link href="/discover">Assess Skills</Link>
              </Button>
            </div>
          )}
        </SurfacePanel>

        <SurfacePanel className="lg:col-span-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-emerald-400">
                Build & Showcase
              </div>
              <h2 className="text-base font-semibold text-slate-50">Active Project</h2>
            </div>
            <Link
              href="/build"
              className="text-xs text-blue-400 hover:text-blue-300 inline-flex items-center gap-1"
            >
              All Projects <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {activeProject ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-white/[0.07] bg-[#0B1120] p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-slate-50">
                      {activeProject.title}
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">{activeProject.tagline}</p>
                  </div>
                  <StatusPill
                    tone={activeProject.status === "in_progress" ? "blue" : "emerald"}
                    icon={<Hammer className="h-3 w-3" />}
                    label={activeProject.status.replace("_", " ")}
                  />
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {activeProject.skills.map((s) => (
                    <span
                      key={s.skillId}
                      className="rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[11px] text-slate-300"
                    >
                      {s.skillName} +{s.proficiencyBoost}%
                    </span>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                {activeProject.milestones.map((ms) => (
                  <button
                    key={ms.id}
                    type="button"
                    disabled={isMutating}
                    onClick={() =>
                      runAction("/api/build", {
                        action: "toggle_milestone",
                        projectId: activeProject.id,
                        milestoneId: ms.id,
                      })
                    }
                    className="w-full flex items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-[#0B1120] px-3.5 py-2.5 text-left hover:border-blue-500/35 hover:bg-blue-500/[0.06] transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      {ms.completed ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                      ) : (
                        <Circle className="h-4 w-4 text-blue-400 shrink-0" />
                      )}
                      <span
                        className={
                          ms.completed
                            ? "text-xs text-slate-400 line-through truncate"
                            : "text-xs font-medium text-slate-100 truncate"
                        }
                      >
                        {ms.title}
                      </span>
                    </span>
                    <span className="font-mono text-[10px] text-blue-300 shrink-0">
                      {ms.completed ? "DONE" : "COMPLETE"}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-white/10 p-6 text-center space-y-3">
              <p className="text-xs text-slate-400">
                No projects started yet. Generate a practical AI project blueprint targeting your
                top skill gaps.
              </p>
              <Button asChild size="sm" variant="outline">
                <Link href="/build">Open Build & Showcase</Link>
              </Button>
            </div>
          )}
        </SurfacePanel>
      </div>

      {/* Bottom Row */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <SurfacePanel>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-100">Upcoming Milestones</h2>
            <Link href="/roadmap" className="text-xs text-blue-400 hover:text-blue-300">
              Roadmap
            </Link>
          </div>
          <div className="space-y-2.5">
            {upcomingMilestones.length > 0 ? (
              upcomingMilestones.map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl border border-white/[0.06] bg-[#0B1120] p-3 space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] text-blue-400">
                      DAY {m.phaseDay} · WEEK {m.weekNumber}
                    </span>
                    <StatusPill
                      tone={m.status === "active" ? "blue" : "neutral"}
                      label={m.status}
                    />
                  </div>
                  <div className="text-xs font-medium text-slate-100">{m.title}</div>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-400">
                {milestones.length === 0
                  ? "No roadmap generated yet. Select a goal in Discover."
                  : "All roadmap milestones cleared."}
              </p>
            )}
          </div>
        </SurfacePanel>

        <SurfacePanel>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-100">Learning Missions</h2>
            <Link href="/learn" className="text-xs text-blue-400 hover:text-blue-300">
              {completedMissions}/{learningMissions.length} · {totalXp} XP
            </Link>
          </div>
          <div className="space-y-2.5">
            {learningMissions.length > 0 ? (
              learningMissions.slice(0, 3).map((lp) => (
                <div
                  key={lp.id}
                  className="rounded-xl border border-white/[0.06] bg-[#0B1120] p-3 flex items-start justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-100 truncate">
                      {lp.missionTitle}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{lp.skillName}</div>
                  </div>
                  <StatusPill
                    tone={lp.status === "completed" ? "emerald" : "amber"}
                    icon={<Flame className="h-3 w-3" />}
                    label={lp.status === "completed" ? "Done" : "Pending"}
                  />
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-400">
                No learning missions yet. Complete onboarding or generate missions in Learn &
                Upskill.
              </p>
            )}
          </div>
        </SurfacePanel>

        <SurfacePanel>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-100">Programs & Job Portals</h2>
            <Link href="/opportunities" className="text-xs text-blue-400 hover:text-blue-300">
              Explore
            </Link>
          </div>
          <div className="space-y-2.5">
            {topOpp ? (
              <Link
                href="/opportunities"
                className="block rounded-xl border border-white/[0.06] bg-[#0B1120] p-3 hover:border-blue-500/30 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase text-violet-300">
                    <Trophy className="h-3 w-3" /> {topOpp.category}
                  </span>
                  <span className="font-mono text-xs font-semibold text-emerald-400">
                    {topOpp.match.matchScore}% match
                  </span>
                </div>
                <div className="text-xs font-medium text-slate-100 mt-1">{topOpp.title}</div>
              </Link>
            ) : null}

            {topJob ? (
              <Link
                href="/jobs"
                className="block rounded-xl border border-white/[0.06] bg-[#0B1120] p-3 hover:border-blue-500/30 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase text-blue-300">
                    <Briefcase className="h-3 w-3" /> Tracked Role
                  </span>
                  <span className="font-mono text-xs font-semibold text-blue-400">
                    {topJob.matchScore}% match
                  </span>
                </div>
                <div className="text-xs font-medium text-slate-100 mt-1">{topJob.title}</div>
                <div className="text-[11px] text-slate-400">{topJob.company}</div>
              </Link>
            ) : (
              <Link
                href="/jobs"
                className="block rounded-xl border border-white/[0.06] bg-[#0B1120] p-3 hover:border-blue-500/30 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase text-blue-300">
                    <Briefcase className="h-3 w-3" /> {publicJobPortals.length} External Portals
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
                </div>
                <div className="text-xs font-medium text-slate-100 mt-1">
                  Search & Track Real Roles
                </div>
                <div className="text-[11px] text-slate-400">
                  Analyze real job descriptions against your live skills
                </div>
              </Link>
            )}
          </div>
        </SurfacePanel>
      </div>
    </div>
  );
}
