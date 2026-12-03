"use client";

import React, { useState } from "react";
import {
  Award,
  CheckCircle2,
  Circle,
  ExternalLink,
  Hammer,
  Sparkles,
  Rocket,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useWorkspace } from "@/components/careeros/workspace-provider";
import {
  ModuleHeader,
  StatusPill,
  SurfacePanel,
} from "@/components/careeros/ui-primitives";

export default function BuildPage() {
  const { snapshot, runAction, isMutating } = useWorkspace();
  const { projects, skills, achievements } = snapshot;

  const [difficulty, setDifficulty] = useState<"beginner" | "intermediate" | "advanced">(
    "intermediate"
  );
  const [focusSkill, setFocusSkill] = useState<string>("auto");
  const [repoDrafts, setRepoDrafts] = useState<Record<string, string>>({});

  const topGaps = skills.filter((s) => s.gap > 0).sort((a, b) => b.gap - a.gap);

  return (
    <div className="space-y-6">
      <ModuleHeader
        eyebrow="Module 04 · Build & Showcase"
        title="Practical Projects & Verified Portfolio"
        description="Generate practical project blueprints targeting your actual skill gaps. Completing all milestones verifies the project's linked skills and updates connected modules."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={difficulty}
              onValueChange={(v) =>
                setDifficulty(v as "beginner" | "intermediate" | "advanced")
              }
            >
              <SelectTrigger className="w-[140px] bg-[#0B1120] border-white/10 text-xs h-8 rounded-full">
                <SelectValue placeholder="Difficulty" />
              </SelectTrigger>
              <SelectContent className="bg-[#0E1425] border-white/10 text-slate-100">
                <SelectItem value="beginner">Beginner</SelectItem>
                <SelectItem value="intermediate">Intermediate</SelectItem>
                <SelectItem value="advanced">Advanced</SelectItem>
              </SelectContent>
            </Select>

            <Select value={focusSkill} onValueChange={setFocusSkill}>
              <SelectTrigger className="w-[175px] bg-[#0B1120] border-white/10 text-xs h-8 rounded-full">
                <SelectValue placeholder="Target Skill Gap" />
              </SelectTrigger>
              <SelectContent className="bg-[#0E1425] border-white/10 text-slate-100">
                <SelectItem value="auto">Auto: Top Skill Gap</SelectItem>
                {topGaps.map((g) => (
                  <SelectItem key={g.slug} value={g.slug}>
                    {g.name} (-{g.gap})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button
              size="sm"
              disabled={isMutating}
              onClick={() =>
                runAction("/api/build", {
                  action: "generate_project",
                  difficulty,
                  focusSkill: focusSkill === "auto" ? undefined : focusSkill,
                })
              }
              className="rounded-full bg-blue-600 hover:bg-blue-500 text-white"
            >
              <Sparkles className="mr-1.5 h-3.5 w-3.5" />
              Generate Project Idea
            </Button>
          </div>
        }
      />

      {projects.length > 0 ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {projects.map((proj) => {
            const completedCount = proj.milestones.filter((m) => m.completed).length;
            const pct =
              proj.milestones.length > 0
                ? Math.round((completedCount / proj.milestones.length) * 100)
                : 0;

            const statusTone =
              proj.status === "showcased" || proj.status === "completed"
                ? "emerald"
                : proj.status === "in_progress"
                ? "blue"
                : "neutral";

            return (
              <SurfacePanel key={proj.id} innerClassName="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusPill
                        tone={statusTone}
                        icon={<Hammer className="h-3 w-3" />}
                        label={proj.status.replace("_", " ")}
                      />
                      <StatusPill tone="violet" label={proj.difficulty} />
                    </div>
                    <h2 className="text-lg font-semibold text-slate-50">{proj.title}</h2>
                    <p className="text-xs text-blue-300">{proj.tagline}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      <div className="font-mono text-xl font-semibold text-slate-100 tabular-nums">
                        {pct}%
                      </div>
                      <div className="text-[10px] font-mono text-slate-400">
                        {completedCount}/{proj.milestones.length} steps
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isMutating}
                      aria-label={`Delete project ${proj.title}`}
                      onClick={() =>
                        runAction("/api/build", {
                          action: "delete_project",
                          projectId: proj.id,
                        })
                      }
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/10 hover:text-rose-400 transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">{proj.description}</p>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                    Engineering Objectives
                  </div>
                  <ul className="space-y-1">
                    {proj.objectives.map((obj, idx) => (
                      <li key={idx} className="text-xs text-slate-300 flex items-start gap-2">
                        <span className="text-blue-400 font-mono text-[10px] mt-0.5">
                          0{idx + 1}
                        </span>
                        <span>{obj}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-2">
                  <div className="flex flex-wrap gap-1.5">
                    {proj.techStack.map((tech) => (
                      <span
                        key={tech}
                        className="rounded-md border border-white/[0.08] bg-[#0B1120] px-2 py-0.5 font-mono text-[11px] text-slate-300"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {proj.skills.map((sk) => (
                      <span
                        key={sk.skillId}
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] border ${
                          sk.demonstrated
                            ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-300"
                            : "border-blue-500/25 bg-blue-500/10 text-blue-200"
                        }`}
                      >
                        {sk.demonstrated ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : (
                          <Rocket className="h-3 w-3" />
                        )}
                        {sk.skillName} +{sk.proficiencyBoost}%
                      </span>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 pt-1">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                    Project Milestones
                  </div>
                  {proj.milestones.map((ms) => (
                    <button
                      key={ms.id}
                      type="button"
                      disabled={isMutating}
                      onClick={() =>
                        runAction("/api/build", {
                          action: "toggle_milestone",
                          projectId: proj.id,
                          milestoneId: ms.id,
                        })
                      }
                      className="w-full flex items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-[#0B1120] px-3.5 py-2.5 text-left hover:border-blue-500/40 hover:bg-blue-500/[0.06] transition-colors cursor-pointer"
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
                              ? "text-xs text-slate-400 line-through"
                              : "text-xs font-medium text-slate-100"
                          }
                        >
                          {ms.title}
                        </span>
                      </span>
                      <span className="font-mono text-[10px] text-blue-300 shrink-0">
                        {ms.completed ? "VERIFIED" : "MARK DONE"}
                      </span>
                    </button>
                  ))}
                </div>

                <div className="rounded-xl border border-white/[0.06] bg-[#090F1D] p-3 space-y-2">
                  <div className="text-[11px] text-slate-300">
                    <strong className="text-slate-100">Impact Signal:</strong> {proj.impactSummary}
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <Input
                      value={repoDrafts[proj.id] ?? proj.repoUrl}
                      onChange={(e) =>
                        setRepoDrafts((prev) => ({ ...prev, [proj.id]: e.target.value }))
                      }
                      placeholder="https://github.com/username/project"
                      aria-label={`Repository URL for ${proj.title}`}
                      className="h-8 text-xs bg-[#0B1120] border-white/10"
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={isMutating}
                      onClick={() =>
                        runAction("/api/build", {
                          action: "update_project",
                          projectId: proj.id,
                          repoUrl: repoDrafts[proj.id] ?? proj.repoUrl,
                          status: proj.status === "completed" ? "showcased" : proj.status,
                        })
                      }
                      className="h-8 text-xs border-white/10 shrink-0"
                    >
                      Save Repo
                    </Button>
                    {proj.repoUrl ? (
                      <a
                        href={proj.repoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-8 items-center justify-center gap-1 rounded-lg border border-white/10 px-2.5 text-xs text-blue-400 hover:text-blue-300 shrink-0"
                      >
                        Repo <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : null}
                  </div>
                </div>
              </SurfacePanel>
            );
          })}
        </div>
      ) : (
        <SurfacePanel>
          <div className="text-center py-10 space-y-3">
            <Hammer className="h-8 w-8 text-slate-500 mx-auto" />
            <h2 className="text-sm font-semibold text-slate-100">No Projects Created Yet</h2>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Use the &ldquo;Generate Project Idea&rdquo; button above to design a practical AI
              build targeting your skill gaps.
            </p>
          </div>
        </SurfacePanel>
      )}

      {/* Achievements */}
      <SurfacePanel innerClassName="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Award className="h-4 w-4 text-amber-400" />
            <h2 className="text-base font-semibold text-slate-50">
              Earned Achievements ({achievements.length})
            </h2>
          </div>
          <span className="text-xs text-slate-400">
            Awarded only when real milestones or builds complete
          </span>
        </div>

        {achievements.length > 0 ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {achievements.map((ach) => (
              <div
                key={ach.id}
                className="rounded-xl border border-amber-500/20 bg-[#0B1120] p-3.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-amber-300">
                    {ach.badgeCode}
                  </span>
                  <span className="text-[10px] text-slate-500">{ach.sourceModule}</span>
                </div>
                <div className="text-sm font-semibold text-slate-100">{ach.title}</div>
                <p className="text-xs text-slate-400 leading-snug">{ach.description}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-400">
            No achievements earned yet. Complete onboarding, missions, or project milestones to
            unlock badges.
          </p>
        )}
      </SurfacePanel>
    </div>
  );
}
