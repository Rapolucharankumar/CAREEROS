"use client";

import React, { useState } from "react";
import {
  Briefcase,
  CheckCircle2,
  ExternalLink,
  FileSearch,
  MessageSquareCode,
  Plus,
  ShieldAlert,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  fallbackReason?: string;
}

export default function JobsPage() {
  const { snapshot, runAction, isMutating } = useWorkspace();
  const { jobs, publicJobPortals, interviewSessions, activeGoal, accessMode } = snapshot;

  const [filterType, setFilterType] = useState<string>("all");
  const [customJdText, setCustomJdText] = useState("");
  const [jdAnalysis, setJdAnalysis] = useState<JDAnalysisResult | null>(null);

  // Add real external job posting form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newCompany, setNewCompany] = useState("");
  const [newType, setNewType] = useState<"internship" | "full_time" | "fellowship">("internship");
  const [newLocation, setNewLocation] = useState("Remote");
  const [newUrl, setNewUrl] = useState("");
  const [newSkillsCsv, setNewSkillsCsv] = useState("Python, LLM Engineering");
  const [newDesc, setNewDesc] = useState("");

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

  const handleAddCustomJob = async (e: React.FormEvent) => {
    e.preventDefault();
    const requiredSkills = newSkillsCsv
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const res = await runAction("/api/jobs", {
      action: "add_custom_job",
      title: newTitle.trim(),
      company: newCompany.trim(),
      listingType: newType,
      location: newLocation.trim() || "Remote",
      workMode: "Hybrid",
      externalUrl: newUrl.trim() || undefined,
      description: newDesc.trim(),
      requiredSkills,
      status: "saved",
    });
    if (res) {
      setNewTitle("");
      setNewCompany("");
      setNewUrl("");
      setNewDesc("");
      setShowAddForm(false);
    }
  };

  return (
    <div className="space-y-6">
      <ModuleHeader
        eyebrow="Module 07 · Internships & Jobs"
        title="External Portals, Real Application Tracker & Interview Prep"
        description="Search verified public career boards, add real postings to your database-backed application tracker, analyze job descriptions with AI, and practice tailored interviews."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setShowAddForm((v) => !v)}
              className="rounded-full border-blue-500/30 bg-blue-500/10 text-blue-200 hover:bg-blue-500/20"
            >
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              Add Real Job Posting
            </Button>
            <Button
              size="sm"
              disabled={isMutating}
              onClick={() =>
                runAction("/api/jobs", {
                  action: "generate_interview",
                  targetRole: activeGoal?.targetRole ?? "Software / AI Engineer",
                })
              }
              className="rounded-full bg-violet-600 hover:bg-violet-500 text-white"
            >
              <MessageSquareCode className="mr-1.5 h-3.5 w-3.5" />
              Generate Interview Prep
            </Button>
          </div>
        }
      />

      {/* Truthful Job Discovery Notice */}
      <div className="rounded-xl border border-blue-500/25 bg-blue-500/[0.06] px-4 py-3 flex items-start gap-3 text-xs text-blue-100">
        <ShieldAlert className="h-4 w-4 text-blue-400 shrink-0 mt-0.5" />
        <span>
          <strong>Live Vacancy Transparency:</strong> CareerOS does not scrape external job boards
          or fabricate live vacancies. Browse verified career portals below, add real roles you find
          to track them in your account, or paste any job description to analyze skill fit.
          {accessMode === "demo"
            ? " (In Demo Mode, sample benchmark roles are explicitly labeled.)"
            : ""}
        </span>
      </div>

      {/* Verified External Job Portals */}
      <SurfacePanel innerClassName="space-y-3">
        <div className="text-xs font-semibold text-slate-100">
          Verified External Early-Career & Engineering Job Boards
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {publicJobPortals.map((portal) => (
            <a
              key={portal.id}
              href={portal.url}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-xl border border-white/[0.07] bg-[#0B1120] p-3 hover:border-blue-500/35 transition-colors space-y-1 block"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-semibold text-slate-100 truncate">
                  {portal.name}
                </span>
                <ExternalLink className="h-3 w-3 text-blue-400 shrink-0" />
              </div>
              <div className="text-[11px] text-blue-300 truncate">{portal.focus}</div>
              <p className="text-[10px] text-slate-400 leading-snug">{portal.description}</p>
            </a>
          ))}
        </div>
      </SurfacePanel>

      {/* Add Real Custom Job Form */}
      {showAddForm ? (
        <SurfacePanel className="border-blue-500/30" innerClassName="space-y-4">
          <div className="text-sm font-semibold text-slate-100">
            Track a Real Job or Internship Posting
          </div>
          <form onSubmit={handleAddCustomJob} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Role Title (e.g., AI Engineering Intern)"
                required
                className="bg-[#0B1120] border-white/10 text-xs"
              />
              <Input
                value={newCompany}
                onChange={(e) => setNewCompany(e.target.value)}
                placeholder="Company Name"
                required
                className="bg-[#0B1120] border-white/10 text-xs"
              />
              <Select
                value={newType}
                onValueChange={(v) =>
                  setNewType(v as "internship" | "full_time" | "fellowship")
                }
              >
                <SelectTrigger className="bg-[#0B1120] border-white/10 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-[#0E1425] border-white/10 text-slate-100">
                  <SelectItem value="internship">Internship</SelectItem>
                  <SelectItem value="full_time">Full Time</SelectItem>
                  <SelectItem value="fellowship">Fellowship</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Input
                value={newLocation}
                onChange={(e) => setNewLocation(e.target.value)}
                placeholder="Location"
                className="bg-[#0B1120] border-white/10 text-xs"
              />
              <Input
                value={newUrl}
                onChange={(e) => setNewUrl(e.target.value)}
                placeholder="Posting URL (https://...)"
                className="bg-[#0B1120] border-white/10 text-xs"
              />
              <Input
                value={newSkillsCsv}
                onChange={(e) => setNewSkillsCsv(e.target.value)}
                placeholder="Required skills (comma-separated)"
                className="bg-[#0B1120] border-white/10 text-xs"
              />
            </div>
            <Textarea
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Paste role responsibilities / qualifications..."
              required
              rows={3}
              className="bg-[#0B1120] border-white/10 text-xs"
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowAddForm(false)}
                className="rounded-full text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isMutating}
                className="rounded-full bg-blue-600 hover:bg-blue-500 text-white text-xs"
              >
                Save to Application Tracker
              </Button>
            </div>
          </form>
        </SurfacePanel>
      ) : null}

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

      {/* Main Split */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-4">
          {filteredJobs.length > 0 ? (
            filteredJobs.map((job) => {
              const currentStatus = job.application?.status ?? "none";
              const isUserTracked = job.postedLabel === "User-Tracked External Posting";

              return (
                <SurfacePanel key={job.id} innerClassName="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusPill
                          tone={isUserTracked ? "emerald" : "amber"}
                          label={job.postedLabel}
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
                        {job.company} · {job.location} ({job.workMode})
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
                      <span className="text-slate-400">Skill Alignment: </span>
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
                    <div className="flex flex-wrap items-center gap-2">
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

                      {job.externalUrl ? (
                        <a
                          href={job.externalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 px-2"
                        >
                          Posting <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : null}
                    </div>

                    <div className="flex items-center gap-2">
                      {job.application ? (
                        <button
                          type="button"
                          disabled={isMutating}
                          aria-label={`Remove application for ${job.title}`}
                          onClick={() =>
                            runAction("/api/jobs", {
                              action: "delete_application",
                              jobListingId: job.id,
                            })
                          }
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/10 hover:text-rose-400 transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      ) : null}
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
                  </div>
                </SurfacePanel>
              );
            })
          ) : (
            <SurfacePanel>
              <div className="text-center py-10 space-y-3">
                <Briefcase className="h-8 w-8 text-slate-500 mx-auto" />
                <h2 className="text-sm font-semibold text-slate-100">
                  No Tracked Roles Yet
                </h2>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Find a live role on the verified portals above and click &ldquo;Add Real Job
                  Posting&rdquo; to track applications and measure skill fit against your profile.
                </p>
              </div>
            </SurfacePanel>
          )}
        </div>

        {/* Right Column */}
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
              placeholder="Paste any real internship or job description here to compare required skills against your profile..."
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
                <div className="font-mono text-[10px] text-slate-400">
                  Engine:{" "}
                  <span
                    className={
                      jdAnalysis.engineMode === "gemini" ? "text-emerald-300" : "text-amber-300"
                    }
                  >
                    {jdAnalysis.engineMode === "gemini"
                      ? "Live Google Gemini"
                      : `Fallback (${jdAnalysis.fallbackReason ?? "unavailable"})`}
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

          <SurfacePanel innerClassName="space-y-4">
            <div className="flex items-center gap-2">
              <MessageSquareCode className="h-4 w-4 text-violet-400" />
              <h2 className="text-sm font-semibold text-slate-100">
                AI Interview Prep Sessions ({interviewSessions.length})
              </h2>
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
                      <StatusPill tone="violet" label={`${sess.questions.length} Questions`} />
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
                No interview sessions yet. Generate an interview drill grounded in your real
                profile and tracked roles.
              </p>
            )}
          </SurfacePanel>
        </div>
      </div>
    </div>
  );
}
