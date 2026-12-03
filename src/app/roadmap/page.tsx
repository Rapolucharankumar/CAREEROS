"use client";

import React from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Circle,
  Lock,
  RefreshCw,
  ArrowUpRight,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/components/careeros/workspace-provider";
import {
  ModuleHeader,
  StatusPill,
  SurfacePanel,
} from "@/components/careeros/ui-primitives";

export default function RoadmapPage() {
  const { snapshot, runAction, isMutating } = useWorkspace();
  const { roadmap, milestones, activeGoal } = snapshot;

  const phases: (30 | 60 | 90)[] = [30, 60, 90];

  return (
    <div className="space-y-6">
      <ModuleHeader
        eyebrow="Module 02 · My Roadmap"
        title={roadmap?.title ?? "Personalized 30/60/90-Day Career Roadmap"}
        description={
          roadmap?.summary ??
          "Adaptive execution milestones sequenced around your target role and steepest skill gaps."
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {([30, 60, 90] as const).map((days) => (
              <Button
                key={days}
                size="sm"
                variant={roadmap?.horizonDays === days ? "default" : "outline"}
                disabled={isMutating || !activeGoal}
                onClick={() =>
                  runAction("/api/roadmap", {
                    action: "regenerate",
                    horizonDays: days,
                  })
                }
                className="rounded-full text-xs"
              >
                <RefreshCw className="mr-1.5 h-3 w-3" />
                {days}d Plan
              </Button>
            ))}
          </div>
        }
      />

      {roadmap ? (
        <SurfacePanel>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-mono text-violet-300">
                <Sparkles className="h-3.5 w-3.5" />
                Adaptive Intelligence Note
              </div>
              <p className="text-sm text-slate-200">{roadmap.aiAdaptationNote}</p>
            </div>
            <div className="shrink-0 text-right">
              <div className="font-mono text-2xl font-semibold text-blue-400 tabular-nums">
                {roadmap.completionPct}%
              </div>
              <div className="text-[11px] text-slate-400">Overall Completion</div>
            </div>
          </div>
        </SurfacePanel>
      ) : (
        <SurfacePanel>
          <div className="text-center py-8 space-y-3">
            <p className="text-sm text-slate-300">
              Select a career path in Discover to generate your 30/60/90-day roadmap.
            </p>
            <Button asChild size="sm" className="rounded-full">
              <Link href="/discover">Go to Discover</Link>
            </Button>
          </div>
        </SurfacePanel>
      )}

      {/* Phased Milestones */}
      <div className="space-y-6">
        {phases.map((phaseDay) => {
          const phaseMilestones = milestones.filter((m) => m.phaseDay === phaseDay);
          if (phaseMilestones.length === 0) return null;

          const phaseLabel =
            phaseDay === 30
              ? "Phase 1 · Days 1–30 (Core Foundations & Flagship Proof)"
              : phaseDay === 60
              ? "Phase 2 · Days 31–60 (Depth, MLOps & Competitive Arena)"
              : "Phase 3 · Days 61–90 (Identity, Applications & Interviews)";

          return (
            <section key={phaseDay} className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold tracking-wide text-slate-200">
                  {phaseLabel}
                </h2>
                <span className="font-mono text-xs text-slate-400">
                  {phaseMilestones.filter((m) => m.status === "completed").length}/
                  {phaseMilestones.length} cleared
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {phaseMilestones.map((ms) => {
                  const tone =
                    ms.status === "completed"
                      ? "emerald"
                      : ms.status === "active"
                      ? "blue"
                      : "neutral";

                  return (
                    <SurfacePanel key={ms.id} innerClassName="space-y-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[11px] text-slate-400">
                              WEEK {ms.weekNumber}
                            </span>
                            <StatusPill
                              tone={tone}
                              icon={
                                ms.status === "completed" ? (
                                  <CheckCircle2 className="h-3 w-3" />
                                ) : ms.status === "locked" ? (
                                  <Lock className="h-3 w-3" />
                                ) : (
                                  <Circle className="h-3 w-3" />
                                )
                              }
                              label={ms.status}
                            />
                          </div>
                          <h3 className="text-base font-semibold text-slate-50">
                            {ms.title}
                          </h3>
                        </div>

                        {ms.status !== "completed" ? (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isMutating}
                            onClick={() =>
                              runAction("/api/roadmap", {
                                action: "complete_milestone",
                                milestoneId: ms.id,
                              })
                            }
                            className="rounded-full border-blue-500/30 bg-blue-500/10 text-xs text-blue-200 hover:bg-blue-500/20 shrink-0"
                          >
                            Complete Milestone
                          </Button>
                        ) : null}
                      </div>

                      <p className="text-xs text-slate-400 leading-relaxed">
                        {ms.description}
                      </p>

                      {/* Skill Targets */}
                      <div className="flex flex-wrap gap-1.5">
                        {ms.skillTargets.map((sk) => (
                          <span
                            key={sk}
                            className="rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[11px] text-slate-300"
                          >
                            Target: {sk}
                          </span>
                        ))}
                      </div>

                      {/* Weekly Tasks */}
                      <div className="space-y-2 pt-1">
                        {ms.weeklyTasks.map((task) => (
                          <div
                            key={task.id}
                            className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-[#0B1120] px-3 py-2.5"
                          >
                            <button
                              type="button"
                              disabled={isMutating}
                              onClick={() =>
                                runAction("/api/roadmap", {
                                  action: "toggle_task",
                                  milestoneId: ms.id,
                                  taskId: task.id,
                                })
                              }
                              className="flex items-center gap-2.5 text-left min-w-0 cursor-pointer"
                            >
                              {task.completed ? (
                                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                              ) : (
                                <Circle className="h-4 w-4 text-slate-500 shrink-0" />
                              )}
                              <span
                                className={
                                  task.completed
                                    ? "text-xs text-slate-400 line-through"
                                    : "text-xs text-slate-100"
                                }
                              >
                                {task.title}
                              </span>
                            </button>

                            <Link
                              href={task.moduleLink}
                              className="shrink-0 inline-flex items-center gap-1 text-[11px] text-blue-400 hover:text-blue-300"
                            >
                              Open <ArrowUpRight className="h-3 w-3" />
                            </Link>
                          </div>
                        ))}
                      </div>
                    </SurfacePanel>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
