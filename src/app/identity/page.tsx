"use client";

import React, { useState } from "react";
import {
  Check,
  Copy,
  FileText,
  IdCard,
  Share2,
  Mic,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useWorkspace } from "@/components/careeros/workspace-provider";
import {
  ModuleHeader,
  StatusPill,
  SurfacePanel,
} from "@/components/careeros/ui-primitives";

export default function IdentityPage() {
  const { snapshot, runAction, isMutating } = useWorkspace();
  const { resume, profile, activeGoal } = snapshot;

  const [targetRole, setTargetRole] = useState(
    resume?.targetRole ?? activeGoal?.targetRole ?? "AI Engineer"
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard blocked in non-HTTPS contexts
    }
  };

  const buildMarkdownResume = () => {
    if (!resume) return "";
    const sec = resume.resumeSections;
    return [
      `# ${profile.displayName}`,
      `**${resume.headline}**`,
      `${profile.location} · ${profile.degreeProgram} (${profile.graduationYear})`,
      "",
      "## Professional Summary",
      resume.professionalSummary,
      "",
      "## Technical Skills",
      ...sec.technicalSkills.map((g) => `- **${g.group}:** ${g.items.join(", ")}`),
      "",
      "## Projects",
      ...sec.projects.flatMap((p) => [
        `### ${p.title} (${p.stack.join(", ")})`,
        ...p.highlights.map((h) => `- ${h}`),
      ]),
      "",
      "## Education & Achievements",
      `- ${sec.education.degree} — ${sec.education.institution} (${sec.education.graduationYear})`,
      ...sec.achievements.map((a) => `- ${a}`),
    ].join("\n");
  };

  return (
    <div className="space-y-6">
      <ModuleHeader
        eyebrow="Module 06 · Professional Identity"
        title="AI Resume, ATS Analyzer & Executive Positioning"
        description="Synthesizes your live skills, completed project benchmarks, and achievements into an ATS-calibrated resume, LinkedIn playbook, and tailored self-introductions."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              aria-label="Target Resume Role"
              placeholder="Target Role"
              className="w-48 h-8 text-xs bg-[#0B1120] border-white/10 rounded-full"
            />
            <Button
              size="sm"
              disabled={isMutating || !profile.onboardingCompleted}
              onClick={() =>
                runAction("/api/identity", {
                  action: "generate_resume",
                  targetRole: targetRole.trim() || undefined,
                })
              }
              className="rounded-full bg-blue-600 hover:bg-blue-500 text-white"
            >
              <Sparkles className="mr-1.5 h-3.5 w-3.5" />
              Regenerate & Analyze Resume
            </Button>
          </div>
        }
      />

      {resume ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Live ATS-Calibrated Resume Document */}
          <SurfacePanel className="lg:col-span-7" innerClassName="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] pb-4">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-blue-400" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-100">
                    {resume.versionLabel}
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Auto-synced with Build & Showcase projects and Learn & Upskill verifications
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => copyText("resume_md", buildMarkdownResume())}
                className="rounded-full border-white/10 text-xs"
              >
                {copiedKey === "resume_md" ? (
                  <Check className="mr-1.5 h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="mr-1.5 h-3.5 w-3.5" />
                )}
                Copy Markdown
              </Button>
            </div>

            {/* Resume Sheet Content */}
            <div className="rounded-xl border border-white/[0.07] bg-[#070B16] p-5 space-y-5 text-xs">
              <div className="space-y-1 border-b border-white/[0.07] pb-3">
                <div className="text-lg font-semibold text-slate-50">
                  {profile.displayName}
                </div>
                <div className="text-blue-300 font-medium">{resume.headline}</div>
                <div className="text-[11px] text-slate-400">
                  {[profile.degreeProgram, profile.institution, profile.location]
                    .filter(Boolean)
                    .join(" · ") || "Education pending onboarding"}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  Summary
                </div>
                <p className="text-slate-200 leading-relaxed">{resume.professionalSummary}</p>
              </div>

              <div className="space-y-2">
                <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  Technical Skills
                </div>
                <div className="space-y-1.5">
                  {resume.resumeSections.technicalSkills.map((grp) => (
                    <div key={grp.group} className="text-slate-300">
                      <span className="font-semibold text-slate-100">{grp.group}: </span>
                      <span>{grp.items.join(", ")}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  Engineering Projects
                </div>
                {resume.resumeSections.projects.map((proj, idx) => (
                  <div key={idx} className="space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-slate-100">{proj.title}</span>
                      <span className="font-mono text-[10px] text-blue-300">
                        {proj.stack.slice(0, 4).join(" · ")}
                      </span>
                    </div>
                    <ul className="space-y-1 list-disc list-inside text-slate-300">
                      {proj.highlights.map((h, hIdx) => (
                        <li key={hIdx}>{h}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5">
                <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  Education & Verified Milestones
                </div>
                <div className="text-slate-200">
                  {resume.resumeSections.education.degree} —{" "}
                  {resume.resumeSections.education.institution} (Class of{" "}
                  {resume.resumeSections.education.graduationYear})
                </div>
                <ul className="space-y-1 text-slate-400">
                  {resume.resumeSections.achievements.map((a, idx) => (
                    <li key={idx}>• {a}</li>
                  ))}
                </ul>
              </div>
            </div>
          </SurfacePanel>

          {/* Right Column: ATS Analysis, LinkedIn Recs & Self-Intros */}
          <div className="lg:col-span-5 space-y-5">
            {/* ATS Calibration */}
            <SurfacePanel innerClassName="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <IdCard className="h-4 w-4 text-violet-400" />
                  <h2 className="text-sm font-semibold text-slate-100">
                    ATS & Keyword Diagnostics
                  </h2>
                </div>
                <span className="font-mono text-2xl font-semibold text-emerald-400 tabular-nums">
                  {resume.atsScore}/100
                </span>
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-mono uppercase text-slate-400">
                  Matched Keywords
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {resume.analysisFeedback.matchedKeywords.map((kw) => (
                    <StatusPill key={kw} tone="emerald" label={kw} />
                  ))}
                </div>
              </div>

              {resume.analysisFeedback.missingKeywords.length > 0 ? (
                <div className="space-y-2">
                  <div className="text-[11px] font-mono uppercase text-slate-400">
                    Missing / Target Keywords
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {resume.analysisFeedback.missingKeywords.map((kw) => (
                      <StatusPill key={kw} tone="amber" label={kw} />
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="space-y-1.5 text-xs">
                <div className="font-medium text-slate-200">Actionable Improvements</div>
                <ul className="space-y-1 text-slate-400">
                  {resume.analysisFeedback.improvements.map((imp, idx) => (
                    <li key={idx}>• {imp}</li>
                  ))}
                </ul>
              </div>
            </SurfacePanel>

            {/* LinkedIn Playbook */}
            <SurfacePanel innerClassName="space-y-3">
              <div className="flex items-center gap-2">
                <Share2 className="h-4 w-4 text-blue-400" />
                <h2 className="text-sm font-semibold text-slate-100">
                  LinkedIn Optimization Recommendations
                </h2>
              </div>
              <div className="space-y-2.5">
                {resume.linkedinRecommendations.map((rec, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-white/[0.06] bg-[#0B1120] p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-100">
                        {rec.section}
                      </span>
                      <StatusPill
                        tone={rec.priority === "high" ? "blue" : "neutral"}
                        label={rec.priority}
                      />
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">{rec.suggestion}</p>
                  </div>
                ))}
              </div>
            </SurfacePanel>

            {/* Self-Introduction Generator */}
            <SurfacePanel innerClassName="space-y-3">
              <div className="flex items-center gap-2">
                <Mic className="h-4 w-4 text-emerald-400" />
                <h2 className="text-sm font-semibold text-slate-100">
                  Self-Introduction & Pitch Scripts
                </h2>
              </div>

              <div className="rounded-xl border border-white/[0.06] bg-[#0B1120] p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase text-blue-300">
                    30-Second Intro
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText("intro30", resume.selfIntroShort)}
                    className="text-[11px] text-slate-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="h-3 w-3" />
                    {copiedKey === "intro30" ? "Copied" : "Copy"}
                  </button>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">
                  {resume.selfIntroShort}
                </p>
              </div>

              <div className="rounded-xl border border-white/[0.06] bg-[#0B1120] p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase text-violet-300">
                    90-Second Recruiter Walkthrough
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText("intro90", resume.selfIntroPitch)}
                    className="text-[11px] text-slate-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="h-3 w-3" />
                    {copiedKey === "intro90" ? "Copied" : "Copy"}
                  </button>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">
                  {resume.selfIntroPitch}
                </p>
              </div>
            </SurfacePanel>
          </div>
        </div>
      ) : (
        <SurfacePanel>
          <div className="text-center py-10 space-y-3">
            <p className="text-sm text-slate-300">
              No resume generated yet. Synthesize your first ATS-calibrated resume from your
              profile.
            </p>
            <Button
              size="sm"
              disabled={isMutating}
              onClick={() =>
                runAction("/api/identity", {
                  action: "generate_resume",
                  targetRole,
                })
              }
              className="rounded-full bg-blue-600 text-white"
            >
              Generate Resume Now
            </Button>
          </div>
        </SurfacePanel>
      )}
    </div>
  );
}
