"use client";

import React, { useState } from "react";
import { Check, Compass, Sparkles, Sliders, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useWorkspace } from "@/components/careeros/workspace-provider";
import {
  ModuleHeader,
  StatusPill,
  SurfacePanel,
} from "@/components/careeros/ui-primitives";

const INTEREST_OPTIONS = [
  "Generative AI & Agents",
  "RAG Systems",
  "Model Evaluation",
  "Machine Learning",
  "Backend APIs",
  "MLOps & Cloud",
  "Data Analytics",
  "Full-Stack AI Apps",
];

const ONBOARDING_SKILLS = [
  { slug: "python", name: "Python" },
  { slug: "machine-learning", name: "Machine Learning" },
  { slug: "pytorch", name: "PyTorch" },
  { slug: "llm-engineering", name: "LLM Engineering" },
  { slug: "rag-architecture", name: "RAG & Vector Retrieval" },
  { slug: "evaluation-metrics", name: "AI Evaluation & Evals" },
  { slug: "fastapi-apis", name: "FastAPI & Backend APIs" },
  { slug: "sql-data", name: "SQL & Data Modeling" },
  { slug: "docker-mlops", name: "Docker & MLOps" },
];

export default function DiscoverPage() {
  const { snapshot, runAction, isMutating } = useWorkspace();
  const { profile, careerPaths, activeGoal, skills } = snapshot;

  const [activeTab, setActiveTab] = useState<string>(
    profile.onboardingCompleted ? "paths" : "onboarding"
  );

  // Onboarding Form State initialized from live profile
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [educationLevel, setEducationLevel] = useState(profile.educationLevel);
  const [degreeProgram, setDegreeProgram] = useState(profile.degreeProgram);
  const [institution, setInstitution] = useState(profile.institution);
  const [graduationYear, setGraduationYear] = useState(String(profile.graduationYear));
  const [currentSemester, setCurrentSemester] = useState(profile.currentSemester);
  const [location, setLocation] = useState(profile.location);
  const [preferredGoalText, setPreferredGoalText] = useState(
    activeGoal?.targetRole ?? "AI Engineer"
  );
  const [selectedInterests, setSelectedInterests] = useState<string[]>(
    profile.interests.length > 0 ? profile.interests : ["Generative AI & Agents", "RAG Systems"]
  );
  const [skillRatings, setSkillRatings] = useState<Record<string, number>>(() => {
    const map: Record<string, number> = {};
    for (const item of ONBOARDING_SKILLS) {
      const existing = skills.find((s) => s.slug === item.slug);
      map[item.slug] = existing?.proficiency ?? 45;
    }
    return map;
  });
  const [timelineDays, setTimelineDays] = useState<30 | 60 | 90>(90);

  const toggleInterest = (interest: string) => {
    setSelectedInterests((prev) =>
      prev.includes(interest) ? prev.filter((i) => i !== interest) : [...prev, interest]
    );
  };

  const handleOnboardingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await runAction("/api/discover", {
      action: "onboarding",
      displayName: displayName.trim() || "Alex",
      educationLevel: educationLevel.trim() || "Undergraduate",
      degreeProgram: degreeProgram.trim() || "B.Tech Computer Science",
      institution: institution.trim() || "Technical University",
      graduationYear: Number(graduationYear) || 2027,
      currentSemester: currentSemester.trim() || "Semester 6",
      location: location.trim() || "Remote",
      interests: selectedInterests.length > 0 ? selectedInterests : ["Artificial Intelligence"],
      preferredGoalText: preferredGoalText.trim() || "AI Engineer",
      skillRatings: Object.entries(skillRatings).map(([slug, proficiency]) => ({
        slug,
        proficiency,
      })),
    });
    if (res) {
      setActiveTab("paths");
    }
  };

  // Compute live comparative fit per career path from current student skills
  const skillBySlug = new Map(skills.map((s) => [s.slug, s.proficiency]));
  const computedPaths = careerPaths
    .map((path) => {
      const scores = path.requiredSkills.map((req) => {
        const current = skillBySlug.get(req.skillSlug) ?? 35;
        return Math.min(100, (current / req.targetProficiency) * 100);
      });
      const baseFit =
        scores.length > 0
          ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
          : 60;
      const isInterestMatch = path.slug === "ai-engineer" &&
        profile.interests.some((i) => /ai|rag|eval|ml/i.test(i));
      const fitScore = Math.min(97, Math.max(54, baseFit + (isInterestMatch ? 14 : 6)));
      return { path, fitScore };
    })
    .sort((a, b) => b.fitScore - a.fitScore);

  return (
    <div className="space-y-6">
      <ModuleHeader
        eyebrow="Module 01 · Discover"
        title="Career Discovery, Assessment & Path Calibration"
        description="Complete student onboarding, evaluate skills against market competencies, compare high-fit career paths, and lock your active trajectory."
        actions={
          <StatusPill
            tone={profile.onboardingCompleted ? "emerald" : "amber"}
            icon={<Compass className="h-3 w-3" />}
            label={
              activeGoal
                ? `Active: ${activeGoal.targetRole} (${activeGoal.fitScore}% Fit)`
                : "Awaiting Onboarding"
            }
          />
        }
      />

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-5">
        <TabsList className="bg-[#0B1120] border border-white/[0.08] p-1 rounded-xl">
          <TabsTrigger value="paths" className="rounded-lg text-xs">
            Career Recommendations & Compare
          </TabsTrigger>
          <TabsTrigger value="onboarding" className="rounded-lg text-xs">
            Student Onboarding & Skill Calibration
          </TabsTrigger>
        </TabsList>

        <TabsContent value="paths" className="space-y-5">
          {/* Horizon Selector */}
          <SurfacePanel>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  Target Execution Horizon
                </h2>
                <p className="text-xs text-slate-400">
                  Selecting a career path automatically calibrates your skill targets, generates a
                  new roadmap, and updates resume & job matching.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {([30, 60, 90] as const).map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setTimelineDays(days)}
                    className={`rounded-full px-3.5 py-1.5 font-mono text-xs border transition-colors cursor-pointer ${
                      timelineDays === days
                        ? "border-blue-500/40 bg-blue-500/20 text-blue-200"
                        : "border-white/10 bg-white/[0.03] text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {days} Days
                  </button>
                ))}
              </div>
            </div>
          </SurfacePanel>

          {/* Path Comparison Matrix */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {computedPaths.map(({ path, fitScore }, idx) => {
              const isSelected = activeGoal?.careerPathId === path.id;
              return (
                <SurfacePanel
                  key={path.id}
                  className={isSelected ? "border-blue-500/40" : undefined}
                  innerClassName="space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {idx === 0 ? (
                          <StatusPill
                            tone="violet"
                            icon={<Sparkles className="h-3 w-3" />}
                            label="Top AI Recommendation"
                          />
                        ) : null}
                        {isSelected ? (
                          <StatusPill
                            tone="emerald"
                            icon={<Check className="h-3 w-3" />}
                            label="Active Path"
                          />
                        ) : null}
                      </div>
                      <h3 className="text-lg font-semibold text-slate-50">{path.title}</h3>
                      <p className="text-xs text-blue-300">{path.domain}</p>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="font-mono text-2xl font-semibold text-slate-50 tabular-nums">
                        {fitScore}%
                      </div>
                      <div className="text-[10px] font-mono uppercase text-slate-400">
                        Suitability
                      </div>
                    </div>
                  </div>

                  <p className="text-xs leading-relaxed text-slate-300">{path.description}</p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div className="rounded-lg border border-white/[0.06] bg-[#0B1120] p-2.5">
                      <span className="block text-[10px] font-mono uppercase text-slate-500">
                        Outlook
                      </span>
                      <span className="text-slate-200">{path.demandOutlook}</span>
                    </div>
                    <div className="rounded-lg border border-white/[0.06] bg-[#0B1120] p-2.5">
                      <span className="block text-[10px] font-mono uppercase text-slate-500">
                        Compensation Band
                      </span>
                      <span className="text-slate-200">{path.medianEntrySalary}</span>
                    </div>
                  </div>

                  {/* Skill Match Breakdown */}
                  <div className="space-y-2">
                    <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                      Core Skill Requirements vs. Your Profile
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {path.requiredSkills.slice(0, 6).map((req) => {
                        const current = skillBySlug.get(req.skillSlug) ?? 32;
                        const gap = Math.max(0, req.targetProficiency - current);
                        return (
                          <div
                            key={req.skillSlug}
                            className="rounded-lg border border-white/[0.06] bg-[#090F1D] px-2.5 py-2 space-y-1"
                          >
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="text-slate-200 truncate">{req.skillName}</span>
                              <span className="font-mono text-slate-400 tabular-nums">
                                {current}/{req.targetProficiency}
                              </span>
                            </div>
                            <div className="h-1 w-full rounded-full bg-white/[0.06] overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  gap === 0 ? "bg-emerald-500" : "bg-blue-500"
                                }`}
                                style={{
                                  width: `${Math.min(100, (current / req.targetProficiency) * 100)}%`,
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="pt-2 flex items-center justify-between gap-3">
                    <span className="text-[11px] text-slate-400">
                      {path.coreResponsibilities[0]}
                    </span>
                    <Button
                      size="sm"
                      disabled={isMutating}
                      onClick={() =>
                        runAction("/api/discover", {
                          action: "select_path",
                          careerPathIdOrSlug: path.id,
                          timelineDays,
                        })
                      }
                      className={
                        isSelected
                          ? "rounded-full bg-emerald-600/80 hover:bg-emerald-600 text-white shrink-0"
                          : "rounded-full bg-blue-600 hover:bg-blue-500 text-white shrink-0"
                      }
                    >
                      {isSelected ? `Recalibrate ${timelineDays}d` : `Select ${path.title}`}
                      <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                    </Button>
                  </div>
                </SurfacePanel>
              );
            })}
          </div>
        </TabsContent>

        {/* Onboarding & Calibration Form */}
        <TabsContent value="onboarding">
          <SurfacePanel>
            <form onSubmit={handleOnboardingSubmit} className="space-y-6">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                <Sliders className="h-4 w-4 text-blue-400" />
                Unified Student Onboarding & Self-Assessment
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-1.5">
                  <label htmlFor="displayName" className="text-xs text-slate-300">
                    Student Name
                  </label>
                  <Input
                    id="displayName"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    required
                    className="bg-[#0B1120] border-white/10"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="degreeProgram" className="text-xs text-slate-300">
                    Education / Degree Program
                  </label>
                  <Input
                    id="degreeProgram"
                    value={degreeProgram}
                    onChange={(e) => setDegreeProgram(e.target.value)}
                    required
                    className="bg-[#0B1120] border-white/10"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="institution" className="text-xs text-slate-300">
                    Institution
                  </label>
                  <Input
                    id="institution"
                    value={institution}
                    onChange={(e) => setInstitution(e.target.value)}
                    required
                    className="bg-[#0B1120] border-white/10"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="educationLevel" className="text-xs text-slate-300">
                    Education Level
                  </label>
                  <Input
                    id="educationLevel"
                    value={educationLevel}
                    onChange={(e) => setEducationLevel(e.target.value)}
                    required
                    className="bg-[#0B1120] border-white/10"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="currentSemester" className="text-xs text-slate-300">
                    Current Semester / Year
                  </label>
                  <Input
                    id="currentSemester"
                    value={currentSemester}
                    onChange={(e) => setCurrentSemester(e.target.value)}
                    required
                    className="bg-[#0B1120] border-white/10"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="preferredGoalText" className="text-xs text-slate-300">
                    Career Aspiration
                  </label>
                  <Input
                    id="preferredGoalText"
                    value={preferredGoalText}
                    onChange={(e) => setPreferredGoalText(e.target.value)}
                    placeholder="e.g., AI Engineer"
                    required
                    className="bg-[#0B1120] border-white/10"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="graduationYear" className="text-xs text-slate-300">
                    Graduation Year
                  </label>
                  <Input
                    id="graduationYear"
                    type="number"
                    value={graduationYear}
                    onChange={(e) => setGraduationYear(e.target.value)}
                    required
                    className="bg-[#0B1120] border-white/10"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="location" className="text-xs text-slate-300">
                    Location
                  </label>
                  <Input
                    id="location"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    required
                    className="bg-[#0B1120] border-white/10"
                  />
                </div>
              </div>

              {/* Interests */}
              <div className="space-y-2">
                <span className="text-xs text-slate-300 block">
                  Career & Technical Interests
                </span>
                <div className="flex flex-wrap gap-2">
                  {INTEREST_OPTIONS.map((item) => {
                    const active = selectedInterests.includes(item);
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => toggleInterest(item)}
                        className={`rounded-full px-3 py-1.5 text-xs border transition-colors cursor-pointer ${
                          active
                            ? "border-blue-500/45 bg-blue-500/20 text-blue-200"
                            : "border-white/10 bg-[#0B1120] text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        {item}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Skill Self-Assessment Sliders */}
              <div className="space-y-3">
                <span className="text-xs text-slate-300 block">
                  Baseline Skill Self-Assessment (0–100)
                </span>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {ONBOARDING_SKILLS.map((sk) => {
                    const val = skillRatings[sk.slug] ?? 45;
                    return (
                      <div
                        key={sk.slug}
                        className="rounded-xl border border-white/[0.07] bg-[#0B1120] p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <label htmlFor={`skill-${sk.slug}`} className="text-slate-200">
                            {sk.name}
                          </label>
                          <span className="font-mono text-blue-400 tabular-nums">{val}%</span>
                        </div>
                        <input
                          id={`skill-${sk.slug}`}
                          type="range"
                          min={0}
                          max={100}
                          value={val}
                          onChange={(e) =>
                            setSkillRatings((prev) => ({
                              ...prev,
                              [sk.slug]: Number(e.target.value),
                            }))
                          }
                          className="w-full accent-blue-500"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <Button
                  type="submit"
                  disabled={isMutating}
                  className="rounded-full bg-blue-600 hover:bg-blue-500 text-white px-6"
                >
                  <Sparkles className="mr-2 h-4 w-4" />
                  Run CareerOS Assessment & Initialize Modules
                </Button>
              </div>
            </form>
          </SurfacePanel>
        </TabsContent>
      </Tabs>
    </div>
  );
}
