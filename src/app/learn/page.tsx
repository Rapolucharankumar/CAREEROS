"use client";

import React from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ExternalLink,
  Flame,
  GraduationCap,
  Sparkles,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/components/careeros/workspace-provider";
import {
  ModuleHeader,
  StatusPill,
  SurfacePanel,
} from "@/components/careeros/ui-primitives";

export default function LearnPage() {
  const { snapshot, runAction, isMutating } = useWorkspace();
  const { skills, learningMissions, learningResources, activeGoal } = snapshot;

  const gaps = skills.filter((s) => s.gap > 0).sort((a, b) => b.gap - a.gap);
  const totalXp = learningMissions.reduce((acc, m) => acc + m.xpEarned, 0);

  return (
    <div className="space-y-6">
      <ModuleHeader
        eyebrow="Module 03 · Learn & Upskill"
        title="Skill Gap Diagnostics & Learning Missions"
        description={`Skill gaps computed directly from your assessed competencies against ${
          activeGoal?.targetRole ?? "your selected target role"
        }. Completing missions records learning-verified progress.`}
        actions={
          <Button
            size="sm"
            disabled={isMutating || skills.length === 0}
            onClick={() => runAction("/api/learn", { action: "generate_missions" })}
            className="rounded-full bg-blue-600 hover:bg-blue-500 text-white"
          >
            <Sparkles className="mr-1.5 h-3.5 w-3.5" />
            Generate AI Gap Missions
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <SurfacePanel className="lg:col-span-7" innerClassName="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-50">Live Skill Gap Matrix</h2>
              <p className="text-xs text-slate-400">
                {skills.length > 0
                  ? `${gaps.length} gap(s) identified against benchmark targets`
                  : "Complete onboarding to assess baseline skills"}
              </p>
            </div>
            <StatusPill
              tone={skills.length === 0 ? "neutral" : gaps.length === 0 ? "emerald" : "amber"}
              label={
                skills.length === 0
                  ? "Unassessed"
                  : gaps.length === 0
                  ? "All Benchmarks Met"
                  : `${gaps.length} Gaps Active`
              }
            />
          </div>

          {skills.length > 0 ? (
            <div className="space-y-3">
              {skills.map((sk) => {
                const statusTone =
                  sk.status === "mastered"
                    ? "emerald"
                    : sk.status === "on_track"
                    ? "blue"
                    : sk.status === "gap"
                    ? "amber"
                    : "rose";

                return (
                  <div
                    key={sk.id}
                    className="rounded-xl border border-white/[0.06] bg-[#0B1120] p-3.5 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-slate-100">{sk.name}</span>
                        <span className="text-[11px] text-slate-500">{sk.category}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusPill
                          tone={statusTone}
                          label={sk.gap === 0 ? "Mastered" : `Gap -${sk.gap} pts`}
                        />
                        <span className="font-mono text-xs text-slate-300 tabular-nums">
                          {sk.proficiency}% / {sk.targetProficiency}%
                        </span>
                      </div>
                    </div>

                    <div className="relative h-2 w-full rounded-full bg-white/[0.06] overflow-hidden">
                      <div
                        className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-blue-500 to-violet-500 transition-all duration-500"
                        style={{ width: `${sk.proficiency}%` }}
                      />
                      <div
                        title={`Target: ${sk.targetProficiency}%`}
                        className="absolute inset-y-0 w-0.5 bg-emerald-300/90"
                        style={{ left: `${sk.targetProficiency}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>
                        Source:{" "}
                        <strong className="text-slate-300">
                          {sk.confidenceSource.replace("_", " ")}
                        </strong>
                      </span>
                      <span>{sk.evidenceCount} verified item(s)</span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-white/10 p-8 text-center space-y-3">
              <p className="text-xs text-slate-400">
                No skills have been assessed yet. Complete onboarding in Discover first.
              </p>
              <Button asChild size="sm" variant="outline">
                <Link href="/discover">Go to Onboarding</Link>
              </Button>
            </div>
          )}
        </SurfacePanel>

        <SurfacePanel className="lg:col-span-5" innerClassName="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-50">Active Learning Missions</h2>
              <p className="text-xs text-slate-400">
                Completing a mission lifts its linked skill (+8%) and updates role matches
              </p>
            </div>
            <StatusPill tone="violet" icon={<Flame className="h-3 w-3" />} label={`${totalXp} XP`} />
          </div>

          {learningMissions.length > 0 ? (
            <div className="space-y-3">
              {learningMissions.map((mission) => {
                const done = mission.status === "completed";
                return (
                  <div
                    key={mission.id}
                    className="rounded-xl border border-white/[0.07] bg-[#0B1120] p-4 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1">
                        <span className="font-mono text-[10px] uppercase tracking-wider text-blue-400">
                          {mission.missionType.replace("_", " ")} · {mission.skillName}
                        </span>
                        <div className="text-sm font-medium text-slate-100">
                          {mission.missionTitle}
                        </div>
                      </div>
                      <StatusPill
                        tone={done ? "emerald" : "amber"}
                        icon={done ? <CheckCircle2 className="h-3 w-3" /> : <Zap className="h-3 w-3" />}
                        label={done ? `+${mission.xpEarned} XP` : "Ready"}
                      />
                    </div>

                    {mission.resourceTitle ? (
                      <p className="text-xs text-slate-400">
                        Resource: {mission.resourceTitle} ({mission.resourceProvider})
                      </p>
                    ) : null}

                    <div className="flex items-center justify-between gap-2 pt-1">
                      {mission.resourceUrl ? (
                        <a
                          href={mission.resourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300"
                        >
                          Open Official Docs <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <span className="text-[11px] text-slate-500">Focused Practice</span>
                      )}

                      {!done ? (
                        <Button
                          size="sm"
                          disabled={isMutating}
                          onClick={() =>
                            runAction("/api/learn", {
                              action: "complete_mission",
                              missionId: mission.id,
                            })
                          }
                          className="rounded-full bg-emerald-600/90 hover:bg-emerald-500 text-white text-xs"
                        >
                          Complete Mission (+8% Skill)
                        </Button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-white/10 p-6 text-center space-y-2">
              <p className="text-xs text-slate-400">
                No learning missions yet. Complete onboarding or generate missions from your skill
                gaps.
              </p>
            </div>
          )}
        </SurfacePanel>
      </div>

      <SurfacePanel innerClassName="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <GraduationCap className="h-4 w-4 text-blue-400" />
            <h2 className="text-base font-semibold text-slate-50">
              Official Learning Documentation & Courses
            </h2>
          </div>
          <span className="text-xs text-slate-400">Verified external technical references</span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {learningResources.map((res) => (
            <div
              key={res.id}
              className="rounded-xl border border-white/[0.07] bg-[#0B1120] p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase text-blue-300">
                    {res.resourceType} · {res.difficulty}
                  </span>
                  <span className="font-mono text-[10px] text-slate-500">
                    {res.estimatedHours}h
                  </span>
                </div>
                <div className="text-xs font-semibold text-slate-100">{res.title}</div>
                <div className="text-[11px] text-slate-400">{res.provider}</div>
              </div>
              {res.url ? (
                <a
                  href={res.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300"
                >
                  Open Resource <ExternalLink className="h-3 w-3" />
                </a>
              ) : null}
            </div>
          ))}
        </div>
      </SurfacePanel>
    </div>
  );
}
