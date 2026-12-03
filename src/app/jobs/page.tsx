"use client";

import React, { useState } from "react";
import {
  Briefcase,
  CheckCircle2,
  FileSearch,
  MessageSquareCode,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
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
import type { JobApplicationRecord } from "@/lib/types/careeros";

interface JDAnalysisResult {
  data: {
    roleTitle: string;
    matchScore: number;
    eligibilityFit: string;
    matchedSkills: string[];
    missingSkills: string[];
    tailoringTips: string[];
  };
  engineMode: "gemini" | "fallback";
}

export default function JobsPage() {
  const { snapshot, runAction, isMutating } = useWorkspace();
  const { jobs, interviewSessions, activeGoal } = snapshot;

  const [filterType, setFilterType] = useState<string>("all");
  const [customJdText, setCustomJdText] = useState("");
  const [jdAnalysis, setJdAnalysis] = useState<JDAnalysisResult | null>(null);

  const filteredJobs =
    filterType === "all" ? jobs : jobs.filter((j) => j.listingType === filterType);

  const handleAnalyzeCustomJd = async (jobListingId?: string) => {
    const res = await runAction<JDAnalysisResult>("/api/jobs", {
      action: "analyze_jd",
      jobListingId,
      customText: jobListingId ? undefined : customJdText,
    });
    if (res && "data" in res) {
      setJdAnalysis(res);
    }
  };

  return (
    <div className="space-y-6">
      <ModuleHeader
        eyebrow="Module 07 · Internships & Jobs"
        title="Role Discovery, Fit Analysis & Interview Studio"
        description="Discover high-fit internships and entry roles, evaluate eligibility gaps, track applications, analyze custom job descriptions, and rehearse AI interview prep."
        actions={
          <Button
            size="sm"
            disabled={isMutating}
            onClick={() =>
              runAction("/api/jobs", {
                action: "generate_interview",
                targetRole: activeGoal?.targetRole ?? "AI Engineer",
              })
            }
            className="rounded-full bg-violet-600 hover:bg-violet-500 text-white"
          >
            <MessageSquareCode className="mr-1.5 h-3.5 w-3.5" />
            Generate AI Interview Drill
          </Button>
        }
      />

      {/* Explicit Demonstration Data Disclosure */}
      <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.06] px-4 py-3 flex items-center gap-3 text-xs text-amber-200">
        <ShieldAlert className="h-4 w-4 text-amber-400 shrink-0" />
        <span>
          <strong>Demonstration Data Notice:</strong> Job listings below are explicitly labeled
          sample demonstration records designed for real skill-gap scoring, application tracking,
          and interview prep without fabricating unverified live vacancies.
        </span>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        {(["all", "internship", "fellowship", "full_time"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setFilterType(t)}
            className={`rounded-full px-3.5 py-1.5 text-xs capitalize border transition-colors cursor-pointer ${
              filterType === t
                ? "border-blue-500/45 bg-blue-500/20 text-blue-200"
                : "border-white/10 bg-[#0B1120] text-slate-400 hover:text-slate-200"
            }`}
          >
            {t.replace("_", " ")}
          </button>
        ))}
      </div>

      {/* Main Split: Listings + JD Analyzer / Interview Studio */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Listings & Application Tracker */}
        <div className="lg:col-span-7 space-y-4">
          {filteredJobs.map((job) => {
            const currentStatus = job.application?.status ?? "none";

            return (
              <SurfacePanel key={job.id} innerClassName="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusPill
                        tone="amber"
                        label="Sample Demo Listing"
                      />
                      <StatusPill
                        tone="blue"
                        icon={<Briefcase className="h-3 w-3" />}
                        label={job.listingType.replace("_", " ")}
                      />
                      {job.application ? (
                        <StatusPill
                          tone="emerald"
                          icon={<CheckCircle2 className="h-3 w-3" />}
                          label={`Pipeline: ${job.application.status}`}
                        />
                      ) : null}
                    </div>
                    <h2 className="text-base font-semibold text-slate-50">{job.title}</h2>
                    <p className="text-xs text-slate-400">
                      {job.company} · {job.location} ({job.workMode}) · {job.compensationLabel}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="font-mono text-2xl font-semibold text-blue-400 tabular-nums">
                      {job.matchScore}%
                    </div>
                    <div className="text-[10px] font-mono text-slate-400">MATCH</div>
                  </div>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">{job.description}</p>

                <div className="rounded-xl border border-white/[0.06] bg-[#0B1120] p-3 space-y-2 text-xs">
                  <div>
                    <span className="text-slate-400">Eligibility Fit: </span>
                    <span className="text-slate-200">{job.eligibilityFit}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {job.matchedSkills.map((sk) => (
                      <StatusPill key={sk} tone="emerald" label={`✓ ${sk}`} />
                    ))}
                    {job.missingSkills.map((sk) => (
                      <StatusPill key={sk} tone="amber" label={`Gap: ${sk}`} />
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-2">
                    <Select
                      value={currentStatus}
                      onValueChange={(val) => {
                        if (val === "none") return;
                        runAction("/api/jobs", {
                          action: "track_application",
                          jobListingId: job.id,
                          status: val as JobApplicationRecord["status"],
                        });
                      }}
                    >
                      <SelectTrigger className="w-[155px] h-8 text-xs bg-[#0B1120] border-white/10 rounded-full">
                        <SelectValue placeholder="Track Status" />
                      </SelectTrigger>
                      <SelectContent className="bg-[#0E1425] border-white/10 text-slate-100">
                        <SelectItem value="none" disabled>
                          Track Application...
                        </SelectItem>
                        <SelectItem value="saved">Saved</SelectItem>
                        <SelectItem value="tailoring">Tailoring Resume</SelectItem>
                        <SelectItem value="applied">Applied</SelectItem>
                        <SelectItem value="interviewing">Interviewing</SelectItem>
                        <SelectItem value="offer">Offer</SelectItem>
                      </SelectContent>
                    </Select>

                    <Button
                      size="sm"
                      variant="outline"
                      disabled={isMutating}
                      onClick={() => handleAnalyzeCustomJd(job.id)}
                      className="rounded-full border-white/10 text-xs"
                    >
                      <FileSearch className="mr-1.5 h-3.5 w-3.5 text-blue-400" />
                      Analyze JD
                    </Button>
                  </div>

                  <Button
                    size="sm"
                    variant="outline"
                    disabled={isMutating}
                    onClick={() =>
                      runAction("/api/jobs", {
                        action: "generate_interview",
                        jobListingId: job.id,
                      })
                    }
                    className="rounded-full border-violet-500/30 bg-violet-500/10 text-xs text-violet-200 hover:bg-violet-500/20"
                  >
                    <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                    Prep Interview
                  </Button>
                </div>
              </SurfacePanel>
            );
          })}
        </div>

        {/* Right Column: JD Analyzer + Interview Sessions */}
        <div className="lg:col-span-5 space-y-5">
          <SurfacePanel innerClassName="space-y-4">
            <div className="flex items-center gap-2">
              <FileSearch className="h-4 w-4 text-blue-400" />
              <h2 className="text-sm font-semibold text-slate-100">
                Job Description Skill & Fit Analyzer
              </h2>
            </div>

            <Textarea
              value={customJdText}
              onChange={(e) => setCustomJdText(e.target.value)}
              placeholder="Paste any internship or job description here to compare required skills against your live CareerOS profile..."
              rows={4}
              className="bg-[#0B1120] border-white/10 text-xs"
            />
            <Button
              size="sm"
              disabled={isMutating || customJdText.trim().length < 12}
              onClick={() => handleAnalyzeCustomJd()}
              className="rounded-full bg-blue-600 hover:bg-blue-500 text-white w-full text-xs"
            >
              Analyze Custom Job Description
            </Button>

            {jdAnalysis ? (
              <div className="rounded-xl border border-blue-500/25 bg-[#0B1120] p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-100">
                    {jdAnalysis.data.roleTitle}
                  </span>
                  <span className="font-mono text-lg font-semibold text-blue-400">
                    {jdAnalysis.data.matchScore}%
                  </span>
                </div>
                <p className="text-slate-300">{jdAnalysis.data.eligibilityFit}</p>
                <div className="space-y-1">
                  <div className="text-[10px] font-mono uppercase text-slate-400">
                    Tailoring Tips
                  </div>
                  <ul className="space-y-1 text-slate-300">
                    {jdAnalysis.data.tailoringTips.map((tip, i) => (
                      <li key={i}>• {tip}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : null}
          </SurfacePanel>

          {/* Interview Preparation Sessions */}
          <SurfacePanel innerClassName="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageSquareCode className="h-4 w-4 text-violet-400" />
                <h2 className="text-sm font-semibold text-slate-100">
                  AI Interview Prep Sessions ({interviewSessions.length})
                </h2>
              </div>
            </div>

            {interviewSessions.length > 0 ? (
              <div className="space-y-3">
                {interviewSessions.slice(0, 2).map((sess) => (
                  <div
                    key={sess.id}
                    className="rounded-xl border border-white/[0.07] bg-[#0B1120] p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-100">
                        {sess.targetRole}
                      </span>
                      <StatusPill
                        tone="violet"
                        label={`${sess.questions.length} Questions`}
                      />
                    </div>
                    <div className="space-y-2.5">
                      {sess.questions.map((q) => (
                        <div
                          key={q.id}
                          className="rounded-lg border border-white/[0.06] bg-[#080D1A] p-3 space-y-1.5 text-xs"
                        >
                          <div className="font-mono text-[10px] uppercase text-blue-400">
                            {q.category.replace("_", " ")}
                          </div>
                          <div className="font-medium text-slate-100">{q.question}</div>
                          <p className="text-[11px] text-slate-400">
                            <strong>Signal:</strong> {q.idealSignals.join(" · ")}
                          </p>
                          <p className="text-[11px] text-emerald-300/90">
                            <strong>Outline:</strong> {q.sampleOutline}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                Click &ldquo;Prep Interview&rdquo; on any role above or &ldquo;Generate AI
                Interview Drill&rdquo; to build role-specific practice questions grounded in your
                projects.
              </p>
            )}
          </SurfacePanel>
        </div>
      </div>
    </div>
  );
}
