import {
  analyze_job_description,
  analyze_resume,
  career_agent,
  career_assessment,
  generate_career_roadmap,
  generate_interview_questions,
  generate_learning_missions,
  generate_project_ideas,
  match_opportunities,
} from "@/lib/ai/gemini-service";
import { getRequestAccessContext, type RequestAccessContext } from "@/lib/auth/session";
import { careerOSRepository } from "@/lib/db/repository";
import {
  buildWorkspaceSnapshot,
  computeJobMatch,
  hydrateSkills,
  recomputeIntelligenceInMemory,
} from "./intelligence-metrics";
import type {
  AIEngineMode,
  AIProposedAction,
  CareerOSDatabase,
  CareerOSWorkspaceSnapshot,
  IntelligenceCascadeResult,
  JobApplicationRecord,
  JobListingRecord,
  OpportunityMatchRecord,
  ProjectRecord,
  ResumeRecord,
} from "@/lib/types/careeros";

export class UnauthorizedAccessError extends Error {
  constructor() {
    super("Authentication or Demo Mode is required");
    this.name = "UnauthorizedAccessError";
  }
}

async function requireSessionContext(): Promise<
  Extract<RequestAccessContext, { mode: "live" | "demo" }>
> {
  const ctx = await getRequestAccessContext();
  if (ctx.mode === "unauthenticated") {
    throw new UnauthorizedAccessError();
  }
  return ctx;
}

function awardAchievementIfMissing(
  db: CareerOSDatabase,
  userId: string,
  badgeCode: string,
  title: string,
  description: string,
  category: "onboarding" | "learning" | "project" | "roadmap" | "opportunity" | "identity",
  sourceModule: string,
  sourceEntityId: string | null
): boolean {
  const exists = db.achievements.some((a) => a.userId === userId && a.badgeCode === badgeCode);
  if (exists) return false;
  db.achievements.push({
    id: crypto.randomUUID(),
    userId,
    title,
    description,
    category,
    badgeCode,
    sourceModule,
    sourceEntityId,
    awardedAt: new Date().toISOString(),
  });
  return true;
}

async function rebuildResumeInDb(
  db: CareerOSDatabase,
  userId: string,
  accessMode: "live" | "demo",
  targetRoleOverride?: string
): Promise<{ resume: ResumeRecord; engineMode: AIEngineMode; fallbackReason?: string }> {
  const now = new Date().toISOString();
  const snapshot = buildWorkspaceSnapshot(db, userId, accessMode);
  const targetRole = targetRoleOverride || snapshot.activeGoal?.targetRole || "AI Engineer";
  const aiResult = await analyze_resume(snapshot, targetRole);

  const projectEntries = snapshot.projects.slice(0, 4).map((p) => ({
    title: p.status === "in_progress" ? `${p.title} (In Progress)` : p.title,
    stack: p.techStack,
    highlights: [
      p.impactSummary || p.tagline,
      ...p.milestones
        .filter((m) => m.completed)
        .slice(0, 2)
        .map((m) => `Delivered: ${m.title}`),
    ],
  }));

  const groupedSkills = snapshot.skills
    .filter((s) => s.proficiency > 0)
    .reduce<Record<string, string[]>>((acc, s) => {
      const key = s.category;
      if (!acc[key]) acc[key] = [];
      acc[key].push(`${s.name} (${s.proficiency}%)`);
      return acc;
    }, {});

  const newResume: ResumeRecord = {
    id: snapshot.resume?.id ?? crypto.randomUUID(),
    userId,
    versionLabel: `${targetRole} — CareerOS Live Resume`,
    targetRole,
    headline: aiResult.data.headline,
    professionalSummary: aiResult.data.professionalSummary,
    resumeSections: {
      education: {
        degree: snapshot.profile.degreeProgram || "Degree Program",
        institution: snapshot.profile.institution || "Institution",
        graduationYear: snapshot.profile.graduationYear,
        highlights: [
          `${snapshot.profile.currentSemester || "Current"} · ${snapshot.profile.educationLevel || "Student"}`,
          ...snapshot.profile.certifications.map((c) => `${c.title} (${c.issuer}, ${c.year})`),
        ],
      },
      technicalSkills: Object.entries(groupedSkills).map(([group, items]) => ({
        group,
        items,
      })),
      projects: projectEntries,
      achievements: snapshot.achievements.map((a) => `${a.title}: ${a.description}`),
    },
    atsScore: Math.round(aiResult.data.atsScore),
    analysisFeedback: {
      strengths: aiResult.data.strengths,
      improvements: aiResult.data.improvements,
      keywordCoveragePct: Math.min(100, Math.round(aiResult.data.atsScore * 0.96)),
      matchedKeywords: aiResult.data.matchedKeywords,
      missingKeywords: aiResult.data.missingKeywords,
    },
    linkedinRecommendations: aiResult.data.linkedinRecommendations,
    selfIntroShort: aiResult.data.selfIntroShort,
    selfIntroPitch: aiResult.data.selfIntroPitch,
    createdAt: snapshot.resume?.createdAt ?? now,
    updatedAt: now,
  };

  const existingIdx = db.resumes.findIndex((r) => r.id === newResume.id);
  if (existingIdx >= 0) {
    db.resumes[existingIdx] = newResume;
  } else {
    db.resumes.push(newResume);
  }
  return {
    resume: newResume,
    engineMode: aiResult.engineMode,
    fallbackReason: aiResult.fallbackReason,
  };
}

export async function getWorkspaceSnapshot(): Promise<CareerOSWorkspaceSnapshot | null> {
  const ctx = await getRequestAccessContext();
  if (ctx.mode === "unauthenticated") return null;
  const db = await careerOSRepository.loadForContext(ctx);
  return buildWorkspaceSnapshot(db, ctx.userId, ctx.mode);
}

export async function resetDemoState(
  mode: "active_demo" | "fresh_onboarding"
): Promise<IntelligenceCascadeResult> {
  const ctx = await requireSessionContext();
  if (ctx.mode !== "demo") {
    throw new Error("Demo state reset is only available in Demo Mode.");
  }
  const db = await careerOSRepository.resetDemoDatabase(mode);
  const snapshot = buildWorkspaceSnapshot(db, ctx.userId, "demo");
  return {
    message:
      mode === "active_demo"
        ? "Demo Mode reset to Alex sample workspace."
        : "Demo Mode reset to fresh pre-onboarding slate.",
    cascadeSteps: [
      `Loaded isolated ${mode} sample state`,
      "Your real Supabase account remains untouched",
    ],
    snapshot,
  };
}

export async function completeOnboarding(input: {
  displayName: string;
  educationLevel: string;
  degreeProgram: string;
  institution: string;
  graduationYear: number;
  currentSemester: string;
  location: string;
  interests: string[];
  preferredGoalText: string;
  skillRatings: { slug: string; proficiency: number }[];
}): Promise<IntelligenceCascadeResult> {
  const ctx = await requireSessionContext();
  const db = await careerOSRepository.loadForContext(ctx);
  const prevDb = structuredClone(db);
  const now = new Date().toISOString();
  const userId = ctx.userId;

  const profile = db.student_profiles.find((p) => p.userId === userId)!;
  const userRow = db.users.find((u) => u.id === userId)!;
  userRow.fullName = input.displayName;
  userRow.updatedAt = now;

  profile.displayName = input.displayName;
  profile.educationLevel = input.educationLevel;
  profile.degreeProgram = input.degreeProgram;
  profile.institution = input.institution;
  profile.graduationYear = input.graduationYear;
  profile.currentSemester = input.currentSemester;
  profile.location = input.location;
  profile.interests = input.interests;
  profile.bio = `${input.degreeProgram} student focused on ${input.interests.join(", ") || input.preferredGoalText}.`;
  profile.onboardingCompleted = true;
  profile.updatedAt = now;

  for (const rating of input.skillRatings) {
    const skillMeta = db.skills.find((s) => s.slug === rating.slug);
    if (!skillMeta) continue;
    const existing = db.student_skills.find(
      (ss) => ss.userId === userId && ss.skillId === skillMeta.id
    );
    if (existing) {
      existing.proficiency = rating.proficiency;
      existing.updatedAt = now;
    } else {
      db.student_skills.push({
        id: crypto.randomUUID(),
        userId,
        skillId: skillMeta.id,
        proficiency: rating.proficiency,
        targetProficiency: 80,
        confidenceSource: "self_assessed",
        evidenceCount: 0,
        lastVerifiedAt: null,
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  const skillRatingsWithNames = input.skillRatings.map((r) => ({
    slug: r.slug,
    name: db.skills.find((s) => s.slug === r.slug)?.name ?? r.slug,
    proficiency: r.proficiency,
  }));

  const assessment = await career_assessment({
    displayName: input.displayName,
    degreeProgram: input.degreeProgram,
    interests: input.interests,
    preferredGoalText: input.preferredGoalText,
    skillRatings: skillRatingsWithNames,
    availablePaths: db.career_paths,
  });

  const matchedPath =
    db.career_paths.find((p) => p.slug === assessment.data.recommendedPathSlug) ??
    db.career_paths[0];

  db.career_goals
    .filter((g) => g.userId === userId)
    .forEach((g) => {
      g.status = "paused";
      g.updatedAt = now;
    });

  const newGoalId = crypto.randomUUID();
  db.career_goals.push({
    id: newGoalId,
    userId,
    careerPathId: matchedPath.id,
    targetRole: matchedPath.title,
    targetTimelineDays: 90,
    fitScore: Math.round(assessment.data.fitScore),
    suitabilitySummary: assessment.data.suitabilitySummary,
    status: "active",
    selectedAt: now,
    createdAt: now,
    updatedAt: now,
  });
  profile.activeCareerGoalId = newGoalId;

  awardAchievementIfMissing(
    db,
    userId,
    "ONBOARDING_CALIBRATED",
    "Onboarding Calibrated",
    `Completed profile assessment and matched ${matchedPath.title} (${Math.round(assessment.data.fitScore)}% fit).`,
    "onboarding",
    "Discover",
    newGoalId
  );

  recomputeIntelligenceInMemory(
    db,
    userId,
    "Onboarding Completed",
    `${input.displayName} onboarded and assessed for ${matchedPath.title}.`,
    ["Discover"]
  );

  const hydratedSkills = hydrateSkills(db, userId);
  const topGaps = hydratedSkills
    .filter((s) => s.gap > 0)
    .sort((a, b) => b.gap - a.gap)
    .slice(0, 4)
    .map((s) => ({ name: s.name, proficiency: s.proficiency, target: s.targetProficiency }));

  const snapForMissions = buildWorkspaceSnapshot(db, userId, ctx.mode);
  const [roadmapAI, missionsAI] = await Promise.all([
    generate_career_roadmap({
      targetRole: matchedPath.title,
      horizonDays: 90,
      topGaps,
      degreeProgram: input.degreeProgram,
    }),
    generate_learning_missions(snapForMissions),
  ]);

  db.career_roadmaps
    .filter((r) => r.userId === userId)
    .forEach((r) => {
      r.status = "archived";
      r.updatedAt = now;
    });

  const roadmapId = crypto.randomUUID();
  db.career_roadmaps.push({
    id: roadmapId,
    userId,
    careerGoalId: newGoalId,
    title: roadmapAI.data.title,
    summary: roadmapAI.data.summary,
    horizonDays: 90,
    status: "active",
    aiAdaptationNote: roadmapAI.data.aiAdaptationNote,
    completionPct: 0,
    createdAt: now,
    updatedAt: now,
  });

  roadmapAI.data.milestones.forEach((ms, idx) => {
    db.roadmap_milestones.push({
      id: crypto.randomUUID(),
      roadmapId,
      userId,
      phaseDay: ms.phaseDay,
      weekNumber: ms.weekNumber,
      title: ms.title,
      description: ms.description,
      skillTargets: ms.skillTargets,
      weeklyTasks: ms.tasks.map((t, tIdx) => ({
        id: `t_${idx}_${tIdx}_${crypto.randomUUID().slice(0, 6)}`,
        title: t.title,
        completed: false,
        moduleLink: t.moduleLink,
      })),
      status: idx < 2 ? "active" : "locked",
      orderIndex: idx + 1,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    });
  });

  for (const m of missionsAI.data.missions) {
    const sk = db.skills.find((s) => s.slug === m.skillSlug);
    db.learning_progress.push({
      id: crypto.randomUUID(),
      userId,
      resourceId: db.learning_resources.find((r) => r.skillId === sk?.id)?.id ?? null,
      skillId: sk?.id ?? null,
      missionTitle: m.missionTitle,
      missionType: m.missionType,
      status: "not_started",
      progressPct: 0,
      xpEarned: 0,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    });
  }

  recomputeIntelligenceInMemory(
    db,
    userId,
    "Ecosystem Calibrated",
    `Assessed ${matchedPath.title}, generated ${roadmapAI.data.milestones.length} roadmap milestones, and identified ${topGaps.length} priority gaps.`,
    ["Discover", "My Roadmap", "Learn & Upskill", "Opportunities"]
  );

  await careerOSRepository.saveForContext(ctx, prevDb, db);
  return {
    message: `Profile calibrated for ${matchedPath.title} (${Math.round(assessment.data.fitScore)}% fit).`,
    cascadeSteps: [
      `Saved ${input.displayName}'s profile & ${input.skillRatings.length} assessed skills`,
      `Locked goal: ${matchedPath.title} (${Math.round(assessment.data.fitScore)}% fit)`,
      `Generated ${roadmapAI.data.milestones.length} roadmap milestones & ${missionsAI.data.missions.length} gap missions`,
    ],
    aiEngineUsed: roadmapAI.engineMode,
    aiFallbackReason: roadmapAI.fallbackReason,
    snapshot: buildWorkspaceSnapshot(db, userId, ctx.mode),
  };
}

export async function selectCareerPath(
  careerPathIdOrSlug: string,
  timelineDays: 30 | 60 | 90 = 90
): Promise<IntelligenceCascadeResult> {
  const ctx = await requireSessionContext();
  const db = await careerOSRepository.loadForContext(ctx);
  const prevDb = structuredClone(db);
  const now = new Date().toISOString();
  const userId = ctx.userId;
  const profile = db.student_profiles.find((p) => p.userId === userId)!;

  const path = db.career_paths.find(
    (p) => p.id === careerPathIdOrSlug || p.slug === careerPathIdOrSlug
  );
  if (!path) throw new Error("Career path not found");

  db.career_goals
    .filter((g) => g.userId === userId)
    .forEach((g) => {
      g.status = "paused";
      g.updatedAt = now;
    });

  const skills = hydrateSkills(db, userId);
  const skillBySlug = new Map(skills.map((s) => [s.slug, s.proficiency]));
  const avgFit =
    skills.length > 0
      ? Math.min(
          100,
          Math.max(
            0,
            Math.round(
              path.requiredSkills.reduce(
                (acc, req) =>
                  acc +
                  Math.min(100, ((skillBySlug.get(req.skillSlug) ?? 0) / req.targetProficiency) * 100),
                0
              ) / Math.max(1, path.requiredSkills.length)
            )
          )
        )
      : 0;

  const goalId = crypto.randomUUID();
  db.career_goals.push({
    id: goalId,
    userId,
    careerPathId: path.id,
    targetRole: path.title,
    targetTimelineDays: timelineDays,
    fitScore: avgFit,
    suitabilitySummary: `${path.title} selected as active target (${avgFit}% baseline readiness).`,
    status: "active",
    selectedAt: now,
    createdAt: now,
    updatedAt: now,
  });

  profile.activeCareerGoalId = goalId;
  profile.updatedAt = now;

  recomputeIntelligenceInMemory(
    db,
    userId,
    `Career Goal Selected: ${path.title}`,
    `Aligned skill targets for ${path.title}.`,
    ["Discover"]
  );

  const updatedSkills = hydrateSkills(db, userId);
  const topGaps = updatedSkills
    .filter((s) => s.gap > 0)
    .sort((a, b) => b.gap - a.gap)
    .slice(0, 4)
    .map((s) => ({ name: s.name, proficiency: s.proficiency, target: s.targetProficiency }));

  const roadmapAI = await generate_career_roadmap({
    targetRole: path.title,
    horizonDays: timelineDays,
    topGaps,
    degreeProgram: profile.degreeProgram || "Computer Science",
  });

  db.career_roadmaps
    .filter((r) => r.userId === userId)
    .forEach((r) => {
      r.status = "archived";
      r.updatedAt = now;
    });

  const roadmapId = crypto.randomUUID();
  db.career_roadmaps.push({
    id: roadmapId,
    userId,
    careerGoalId: goalId,
    title: roadmapAI.data.title,
    summary: roadmapAI.data.summary,
    horizonDays: timelineDays,
    status: "active",
    aiAdaptationNote: roadmapAI.data.aiAdaptationNote,
    completionPct: 0,
    createdAt: now,
    updatedAt: now,
  });

  roadmapAI.data.milestones.forEach((ms, idx) => {
    db.roadmap_milestones.push({
      id: crypto.randomUUID(),
      roadmapId,
      userId,
      phaseDay: ms.phaseDay,
      weekNumber: ms.weekNumber,
      title: ms.title,
      description: ms.description,
      skillTargets: ms.skillTargets,
      weeklyTasks: ms.tasks.map((t, tIdx) => ({
        id: `t_${idx}_${tIdx}_${crypto.randomUUID().slice(0, 6)}`,
        title: t.title,
        completed: false,
        moduleLink: t.moduleLink,
      })),
      status: idx < 2 ? "active" : "locked",
      orderIndex: idx + 1,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    });
  });

  recomputeIntelligenceInMemory(
    db,
    userId,
    `Career Vector Switched to ${path.title}`,
    `Generated ${timelineDays}-day roadmap and recalculated skill gaps and matches.`,
    ["Discover", "My Roadmap", "Learn & Upskill", "Opportunities", "Internships & Jobs"]
  );

  await careerOSRepository.saveForContext(ctx, prevDb, db);
  return {
    message: `Target career path switched to ${path.title} (${timelineDays}-day plan).`,
    cascadeSteps: [
      `Active goal locked: ${path.title} (${avgFit}% baseline alignment)`,
      "Recalculated target proficiencies & skill gaps",
      `Generated ${roadmapAI.data.milestones.length} roadmap milestones`,
    ],
    aiEngineUsed: roadmapAI.engineMode,
    aiFallbackReason: roadmapAI.fallbackReason,
    snapshot: buildWorkspaceSnapshot(db, userId, ctx.mode),
  };
}

export async function regenerateRoadmap(
  horizonDays: 30 | 60 | 90 = 90
): Promise<IntelligenceCascadeResult> {
  const ctx = await requireSessionContext();
  const db = await careerOSRepository.loadForContext(ctx);
  const prevDb = structuredClone(db);
  const now = new Date().toISOString();
  const userId = ctx.userId;
  const profile = db.student_profiles.find((p) => p.userId === userId)!;
  const activeGoal =
    db.career_goals.find((g) => g.id === profile.activeCareerGoalId) ??
    db.career_goals.find((g) => g.userId === userId && g.status === "active");

  if (!activeGoal) {
    throw new Error("Select a career goal in Discover before generating a roadmap");
  }

  const skills = hydrateSkills(db, userId);
  const topGaps = skills
    .filter((s) => s.gap > 0)
    .sort((a, b) => b.gap - a.gap)
    .slice(0, 4)
    .map((s) => ({ name: s.name, proficiency: s.proficiency, target: s.targetProficiency }));

  const roadmapAI = await generate_career_roadmap({
    targetRole: activeGoal.targetRole,
    horizonDays,
    topGaps,
    degreeProgram: profile.degreeProgram || "Computer Science",
  });

  db.career_roadmaps
    .filter((r) => r.userId === userId)
    .forEach((r) => {
      r.status = "archived";
      r.updatedAt = now;
    });

  const roadmapId = crypto.randomUUID();
  db.career_roadmaps.push({
    id: roadmapId,
    userId,
    careerGoalId: activeGoal.id,
    title: roadmapAI.data.title,
    summary: roadmapAI.data.summary,
    horizonDays,
    status: "active",
    aiAdaptationNote: roadmapAI.data.aiAdaptationNote,
    completionPct: 0,
    createdAt: now,
    updatedAt: now,
  });

  roadmapAI.data.milestones.forEach((ms, idx) => {
    db.roadmap_milestones.push({
      id: crypto.randomUUID(),
      roadmapId,
      userId,
      phaseDay: ms.phaseDay,
      weekNumber: ms.weekNumber,
      title: ms.title,
      description: ms.description,
      skillTargets: ms.skillTargets,
      weeklyTasks: ms.tasks.map((t, tIdx) => ({
        id: `t_${idx}_${tIdx}_${crypto.randomUUID().slice(0, 6)}`,
        title: t.title,
        completed: false,
        moduleLink: t.moduleLink,
      })),
      status: idx < 2 ? "active" : "locked",
      orderIndex: idx + 1,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    });
  });

  recomputeIntelligenceInMemory(
    db,
    userId,
    `Adapted ${horizonDays}-Day Roadmap`,
    `Generated ${roadmapAI.data.milestones.length} milestones for ${activeGoal.targetRole}.`,
    ["My Roadmap", "Overview"]
  );

  await careerOSRepository.saveForContext(ctx, prevDb, db);
  return {
    message: `Generated ${horizonDays}-day roadmap for ${activeGoal.targetRole}.`,
    cascadeSteps: [
      `Built ${roadmapAI.data.milestones.length} milestones around top skill gaps`,
      "Updated active timeline & next-best-action",
    ],
    aiEngineUsed: roadmapAI.engineMode,
    aiFallbackReason: roadmapAI.fallbackReason,
    snapshot: buildWorkspaceSnapshot(db, userId, ctx.mode),
  };
}

export async function toggleRoadmapTask(
  milestoneId: string,
  taskId: string
): Promise<IntelligenceCascadeResult> {
  const ctx = await requireSessionContext();
  const db = await careerOSRepository.loadForContext(ctx);
  const prevDb = structuredClone(db);
  const now = new Date().toISOString();
  const userId = ctx.userId;

  const milestone = db.roadmap_milestones.find(
    (m) => m.id === milestoneId && m.userId === userId
  );
  if (!milestone) throw new Error("Milestone not found");

  const task = milestone.weeklyTasks.find((t) => t.id === taskId);
  if (!task) throw new Error("Task not found");

  task.completed = !task.completed;
  milestone.updatedAt = now;

  const allDone = milestone.weeklyTasks.every((t) => t.completed);
  if (allDone && milestone.status !== "completed") {
    milestone.status = "completed";
    milestone.completedAt = now;
  } else if (!allDone && milestone.status === "completed") {
    milestone.status = "active";
    milestone.completedAt = null;
  }

  recomputeIntelligenceInMemory(
    db,
    userId,
    allDone ? `Roadmap Milestone Completed: ${milestone.title}` : "Roadmap Task Updated",
    allDone
      ? `Completed "${milestone.title}" and unlocked downstream roadmap milestones.`
      : `Updated task "${task.title}" on roadmap.`,
    ["My Roadmap", "Overview"]
  );

  await careerOSRepository.saveForContext(ctx, prevDb, db);
  return {
    message: allDone
      ? `Milestone "${milestone.title}" completed!`
      : `Updated task "${task.title}".`,
    cascadeSteps: [
      `Task "${task.title}" marked ${task.completed ? "completed" : "pending"}`,
      ...(allDone ? ["Milestone completed & downstream milestone unlocked"] : []),
      "Recalculated roadmap progress & next-best-action",
    ],
    snapshot: buildWorkspaceSnapshot(db, userId, ctx.mode),
  };
}

export async function completeRoadmapMilestone(
  milestoneId: string
): Promise<IntelligenceCascadeResult> {
  const ctx = await requireSessionContext();
  const db = await careerOSRepository.loadForContext(ctx);
  const prevDb = structuredClone(db);
  const now = new Date().toISOString();
  const userId = ctx.userId;

  const milestone = db.roadmap_milestones.find(
    (m) => m.id === milestoneId && m.userId === userId
  );
  if (!milestone) throw new Error("Milestone not found");

  milestone.weeklyTasks.forEach((t) => {
    t.completed = true;
  });
  milestone.status = "completed";
  milestone.completedAt = now;
  milestone.updatedAt = now;

  awardAchievementIfMissing(
    db,
    userId,
    `PHASE_${milestone.phaseDay}_DONE`,
    `Day ${milestone.phaseDay} Milestone Cleared`,
    `Completed roadmap milestone: ${milestone.title}.`,
    "roadmap",
    "My Roadmap",
    milestone.id
  );

  recomputeIntelligenceInMemory(
    db,
    userId,
    `Roadmap Milestone Completed: ${milestone.title}`,
    `Completed all tasks in Week ${milestone.weekNumber} and unlocked subsequent roadmap phases.`,
    ["My Roadmap", "Overview"]
  );

  await careerOSRepository.saveForContext(ctx, prevDb, db);
  return {
    message: `Completed milestone "${milestone.title}" and unlocked the next step.`,
    cascadeSteps: [
      `All weekly tasks marked complete for "${milestone.title}"`,
      "Unlocked subsequent roadmap milestones & updated readiness",
    ],
    snapshot: buildWorkspaceSnapshot(db, userId, ctx.mode),
  };
}

export async function generateLearningMissionsForGaps(): Promise<IntelligenceCascadeResult> {
  const ctx = await requireSessionContext();
  const db = await careerOSRepository.loadForContext(ctx);
  const prevDb = structuredClone(db);
  const now = new Date().toISOString();
  const userId = ctx.userId;
  const snapshot = buildWorkspaceSnapshot(db, userId, ctx.mode);

  const aiMissions = await generate_learning_missions(snapshot);
  const added: string[] = [];

  for (const item of aiMissions.data.missions) {
    const skillMeta = db.skills.find((s) => s.slug === item.skillSlug);
    const existsPending = db.learning_progress.some(
      (lp) =>
        lp.userId === userId &&
        lp.status !== "completed" &&
        lp.missionTitle.toLowerCase() === item.missionTitle.toLowerCase()
    );
    if (existsPending) continue;

    db.learning_progress.push({
      id: crypto.randomUUID(),
      userId,
      resourceId: db.learning_resources.find((r) => r.skillId === skillMeta?.id)?.id ?? null,
      skillId: skillMeta?.id ?? null,
      missionTitle: item.missionTitle,
      missionType: item.missionType,
      status: "not_started",
      progressPct: 0,
      xpEarned: 0,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    });
    added.push(item.missionTitle);
  }

  recomputeIntelligenceInMemory(
    db,
    userId,
    "Gap Learning Missions Generated",
    `Generated ${added.length} learning missions targeting current skill gaps.`,
    ["Learn & Upskill", "Overview"]
  );

  await careerOSRepository.saveForContext(ctx, prevDb, db);
  return {
    message: `Added ${added.length} new gap-targeted learning mission(s).`,
    cascadeSteps: [
      "Analyzed skill gaps against target role thresholds",
      `Created ${added.length} mission(s) in Learn & Upskill`,
    ],
    aiEngineUsed: aiMissions.engineMode,
    aiFallbackReason: aiMissions.fallbackReason,
    snapshot: buildWorkspaceSnapshot(db, userId, ctx.mode),
  };
}

export async function completeLearningMission(
  missionId: string
): Promise<IntelligenceCascadeResult> {
  const ctx = await requireSessionContext();
  const db = await careerOSRepository.loadForContext(ctx);
  const prevDb = structuredClone(db);
  const now = new Date().toISOString();
  const userId = ctx.userId;

  const mission = db.learning_progress.find(
    (lp) => lp.id === missionId && lp.userId === userId
  );
  if (!mission) throw new Error("Learning mission not found");
  if (mission.status === "completed") {
    return {
      message: "Mission already completed.",
      cascadeSteps: [],
      snapshot: buildWorkspaceSnapshot(db, userId, ctx.mode),
    };
  }

  mission.status = "completed";
  mission.progressPct = 100;
  mission.xpEarned = Math.max(mission.xpEarned, 125);
  mission.completedAt = now;
  mission.updatedAt = now;

  let skillName = "Core Engineering";
  if (mission.skillId) {
    const skillMeta = db.skills.find((s) => s.id === mission.skillId);
    skillName = skillMeta?.name ?? skillName;
    const ss = db.student_skills.find(
      (x) => x.userId === userId && x.skillId === mission.skillId
    );
    if (ss) {
      ss.proficiency = Math.min(100, ss.proficiency + 8);
      if (ss.confidenceSource === "self_assessed") {
        ss.confidenceSource = "learning_verified";
      }
      ss.evidenceCount += 1;
      ss.lastVerifiedAt = now;
      ss.updatedAt = now;
    }
  }

  awardAchievementIfMissing(
    db,
    userId,
    "GAP_CLOSER",
    "Skill Gap Closer",
    `Completed ${mission.missionTitle} and verified ${skillName} progress.`,
    "learning",
    "Learn & Upskill",
    mission.id
  );

  recomputeIntelligenceInMemory(
    db,
    userId,
    `Learning Mission Completed (${skillName})`,
    `Completed "${mission.missionTitle}", verified ${skillName} (+8%), and updated opportunity & job matches.`,
    ["Learn & Upskill", "Opportunities", "Internships & Jobs", "Overview"]
  );

  await careerOSRepository.saveForContext(ctx, prevDb, db);
  return {
    message: `Mission completed! ${skillName} proficiency lifted +8% (+${mission.xpEarned} XP).`,
    cascadeSteps: [
      `Mission "${mission.missionTitle}" completed (+${mission.xpEarned} XP)`,
      `${skillName} increased +8% (learning verified)`,
      "Recalculated skill gaps, opportunity matches & job fits",
    ],
    snapshot: buildWorkspaceSnapshot(db, userId, ctx.mode),
  };
}

export async function generateAndAddProject(options?: {
  difficulty?: "beginner" | "intermediate" | "advanced";
  focusSkill?: string;
}): Promise<IntelligenceCascadeResult> {
  const ctx = await requireSessionContext();
  const db = await careerOSRepository.loadForContext(ctx);
  const prevDb = structuredClone(db);
  const now = new Date().toISOString();
  const userId = ctx.userId;
  const snapshot = buildWorkspaceSnapshot(db, userId, ctx.mode);

  const projectAI = await generate_project_ideas(snapshot, options);
  const projectId = crypto.randomUUID();

  const newProject: ProjectRecord = {
    id: projectId,
    userId,
    careerGoalId: snapshot.activeGoal?.id ?? null,
    title: projectAI.data.title,
    tagline: projectAI.data.tagline,
    description: projectAI.data.description,
    difficulty: projectAI.data.difficulty,
    objectives: projectAI.data.objectives,
    techStack: projectAI.data.techStack,
    milestones: projectAI.data.milestones.map((title, idx) => ({
      id: `pm_${idx}_${crypto.randomUUID().slice(0, 6)}`,
      title,
      completed: false,
    })),
    status: "in_progress",
    repoUrl: "",
    demoUrl: "",
    impactSummary: projectAI.data.impactSummary,
    isFeatured: true,
    completedAt: null,
    createdAt: now,
    updatedAt: now,
  };

  db.projects.unshift(newProject);
  const linkedSkills: string[] = [];

  for (const slug of projectAI.data.targetSkillSlugs) {
    const sk = db.skills.find((s) => s.slug === slug);
    if (!sk) continue;
    db.project_skills.push({
      id: crypto.randomUUID(),
      projectId,
      skillId: sk.id,
      userId,
      proficiencyBoost: 12,
      demonstrated: false,
      createdAt: now,
    });
    linkedSkills.push(sk.name);
  }

  recomputeIntelligenceInMemory(
    db,
    userId,
    `Project Blueprint Created: ${newProject.title}`,
    `Generated ${newProject.difficulty} project targeting ${linkedSkills.join(", ") || "target role skills"}.`,
    ["Build & Showcase", "Overview"]
  );

  await careerOSRepository.saveForContext(ctx, prevDb, db);
  return {
    message: `Generated project "${newProject.title}" targeting ${linkedSkills.join(", ") || "your gaps"}.`,
    cascadeSteps: [
      `Created ${newProject.difficulty} project with ${newProject.milestones.length} milestones`,
      `Linked skills: ${linkedSkills.join(", ") || "Target role stack"}`,
    ],
    aiEngineUsed: projectAI.engineMode,
    aiFallbackReason: projectAI.fallbackReason,
    snapshot: buildWorkspaceSnapshot(db, userId, ctx.mode),
  };
}

export async function toggleProjectMilestone(
  projectId: string,
  milestoneId: string
): Promise<IntelligenceCascadeResult> {
  const ctx = await requireSessionContext();
  const db = await careerOSRepository.loadForContext(ctx);
  const prevDb = structuredClone(db);
  const now = new Date().toISOString();
  const userId = ctx.userId;

  const project = db.projects.find((p) => p.id === projectId && p.userId === userId);
  if (!project) throw new Error("Project not found");

  const milestone = project.milestones.find((m) => m.id === milestoneId);
  if (!milestone) throw new Error("Project milestone not found");

  milestone.completed = !milestone.completed;
  project.updatedAt = now;

  const allCompleted = project.milestones.length > 0 && project.milestones.every((m) => m.completed);
  const upgradedSkills: string[] = [];
  const modulesAffected = ["Build & Showcase"];
  let aiMeta: { engineMode?: AIEngineMode; fallbackReason?: string } = {};

  const linked = db.project_skills.filter((ps) => ps.projectId === project.id);

  if (allCompleted) {
    project.status = project.isFeatured ? "showcased" : "completed";
    project.completedAt = now;

    for (const ps of linked) {
      if (!ps.demonstrated) {
        ps.demonstrated = true;
        const ss = db.student_skills.find(
          (x) => x.userId === userId && x.skillId === ps.skillId
        );
        const skillMeta = db.skills.find((s) => s.id === ps.skillId);
        if (ss) {
          ss.proficiency = Math.min(100, ss.proficiency + ps.proficiencyBoost);
          ss.confidenceSource = "project_verified";
          ss.evidenceCount += 1;
          ss.lastVerifiedAt = now;
          ss.updatedAt = now;
        }
        if (skillMeta) {
          upgradedSkills.push(`${skillMeta.name} (+${ps.proficiencyBoost}%)`);
        }
      }
    }
    if (upgradedSkills.length > 0) modulesAffected.push("Learn & Upskill");

    const activeRoadmap = db.career_roadmaps.find(
      (r) => r.userId === userId && r.status === "active"
    );
    if (activeRoadmap) {
      const roadMilestones = db.roadmap_milestones.filter(
        (m) => m.roadmapId === activeRoadmap.id && m.status !== "completed"
      );
      for (const rm of roadMilestones) {
        const buildTask = rm.weeklyTasks.find((t) => !t.completed && t.moduleLink === "/build");
        if (buildTask) {
          buildTask.completed = true;
          rm.updatedAt = now;
          if (rm.weeklyTasks.every((t) => t.completed)) {
            rm.status = "completed";
            rm.completedAt = now;
          }
          break;
        }
      }
      activeRoadmap.aiAdaptationNote = `Updated after ${project.title} shipped: linked skills verified and roadmap progress advanced.`;
      modulesAffected.push("My Roadmap");
    }

    awardAchievementIfMissing(
      db,
      userId,
      `PROJ_${project.id.replace(/-/g, "").slice(0, 12).toUpperCase()}`,
      `Shipped: ${project.title.split("—")[0].trim()}`,
      `Completed all milestones for ${project.title}.`,
      "project",
      "Build & Showcase",
      project.id
    );

    const rebuilt = await rebuildResumeInDb(db, userId, ctx.mode);
    aiMeta = { engineMode: rebuilt.engineMode, fallbackReason: rebuilt.fallbackReason };
    modulesAffected.push("Professional Identity", "Opportunities", "Internships & Jobs", "Overview");
  } else {
    project.status = "in_progress";
    project.completedAt = null;
    // Revert unverified boosts if milestone was unchecked
    for (const ps of linked) {
      if (ps.demonstrated) {
        ps.demonstrated = false;
        const ss = db.student_skills.find(
          (x) => x.userId === userId && x.skillId === ps.skillId
        );
        if (ss) {
          ss.proficiency = Math.max(0, ss.proficiency - ps.proficiencyBoost);
          ss.evidenceCount = Math.max(0, ss.evidenceCount - 1);
          ss.updatedAt = now;
        }
      }
    }
  }

  recomputeIntelligenceInMemory(
    db,
    userId,
    allCompleted
      ? `Project Completed: ${project.title}`
      : `Project Milestone Updated: ${project.title}`,
    allCompleted
      ? `Completed "${milestone.title}". Verified ${upgradedSkills.join(", ") || "project completion"}, updated roadmap & resume, and recalculated matches.`
      : `Updated milestone "${milestone.title}" on ${project.title}.`,
    Array.from(new Set(modulesAffected))
  );

  await careerOSRepository.saveForContext(ctx, prevDb, db);
  const snapshot = buildWorkspaceSnapshot(db, userId, ctx.mode);

  return {
    message: allCompleted
      ? `${project.title} completed! Verified linked skills and updated connected modules.`
      : `Milestone "${milestone.title}" updated.`,
    cascadeSteps: allCompleted
      ? [
          `Completed final milestone "${milestone.title}" -> status: ${project.status}`,
          upgradedSkills.length > 0
            ? `Linked skills verified: ${upgradedSkills.join(", ")}`
            : "Project completion recorded",
          "Updated roadmap progress & ATS resume",
          `Updated overall readiness to ${snapshot.progress.overallReadinessScore}%`,
        ]
      : [`Milestone "${milestone.title}" marked ${milestone.completed ? "done" : "pending"}`],
    aiEngineUsed: aiMeta.engineMode,
    aiFallbackReason: aiMeta.fallbackReason,
    snapshot,
  };
}

export async function updateProjectDetails(
  projectId: string,
  updates: { status?: ProjectRecord["status"]; repoUrl?: string; demoUrl?: string }
): Promise<IntelligenceCascadeResult> {
  const ctx = await requireSessionContext();
  const db = await careerOSRepository.loadForContext(ctx);
  const prevDb = structuredClone(db);
  const now = new Date().toISOString();
  const userId = ctx.userId;

  const project = db.projects.find((p) => p.id === projectId && p.userId === userId);
  if (!project) throw new Error("Project not found");

  if (updates.repoUrl !== undefined) project.repoUrl = updates.repoUrl;
  if (updates.demoUrl !== undefined) project.demoUrl = updates.demoUrl;
  if (updates.status !== undefined) {
    project.status = updates.status;
    if (updates.status === "completed" || updates.status === "showcased") {
      project.milestones.forEach((m) => {
        m.completed = true;
      });
      project.completedAt = now;
      for (const ps of db.project_skills.filter((x) => x.projectId === project.id && !x.demonstrated)) {
        ps.demonstrated = true;
        const ss = db.student_skills.find((x) => x.userId === userId && x.skillId === ps.skillId);
        if (ss) {
          ss.proficiency = Math.min(100, ss.proficiency + ps.proficiencyBoost);
          ss.confidenceSource = "project_verified";
          ss.evidenceCount += 1;
          ss.lastVerifiedAt = now;
        }
      }
      await rebuildResumeInDb(db, userId, ctx.mode);
    }
  }
  project.updatedAt = now;

  recomputeIntelligenceInMemory(
    db,
    userId,
    `Project Updated: ${project.title}`,
    `Saved showcase updates (${project.status}).`,
    ["Build & Showcase", "Professional Identity", "Overview"]
  );

  await careerOSRepository.saveForContext(ctx, prevDb, db);
  return {
    message: `Updated ${project.title} (${project.status}).`,
    cascadeSteps: [`Saved updates to ${project.title}`],
    snapshot: buildWorkspaceSnapshot(db, userId, ctx.mode),
  };
}

export async function deleteProject(projectId: string): Promise<IntelligenceCascadeResult> {
  const ctx = await requireSessionContext();
  const db = await careerOSRepository.loadForContext(ctx);
  const prevDb = structuredClone(db);
  const userId = ctx.userId;

  const project = db.projects.find((p) => p.id === projectId && p.userId === userId);
  if (!project) throw new Error("Project not found");

  // Revert any demonstrated boosts from deleted project
  for (const ps of db.project_skills.filter((x) => x.projectId === projectId && x.demonstrated)) {
    const ss = db.student_skills.find((x) => x.userId === userId && x.skillId === ps.skillId);
    if (ss) {
      ss.proficiency = Math.max(0, ss.proficiency - ps.proficiencyBoost);
      ss.evidenceCount = Math.max(0, ss.evidenceCount - 1);
    }
  }

  db.projects = db.projects.filter((p) => p.id !== projectId);
  db.project_skills = db.project_skills.filter((ps) => ps.projectId !== projectId);

  recomputeIntelligenceInMemory(
    db,
    userId,
    `Project Removed: ${project.title}`,
    `Removed ${project.title} and recalculated portfolio & skill metrics.`,
    ["Build & Showcase", "Overview"]
  );

  await careerOSRepository.saveForContext(ctx, prevDb, db);
  return {
    message: `Removed project "${project.title}".`,
    cascadeSteps: [`Deleted "${project.title}"`, "Recalculated skill & portfolio readiness"],
    snapshot: buildWorkspaceSnapshot(db, userId, ctx.mode),
  };
}

export async function refreshOpportunities(): Promise<IntelligenceCascadeResult> {
  const ctx = await requireSessionContext();
  const db = await careerOSRepository.loadForContext(ctx);
  const prevDb = structuredClone(db);
  const userId = ctx.userId;
  const snapshot = buildWorkspaceSnapshot(db, userId, ctx.mode);

  const aiMatches = await match_opportunities(snapshot, db.opportunities);
  const now = new Date().toISOString();

  for (const m of aiMatches.data.matches) {
    const existing = db.opportunity_matches.find(
      (x) => x.userId === userId && x.opportunityId === m.opportunityId
    );
    if (existing) {
      existing.matchScore = Math.round(m.matchScore);
      existing.eligibilityStatus = m.eligibilityStatus;
      existing.matchReason = m.matchReason;
      existing.updatedAt = now;
    } else {
      db.opportunity_matches.push({
        id: crypto.randomUUID(),
        userId,
        opportunityId: m.opportunityId,
        matchScore: Math.round(m.matchScore),
        eligibilityStatus: m.eligibilityStatus,
        matchReason: m.matchReason,
        bookmarkStatus: "recommended",
        updatedAt: now,
      });
    }
  }

  recomputeIntelligenceInMemory(
    db,
    userId,
    "Opportunities Re-ranked",
    `Evaluated fit across ${db.opportunities.length} public programs using your live profile.`,
    ["Opportunities", "Overview"]
  );

  await careerOSRepository.saveForContext(ctx, prevDb, db);
  return {
    message: "Re-evaluated opportunity alignments against your live profile.",
    cascadeSteps: [`Ranked ${db.opportunities.length} verified public programs`],
    aiEngineUsed: aiMatches.engineMode,
    aiFallbackReason: aiMatches.fallbackReason,
    snapshot: buildWorkspaceSnapshot(db, userId, ctx.mode),
  };
}

export async function bookmarkOpportunity(
  opportunityId: string,
  bookmarkStatus: OpportunityMatchRecord["bookmarkStatus"]
): Promise<IntelligenceCascadeResult> {
  const ctx = await requireSessionContext();
  const db = await careerOSRepository.loadForContext(ctx);
  const prevDb = structuredClone(db);
  const now = new Date().toISOString();
  const userId = ctx.userId;

  const opp = db.opportunities.find((o) => o.id === opportunityId);
  if (!opp) throw new Error("Opportunity not found");

  let match = db.opportunity_matches.find(
    (m) => m.userId === userId && m.opportunityId === opportunityId
  );
  if (!match) {
    const snap = buildWorkspaceSnapshot(db, userId, ctx.mode);
    const hydratedOpp = snap.opportunities.find((o) => o.id === opportunityId);
    match = hydratedOpp!.match;
    db.opportunity_matches.push(match);
  }
  match.bookmarkStatus = bookmarkStatus;
  match.updatedAt = now;

  if (bookmarkStatus === "applied") {
    awardAchievementIfMissing(
      db,
      userId,
      "OPPORTUNITY_APPLIED",
      "Opportunity Contender",
      `Tracked application for ${opp.title}.`,
      "opportunity",
      "Opportunities",
      opp.id
    );
  }

  recomputeIntelligenceInMemory(
    db,
    userId,
    `Opportunity ${bookmarkStatus === "applied" ? "Applied" : "Saved"}: ${opp.title}`,
    `Updated ${opp.title} status to "${bookmarkStatus}".`,
    ["Opportunities", "Overview"]
  );

  await careerOSRepository.saveForContext(ctx, prevDb, db);
  return {
    message: `Opportunity "${opp.title}" marked as ${bookmarkStatus}.`,
    cascadeSteps: [`Saved status "${bookmarkStatus}" for ${opp.title}`],
    snapshot: buildWorkspaceSnapshot(db, userId, ctx.mode),
  };
}

export async function regenerateResume(
  targetRole?: string
): Promise<IntelligenceCascadeResult> {
  const ctx = await requireSessionContext();
  const db = await careerOSRepository.loadForContext(ctx);
  const prevDb = structuredClone(db);
  const userId = ctx.userId;

  const rebuilt = await rebuildResumeInDb(db, userId, ctx.mode, targetRole);

  awardAchievementIfMissing(
    db,
    userId,
    "RESUME_GENERATED",
    "Resume Calibrated",
    `Generated ATS resume (${rebuilt.resume.atsScore}/100) for ${rebuilt.resume.targetRole}.`,
    "identity",
    "Professional Identity",
    rebuilt.resume.id
  );

  recomputeIntelligenceInMemory(
    db,
    userId,
    "Resume & Identity Updated",
    `Generated resume (${rebuilt.resume.atsScore}/100 ATS score) from live profile and projects.`,
    ["Professional Identity", "Internships & Jobs", "Overview"]
  );

  await careerOSRepository.saveForContext(ctx, prevDb, db);
  return {
    message: `Resume calibrated for ${rebuilt.resume.targetRole} (ATS score: ${rebuilt.resume.atsScore}/100).`,
    cascadeSteps: [
      `Built resume from live skills & ${rebuilt.resume.resumeSections.projects.length} project(s)`,
      `ATS alignment score: ${rebuilt.resume.atsScore}/100`,
    ],
    aiEngineUsed: rebuilt.engineMode,
    aiFallbackReason: rebuilt.fallbackReason,
    snapshot: buildWorkspaceSnapshot(db, userId, ctx.mode),
  };
}

export async function addAndTrackCustomJob(input: {
  title: string;
  company: string;
  listingType: "internship" | "full_time" | "fellowship";
  location: string;
  workMode: string;
  externalUrl?: string;
  description: string;
  requiredSkills: string[];
  status: JobApplicationRecord["status"];
}): Promise<IntelligenceCascadeResult> {
  const ctx = await requireSessionContext();
  const db = await careerOSRepository.loadForContext(ctx);
  const prevDb = structuredClone(db);
  const now = new Date().toISOString();
  const userId = ctx.userId;

  const listingId = crypto.randomUUID();
  const newListing: JobListingRecord = {
    id: listingId,
    title: input.title,
    company: input.company,
    listingType: input.listingType,
    location: input.location,
    workMode: input.workMode,
    compensationLabel: "External Posting",
    requiredSkills: input.requiredSkills,
    preferredSkills: [],
    eligibilityCriteria: "Verify eligibility on external posting.",
    description: input.description,
    sourceType: "demo_listing",
    postedLabel: "User-Tracked External Posting",
    externalUrl: input.externalUrl,
    createdAt: now,
  };
  db.job_listings.unshift(newListing);

  const skills = hydrateSkills(db, userId);
  const completedCount = db.projects.filter(
    (p) => p.userId === userId && (p.status === "completed" || p.status === "showcased")
  ).length;
  const computed = computeJobMatch(skills, completedCount, newListing);
  const latestResume = db.resumes.find((r) => r.userId === userId);

  db.job_applications.unshift({
    id: crypto.randomUUID(),
    userId,
    jobListingId: listingId,
    matchScore: computed.matchScore,
    eligibilityFit: computed.eligibilityFit,
    missingSkills: computed.missingSkills,
    status: input.status,
    notes: input.externalUrl ? `External URL: ${input.externalUrl}` : "",
    tailoredResumeId: latestResume?.id ?? null,
    appliedAt: input.status === "applied" ? now : null,
    updatedAt: now,
  });

  recomputeIntelligenceInMemory(
    db,
    userId,
    `Tracked Role: ${input.title} @ ${input.company}`,
    `Added external posting to pipeline (${computed.matchScore}% match, status: ${input.status}).`,
    ["Internships & Jobs", "Overview"]
  );

  await careerOSRepository.saveForContext(ctx, prevDb, db);
  return {
    message: `Added "${input.title} at ${input.company}" to your application pipeline (${computed.matchScore}% match).`,
    cascadeSteps: [
      `Saved ${input.company} posting & calculated ${computed.matchScore}% skill alignment`,
      `Missing skills highlighted: ${computed.missingSkills.join(", ") || "None"}`,
    ],
    snapshot: buildWorkspaceSnapshot(db, userId, ctx.mode),
  };
}

export async function trackJobApplication(
  jobListingId: string,
  status: JobApplicationRecord["status"],
  notes?: string
): Promise<IntelligenceCascadeResult> {
  const ctx = await requireSessionContext();
  const db = await careerOSRepository.loadForContext(ctx);
  const prevDb = structuredClone(db);
  const now = new Date().toISOString();
  const userId = ctx.userId;

  const listing = db.job_listings.find((j) => j.id === jobListingId);
  if (!listing) throw new Error("Job listing not found");

  const skills = hydrateSkills(db, userId);
  const completedCount = db.projects.filter(
    (p) => p.userId === userId && (p.status === "completed" || p.status === "showcased")
  ).length;
  const computed = computeJobMatch(skills, completedCount, listing);
  const latestResume = db.resumes.find((r) => r.userId === userId);

  let app = db.job_applications.find(
    (a) => a.userId === userId && a.jobListingId === jobListingId
  );

  if (!app) {
    app = {
      id: crypto.randomUUID(),
      userId,
      jobListingId,
      matchScore: computed.matchScore,
      eligibilityFit: computed.eligibilityFit,
      missingSkills: computed.missingSkills,
      status,
      notes: notes ?? "",
      tailoredResumeId: latestResume?.id ?? null,
      appliedAt: status === "applied" ? now : null,
      updatedAt: now,
    };
    db.job_applications.push(app);
  } else {
    app.status = status;
    if (notes !== undefined) app.notes = notes;
    if (status === "applied" && !app.appliedAt) app.appliedAt = now;
    app.matchScore = computed.matchScore;
    app.missingSkills = computed.missingSkills;
    app.updatedAt = now;
  }

  recomputeIntelligenceInMemory(
    db,
    userId,
    `Application Updated: ${listing.title}`,
    `Moved ${listing.title} (${listing.company}) to "${status}" (${computed.matchScore}% match).`,
    ["Internships & Jobs", "Overview"]
  );

  await careerOSRepository.saveForContext(ctx, prevDb, db);
  return {
    message: `${listing.title} moved to "${status}" (${computed.matchScore}% match).`,
    cascadeSteps: [`Application status set to "${status}"`],
    snapshot: buildWorkspaceSnapshot(db, userId, ctx.mode),
  };
}

export async function deleteJobApplication(
  jobListingId: string
): Promise<IntelligenceCascadeResult> {
  const ctx = await requireSessionContext();
  const db = await careerOSRepository.loadForContext(ctx);
  const prevDb = structuredClone(db);
  const userId = ctx.userId;

  db.job_applications = db.job_applications.filter(
    (a) => !(a.userId === userId && a.jobListingId === jobListingId)
  );

  recomputeIntelligenceInMemory(
    db,
    userId,
    "Removed Tracked Application",
    "Removed job application from pipeline.",
    ["Internships & Jobs", "Overview"]
  );

  await careerOSRepository.saveForContext(ctx, prevDb, db);
  return {
    message: "Removed job application from tracker.",
    cascadeSteps: ["Removed tracked application"],
    snapshot: buildWorkspaceSnapshot(db, userId, ctx.mode),
  };
}

export async function analyzeCustomJobFit(input: {
  jobListingId?: string;
  customText?: string;
}) {
  const ctx = await requireSessionContext();
  const db = await careerOSRepository.loadForContext(ctx);
  const snapshot = buildWorkspaceSnapshot(db, ctx.userId, ctx.mode);
  const listing = input.jobListingId
    ? db.job_listings.find((j) => j.id === input.jobListingId)
    : undefined;

  return analyze_job_description(snapshot, { listing, customText: input.customText });
}

export async function createInterviewPrepSession(input: {
  jobListingId?: string;
  targetRole?: string;
}): Promise<IntelligenceCascadeResult> {
  const ctx = await requireSessionContext();
  const db = await careerOSRepository.loadForContext(ctx);
  const prevDb = structuredClone(db);
  const now = new Date().toISOString();
  const userId = ctx.userId;
  const snapshot = buildWorkspaceSnapshot(db, userId, ctx.mode);

  const listing = input.jobListingId
    ? db.job_listings.find((j) => j.id === input.jobListingId)
    : undefined;
  const targetRole =
    input.targetRole ||
    (listing ? `${listing.title} (${listing.company})` : snapshot.activeGoal?.targetRole ?? "AI Engineer");

  const aiQuestions = await generate_interview_questions(snapshot, targetRole);
  db.interview_sessions.unshift({
    id: crypto.randomUUID(),
    userId,
    jobListingId: listing?.id ?? null,
    targetRole: aiQuestions.data.targetRole,
    questions: aiQuestions.data.questions.map((q, idx) => ({
      id: `q_${idx}_${crypto.randomUUID().slice(0, 6)}`,
      ...q,
    })),
    practiceNotes: "",
    readinessRating: snapshot.progress.overallReadinessScore,
    createdAt: now,
    updatedAt: now,
  });

  recomputeIntelligenceInMemory(
    db,
    userId,
    `Interview Prep Created: ${targetRole}`,
    `Generated ${aiQuestions.data.questions.length} interview questions grounded in your profile.`,
    ["Internships & Jobs", "Overview"]
  );

  await careerOSRepository.saveForContext(ctx, prevDb, db);
  return {
    message: `Generated ${aiQuestions.data.questions.length} interview prep questions for ${targetRole}.`,
    cascadeSteps: ["Created tailored technical, system design, project & behavioral prep session"],
    aiEngineUsed: aiQuestions.engineMode,
    aiFallbackReason: aiQuestions.fallbackReason,
    snapshot: buildWorkspaceSnapshot(db, userId, ctx.mode),
  };
}

export async function sendAgentMessage(userMessage: string): Promise<{
  snapshot: CareerOSWorkspaceSnapshot;
  proposedActions: AIProposedAction[];
  engineMode: AIEngineMode;
  fallbackReason?: string;
}> {
  const ctx = await requireSessionContext();
  const db = await careerOSRepository.loadForContext(ctx);
  const prevDb = structuredClone(db);
  const now = new Date().toISOString();
  const userId = ctx.userId;
  const snapshot = buildWorkspaceSnapshot(db, userId, ctx.mode);

  let convo = db.ai_conversations.find((c) => c.userId === userId);
  if (!convo) {
    convo = {
      id: crypto.randomUUID(),
      userId,
      title: "AI Career Agent Thread",
      messages: [],
      createdAt: now,
      updatedAt: now,
    };
    db.ai_conversations.push(convo);
  }

  convo.messages.push({
    id: crypto.randomUUID(),
    role: "user",
    content: userMessage,
    timestamp: now,
  });

  const agentResult = await career_agent(snapshot, userMessage);
  const proposedActions: AIProposedAction[] = agentResult.data.proposedActions.map((act) => {
    const actionId = crypto.randomUUID();
    db.ai_actions.push({
      id: actionId,
      userId,
      conversationId: convo!.id,
      actionType: act.actionType,
      actionLabel: act.label,
      payload: act.payload,
      status: "proposed",
      executionSummary: "",
      cascadeEffects: [],
      executedAt: null,
      createdAt: now,
    });
    return {
      id: actionId,
      actionType: act.actionType,
      label: act.label,
      description: act.description,
      payload: act.payload,
    };
  });

  convo.messages.push({
    id: crypto.randomUUID(),
    role: "assistant",
    content: agentResult.data.reply,
    timestamp: new Date().toISOString(),
    engineMode: agentResult.engineMode,
    fallbackReason: agentResult.fallbackReason,
    suggestedActions: proposedActions,
    executedActionIds: [],
  });
  convo.updatedAt = new Date().toISOString();

  await careerOSRepository.saveForContext(ctx, prevDb, db);
  return {
    snapshot: buildWorkspaceSnapshot(db, userId, ctx.mode),
    proposedActions,
    engineMode: agentResult.engineMode,
    fallbackReason: agentResult.fallbackReason,
  };
}

export async function executeAgentAction(
  actionId: string,
  directAction?: { actionType: string; payload: Record<string, unknown>; label?: string }
): Promise<IntelligenceCascadeResult> {
  const ctx = await requireSessionContext();
  const db = await careerOSRepository.loadForContext(ctx);
  const userId = ctx.userId;
  const actionRecord = db.ai_actions.find((a) => a.id === actionId && a.userId === userId);

  const actionType = actionRecord?.actionType ?? directAction?.actionType;
  const payload = actionRecord?.payload ?? directAction?.payload ?? {};
  if (!actionType) throw new Error("Action not found");

  let result: IntelligenceCascadeResult;

  switch (actionType) {
    case "complete_project_milestone": {
      const projectId =
        typeof payload.projectId === "string"
          ? payload.projectId
          : db.projects.find((p) => p.userId === userId && p.status === "in_progress")?.id ??
            db.projects[0]?.id;
      const project = db.projects.find((p) => p.id === projectId);
      const milestoneId =
        typeof payload.milestoneId === "string"
          ? payload.milestoneId
          : project?.milestones.find((m) => !m.completed)?.id;
      if (!projectId || !milestoneId) {
        throw new Error("No incomplete project milestone found to complete");
      }
      result = await toggleProjectMilestone(projectId, milestoneId);
      break;
    }
    case "complete_learning_mission": {
      const missionId =
        typeof payload.missionId === "string"
          ? payload.missionId
          : db.learning_progress.find((lp) => lp.userId === userId && lp.status !== "completed")?.id;
      if (!missionId) throw new Error("No pending learning mission found");
      result = await completeLearningMission(missionId);
      break;
    }
    case "generate_project": {
      const difficulty =
        payload.difficulty === "beginner" ||
        payload.difficulty === "intermediate" ||
        payload.difficulty === "advanced"
          ? payload.difficulty
          : "intermediate";
      const focusSkill = typeof payload.focusSkill === "string" ? payload.focusSkill : undefined;
      result = await generateAndAddProject({ difficulty, focusSkill });
      break;
    }
    case "create_learning_mission": {
      result = await generateLearningMissionsForGaps();
      break;
    }
    case "select_career_path": {
      const slug = typeof payload.careerPathSlug === "string" ? payload.careerPathSlug : "ai-engineer";
      result = await selectCareerPath(slug, 90);
      break;
    }
    case "regenerate_roadmap": {
      const horizon =
        payload.horizonDays === 30 || payload.horizonDays === 60 || payload.horizonDays === 90
          ? payload.horizonDays
          : 90;
      result = await regenerateRoadmap(horizon);
      break;
    }
    case "generate_resume": {
      const targetRole = typeof payload.targetRole === "string" ? payload.targetRole : undefined;
      result = await regenerateResume(targetRole);
      break;
    }
    case "apply_opportunity": {
      const opportunityId =
        typeof payload.opportunityId === "string"
          ? payload.opportunityId
          : db.opportunities[0].id;
      const bookmarkStatus =
        payload.bookmarkStatus === "applied" || payload.bookmarkStatus === "saved"
          ? payload.bookmarkStatus
          : "saved";
      result = await bookmarkOpportunity(opportunityId, bookmarkStatus);
      break;
    }
    case "track_job_application": {
      const jobListingId =
        typeof payload.jobListingId === "string" ? payload.jobListingId : db.job_listings[0]?.id;
      if (!jobListingId) throw new Error("No tracked job listing found");
      const status =
        payload.status === "applied" ||
        payload.status === "tailoring" ||
        payload.status === "saved"
          ? payload.status
          : "tailoring";
      result = await trackJobApplication(jobListingId, status);
      break;
    }
    default:
      throw new Error(`Unsupported AI action type: ${actionType}`);
  }

  const latestDb = await careerOSRepository.loadForContext(ctx);
  const prevLatestDb = structuredClone(latestDb);
  const now = new Date().toISOString();
  const savedAction = latestDb.ai_actions.find((a) => a.id === actionId);
  if (savedAction) {
    savedAction.status = "executed";
    savedAction.executionSummary = result.message;
    savedAction.cascadeEffects = result.cascadeSteps;
    savedAction.executedAt = now;
  } else {
    latestDb.ai_actions.push({
      id: actionId,
      userId,
      conversationId: latestDb.ai_conversations[0]?.id ?? null,
      actionType,
      actionLabel: directAction?.label ?? actionType,
      payload,
      status: "executed",
      executionSummary: result.message,
      cascadeEffects: result.cascadeSteps,
      executedAt: now,
      createdAt: now,
    });
  }

  const convo = latestDb.ai_conversations.find((c) => c.userId === userId);
  if (convo) {
    for (const msg of convo.messages) {
      if (msg.suggestedActions?.some((sa) => sa.id === actionId)) {
        msg.executedActionIds = Array.from(new Set([...(msg.executedActionIds ?? []), actionId]));
      }
    }
    convo.messages.push({
      id: crypto.randomUUID(),
      role: "assistant",
      content: `Executed action: **${result.message}**\n\nUpdates applied:\n${result.cascadeSteps
        .map((s) => `- ${s}`)
        .join("\n")}`,
      timestamp: now,
      engineMode: result.aiEngineUsed ?? "gemini",
    });
    convo.updatedAt = now;
  }

  await careerOSRepository.saveForContext(ctx, prevLatestDb, latestDb);
  return {
    ...result,
    snapshot: buildWorkspaceSnapshot(latestDb, userId, ctx.mode),
  };
}

export async function updateStudentSettings(updates: {
  displayName?: string;
  degreeProgram?: string;
  institution?: string;
  graduationYear?: number;
  location?: string;
  workMode?: "remote" | "hybrid" | "onsite";
  availability?: string;
}): Promise<IntelligenceCascadeResult> {
  const ctx = await requireSessionContext();
  const db = await careerOSRepository.loadForContext(ctx);
  const prevDb = structuredClone(db);
  const now = new Date().toISOString();
  const userId = ctx.userId;
  const profile = db.student_profiles.find((p) => p.userId === userId)!;

  if (updates.displayName) {
    profile.displayName = updates.displayName;
    const u = db.users.find((x) => x.id === userId);
    if (u) u.fullName = updates.displayName;
  }
  if (updates.degreeProgram !== undefined) profile.degreeProgram = updates.degreeProgram;
  if (updates.institution !== undefined) profile.institution = updates.institution;
  if (updates.graduationYear !== undefined) profile.graduationYear = updates.graduationYear;
  if (updates.location !== undefined) profile.location = updates.location;
  if (updates.workMode) profile.employmentPreferences.workMode = updates.workMode;
  if (updates.availability !== undefined) profile.employmentPreferences.availability = updates.availability;
  profile.updatedAt = now;

  recomputeIntelligenceInMemory(
    db,
    userId,
    "Student Profile Updated",
    `Updated profile preferences for ${profile.displayName}.`,
    ["Settings", "Professional Identity", "Overview"]
  );

  await careerOSRepository.saveForContext(ctx, prevDb, db);
  return {
    message: "Profile and preferences saved.",
    cascadeSteps: ["Updated student profile"],
    snapshot: buildWorkspaceSnapshot(db, userId, ctx.mode),
  };
}
