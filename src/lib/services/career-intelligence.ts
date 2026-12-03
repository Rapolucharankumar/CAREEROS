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
import { careerOSRepository } from "@/lib/db/repository";
import { DEFAULT_USER_ID } from "@/lib/db/seed";
import {
  buildWorkspaceSnapshot,
  computeJobMatch,
  hydrateSkills,
  recomputeIntelligenceInMemory,
} from "./intelligence-metrics";
import type {
  AIProposedAction,
  CareerOSDatabase,
  CareerOSWorkspaceSnapshot,
  IntelligenceCascadeResult,
  JobApplicationRecord,
  OpportunityMatchRecord,
  ProjectRecord,
  ResumeRecord,
} from "@/lib/types/careeros";

function uid(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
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
    id: uid("ach"),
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
  targetRoleOverride?: string
): Promise<ResumeRecord> {
  const now = new Date().toISOString();
  const snapshot = buildWorkspaceSnapshot(db, userId);
  const targetRole = targetRoleOverride || snapshot.activeGoal?.targetRole || "AI Engineer";
  const aiResult = await analyze_resume(snapshot, targetRole);

  const completedOrActiveProjects = snapshot.projects.slice(0, 4).map((p) => ({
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

  const groupedSkills = snapshot.skills.reduce<Record<string, string[]>>((acc, s) => {
    const key = s.category;
    if (!acc[key]) acc[key] = [];
    acc[key].push(`${s.name} (${s.proficiency}%)`);
    return acc;
  }, {});

  const newResume: ResumeRecord = {
    id: snapshot.resume?.id ?? uid("res"),
    userId,
    versionLabel: `${targetRole} — CareerOS Live Resume`,
    targetRole,
    headline: aiResult.data.headline,
    professionalSummary: aiResult.data.professionalSummary,
    resumeSections: {
      education: {
        degree: snapshot.profile.degreeProgram,
        institution: snapshot.profile.institution,
        graduationYear: snapshot.profile.graduationYear,
        highlights: [
          `${snapshot.profile.currentSemester} · ${snapshot.profile.educationLevel}`,
          ...snapshot.profile.certifications.map((c) => `${c.title} (${c.issuer}, ${c.year})`),
        ],
      },
      technicalSkills: Object.entries(groupedSkills).map(([group, items]) => ({
        group,
        items,
      })),
      projects: completedOrActiveProjects,
      achievements: snapshot.achievements.map((a) => `${a.title}: ${a.description}`),
    },
    atsScore: Math.round(aiResult.data.atsScore),
    analysisFeedback: {
      strengths: aiResult.data.strengths,
      improvements: aiResult.data.improvements,
      keywordCoveragePct: Math.min(98, Math.round(aiResult.data.atsScore * 0.96)),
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
  return newResume;
}

export async function getWorkspaceSnapshot(
  userId: string = DEFAULT_USER_ID
): Promise<CareerOSWorkspaceSnapshot> {
  const db = await careerOSRepository.loadDatabase(userId);
  return buildWorkspaceSnapshot(db, userId);
}

export async function resetDemoState(
  mode: "active_demo" | "fresh_onboarding"
): Promise<IntelligenceCascadeResult> {
  const db = await careerOSRepository.resetDatabase(mode);
  const snapshot = buildWorkspaceSnapshot(db, DEFAULT_USER_ID);
  return {
    message:
      mode === "active_demo"
        ? "Workspace reset to Alex's active AI Engineer demonstration state."
        : "Workspace reset to fresh pre-onboarding slate.",
    cascadeSteps: [
      `Loaded ${mode === "active_demo" ? "Alex active demonstration" : "pre-onboarding"} seed state`,
      "Rehydrated all 8 CareerOS modules",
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
  const now = new Date().toISOString();
  const db = await careerOSRepository.loadDatabase(DEFAULT_USER_ID);
  const userId = db.users[0].id;

  const profile = db.student_profiles.find((p) => p.userId === userId)!;
  db.users[0].fullName = input.displayName;
  db.users[0].updatedAt = now;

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

  // Upsert baseline student skills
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
        id: uid("ss"),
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

  // Archive old goals & activate recommended career goal
  db.career_goals
    .filter((g) => g.userId === userId)
    .forEach((g) => {
      g.status = "paused";
    });

  const newGoalId = uid("goal");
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
    "VECTOR_LOCK",
    "Career Vector Calibrated",
    `Completed CareerOS onboarding and matched ${matchedPath.title} (${Math.round(assessment.data.fitScore)}% fit).`,
    "onboarding",
    "Discover",
    newGoalId
  );

  // Align skills and generate initial roadmap + learning missions + starter project + resume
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

  const roadmapAI = await generate_career_roadmap({
    targetRole: matchedPath.title,
    horizonDays: 90,
    topGaps,
    degreeProgram: input.degreeProgram,
  });

  db.career_roadmaps
    .filter((r) => r.userId === userId)
    .forEach((r) => {
      r.status = "archived";
    });

  const roadmapId = uid("rm");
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
      id: uid("ms"),
      roadmapId,
      userId,
      phaseDay: ms.phaseDay,
      weekNumber: ms.weekNumber,
      title: ms.title,
      description: ms.description,
      skillTargets: ms.skillTargets,
      weeklyTasks: ms.tasks.map((t, tIdx) => ({
        id: `t_${idx}_${tIdx}_${Date.now()}`,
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

  // Seed learning missions if none
  const snapBeforeMissions = buildWorkspaceSnapshot(db, userId);
  const missionsAI = await generate_learning_missions(snapBeforeMissions);
  for (const m of missionsAI.data.missions) {
    const sk = db.skills.find((s) => s.slug === m.skillSlug);
    db.learning_progress.push({
      id: uid("lp"),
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

  // Generate starter project if user has no projects yet
  if (db.projects.filter((p) => p.userId === userId).length === 0) {
    const projAI = await generate_project_ideas(buildWorkspaceSnapshot(db, userId), {
      difficulty: "intermediate",
    });
    const projId = uid("proj");
    db.projects.push({
      id: projId,
      userId,
      careerGoalId: newGoalId,
      title: projAI.data.title,
      tagline: projAI.data.tagline,
      description: projAI.data.description,
      difficulty: projAI.data.difficulty,
      objectives: projAI.data.objectives,
      techStack: projAI.data.techStack,
      milestones: projAI.data.milestones.map((title, idx) => ({
        id: `pm_${idx}_${Date.now()}`,
        title,
        completed: false,
      })),
      status: "in_progress",
      repoUrl: "",
      demoUrl: "",
      impactSummary: projAI.data.impactSummary,
      isFeatured: true,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    });
    for (const slug of projAI.data.targetSkillSlugs) {
      const sk = db.skills.find((s) => s.slug === slug);
      if (!sk) continue;
      db.project_skills.push({
        id: uid("ps"),
        projectId: projId,
        skillId: sk.id,
        userId,
        proficiencyBoost: 12,
        demonstrated: false,
        createdAt: now,
      });
    }
  }

  await rebuildResumeInDb(db, userId, matchedPath.title);

  recomputeIntelligenceInMemory(
    db,
    userId,
    "Full Ecosystem Initialized",
    `Onboarding calibrated ${matchedPath.title}, generated 90-day roadmap, learning missions, project blueprint, and resume.`,
    ["Discover", "My Roadmap", "Learn & Upskill", "Build & Showcase", "Professional Identity", "Opportunities", "Internships & Jobs"]
  );

  await careerOSRepository.saveDatabase(db);
  return {
    message: `Welcome ${input.displayName}! CareerOS matched you to ${matchedPath.title} (${Math.round(assessment.data.fitScore)}% fit) and initialized all 8 modules.`,
    cascadeSteps: [
      `Profile updated for ${input.displayName} (${input.degreeProgram})`,
      `Recommended path locked: ${matchedPath.title} (${Math.round(assessment.data.fitScore)}% fit)`,
      `Generated ${roadmapAI.data.milestones.length} roadmap milestones across 90 days`,
      `Identified ${topGaps.length} priority skill gaps & generated learning missions`,
      "Synthesized initial ATS resume & matched opportunities/internships",
    ],
    snapshot: buildWorkspaceSnapshot(db, userId),
  };
}

export async function selectCareerPath(
  careerPathIdOrSlug: string,
  timelineDays: 30 | 60 | 90 = 90
): Promise<IntelligenceCascadeResult> {
  const now = new Date().toISOString();
  const db = await careerOSRepository.loadDatabase(DEFAULT_USER_ID);
  const userId = db.users[0].id;
  const profile = db.student_profiles.find((p) => p.userId === userId)!;

  const path = db.career_paths.find(
    (p) => p.id === careerPathIdOrSlug || p.slug === careerPathIdOrSlug
  );
  if (!path) {
    throw new Error("Career path not found");
  }

  db.career_goals
    .filter((g) => g.userId === userId)
    .forEach((g) => {
      g.status = "paused";
    });

  const skills = hydrateSkills(db, userId);
  const skillBySlug = new Map(skills.map((s) => [s.slug, s.proficiency]));
  const avgFit = Math.min(
    95,
    Math.max(
      62,
      Math.round(
        path.requiredSkills.reduce(
          (acc, req) => acc + Math.min(100, ((skillBySlug.get(req.skillSlug) ?? 40) / req.targetProficiency) * 100),
          0
        ) / Math.max(1, path.requiredSkills.length)
      )
    )
  );

  const goalId = uid("goal");
  db.career_goals.push({
    id: goalId,
    userId,
    careerPathId: path.id,
    targetRole: path.title,
    targetTimelineDays: timelineDays,
    fitScore: avgFit,
    suitabilitySummary: `${path.title} selected as active target (${avgFit}% baseline alignment). Roadmap and skill gaps dynamically recalibrated.`,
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
    `Recalibrated skill targets for ${path.title}.`,
    ["Discover"]
  );

  // Generate fresh roadmap for newly selected path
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
    degreeProgram: profile.degreeProgram,
  });

  db.career_roadmaps
    .filter((r) => r.userId === userId)
    .forEach((r) => {
      r.status = "archived";
    });

  const roadmapId = uid("rm");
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
      id: uid("ms"),
      roadmapId,
      userId,
      phaseDay: ms.phaseDay,
      weekNumber: ms.weekNumber,
      title: ms.title,
      description: ms.description,
      skillTargets: ms.skillTargets,
      weeklyTasks: ms.tasks.map((t, tIdx) => ({
        id: `t_${idx}_${tIdx}_${Date.now()}`,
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

  await rebuildResumeInDb(db, userId, path.title);

  recomputeIntelligenceInMemory(
    db,
    userId,
    `Career Vector Switched to ${path.title}`,
    `Updated ${timelineDays}-day roadmap, skill gap benchmarks, resume positioning, and opportunity/job matches.`,
    ["Discover", "My Roadmap", "Learn & Upskill", "Professional Identity", "Opportunities", "Internships & Jobs"]
  );

  await careerOSRepository.saveDatabase(db);
  return {
    message: `Target career path locked to ${path.title} with a fresh ${timelineDays}-day roadmap.`,
    cascadeSteps: [
      `Active goal set to ${path.title} (${avgFit}% baseline alignment)`,
      "Recalculated target proficiencies & skill gaps",
      `Generated ${roadmapAI.data.milestones.length} phased roadmap milestones`,
      "Recalibrated ATS resume, opportunities, and job matches",
    ],
    snapshot: buildWorkspaceSnapshot(db, userId),
  };
}

export async function regenerateRoadmap(
  horizonDays: 30 | 60 | 90 = 90
): Promise<IntelligenceCascadeResult> {
  const now = new Date().toISOString();
  const db = await careerOSRepository.loadDatabase(DEFAULT_USER_ID);
  const userId = db.users[0].id;
  const profile = db.student_profiles.find((p) => p.userId === userId)!;
  const activeGoal =
    db.career_goals.find((g) => g.id === profile.activeCareerGoalId) ??
    db.career_goals.find((g) => g.userId === userId && g.status === "active");

  if (!activeGoal) {
    throw new Error("Select a career goal before generating a roadmap");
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
    degreeProgram: profile.degreeProgram,
  });

  db.career_roadmaps
    .filter((r) => r.userId === userId)
    .forEach((r) => {
      r.status = "archived";
    });

  const roadmapId = uid("rm");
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
      id: uid("ms"),
      roadmapId,
      userId,
      phaseDay: ms.phaseDay,
      weekNumber: ms.weekNumber,
      title: ms.title,
      description: ms.description,
      skillTargets: ms.skillTargets,
      weeklyTasks: ms.tasks.map((t, tIdx) => ({
        id: `t_${idx}_${tIdx}_${Date.now()}`,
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
    `Regenerated ${roadmapAI.data.milestones.length} milestones prioritizing ${topGaps[0]?.name ?? activeGoal.targetRole}.`,
    ["My Roadmap", "Overview"]
  );

  await careerOSRepository.saveDatabase(db);
  return {
    message: `Generated adaptive ${horizonDays}-day roadmap for ${activeGoal.targetRole}.`,
    cascadeSteps: [
      `Built ${roadmapAI.data.milestones.length} milestones prioritized around top skill gaps`,
      "Updated active dashboard timeline & next-best-action",
    ],
    snapshot: buildWorkspaceSnapshot(db, userId),
  };
}

export async function toggleRoadmapTask(
  milestoneId: string,
  taskId: string
): Promise<IntelligenceCascadeResult> {
  const now = new Date().toISOString();
  const db = await careerOSRepository.loadDatabase(DEFAULT_USER_ID);
  const userId = db.users[0].id;
  const milestone = db.roadmap_milestones.find(
    (m) => m.id === milestoneId && m.userId === userId
  );
  if (!milestone) throw new Error("Milestone not found");

  const task = milestone.weeklyTasks.find((t) => t.id === taskId);
  if (!task) throw new Error("Task not found");

  task.completed = !task.completed;
  milestone.updatedAt = now;

  const allDone = milestone.weeklyTasks.every((t) => t.completed);
  const boostedNames: string[] = [];
  if (allDone && milestone.status !== "completed") {
    milestone.status = "completed";
    milestone.completedAt = now;
    for (const targetName of milestone.skillTargets) {
      const skillMeta = db.skills.find((s) => s.name.toLowerCase() === targetName.toLowerCase());
      const ss = skillMeta
        ? db.student_skills.find((x) => x.userId === userId && x.skillId === skillMeta.id)
        : null;
      if (ss && skillMeta) {
        ss.proficiency = Math.min(100, ss.proficiency + 4);
        ss.evidenceCount += 1;
        ss.lastVerifiedAt = now;
        ss.updatedAt = now;
        boostedNames.push(skillMeta.name);
      }
    }
  } else if (!allDone && milestone.status === "completed") {
    milestone.status = "active";
    milestone.completedAt = null;
  }

  recomputeIntelligenceInMemory(
    db,
    userId,
    allDone ? `Roadmap Milestone Completed: ${milestone.title}` : "Roadmap Task Updated",
    allDone
      ? `Completed "${milestone.title}"${boostedNames.length > 0 ? ` and boosted ${boostedNames.join(", ")}` : ""}.`
      : `Updated task "${task.title}" on roadmap.`,
    ["My Roadmap", "Learn & Upskill", "Overview"]
  );

  await careerOSRepository.saveDatabase(db);
  return {
    message: allDone
      ? `Milestone "${milestone.title}" completed!`
      : `Updated task "${task.title}".`,
    cascadeSteps: [
      `Task "${task.title}" marked ${task.completed ? "completed" : "pending"}`,
      ...(allDone ? ["Milestone completed & next phase milestone unlocked"] : []),
      ...(boostedNames.length > 0 ? [`Skill proficiencies lifted: ${boostedNames.join(", ")}`] : []),
      "Recalculated readiness & next-best-action",
    ],
    snapshot: buildWorkspaceSnapshot(db, userId),
  };
}

export async function completeRoadmapMilestone(
  milestoneId: string
): Promise<IntelligenceCascadeResult> {
  const now = new Date().toISOString();
  const db = await careerOSRepository.loadDatabase(DEFAULT_USER_ID);
  const userId = db.users[0].id;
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

  const boosted: string[] = [];
  for (const targetName of milestone.skillTargets) {
    const skillMeta = db.skills.find((s) => s.name.toLowerCase() === targetName.toLowerCase());
    const ss = skillMeta
      ? db.student_skills.find((x) => x.userId === userId && x.skillId === skillMeta.id)
      : null;
    if (ss && skillMeta) {
      ss.proficiency = Math.min(100, ss.proficiency + 5);
      ss.evidenceCount += 1;
      ss.lastVerifiedAt = now;
      ss.updatedAt = now;
      boosted.push(skillMeta.name);
    }
  }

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
    `Completed all tasks in Week ${milestone.weekNumber}, boosted ${boosted.join(", ") || "target skills"}, and unlocked subsequent roadmap phases.`,
    ["My Roadmap", "Learn & Upskill", "Internships & Jobs", "Overview"]
  );

  await careerOSRepository.saveDatabase(db);
  return {
    message: `Completed milestone "${milestone.title}" and unlocked the next step.`,
    cascadeSteps: [
      `All weekly tasks marked complete for "${milestone.title}"`,
      boosted.length > 0 ? `Skill lift (+5): ${boosted.join(", ")}` : "Roadmap alignment updated",
      "Unlocked subsequent roadmap milestones & updated readiness",
    ],
    snapshot: buildWorkspaceSnapshot(db, userId),
  };
}

export async function generateLearningMissionsForGaps(): Promise<IntelligenceCascadeResult> {
  const now = new Date().toISOString();
  const db = await careerOSRepository.loadDatabase(DEFAULT_USER_ID);
  const userId = db.users[0].id;
  const snapshot = buildWorkspaceSnapshot(db, userId);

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
      id: uid("lp"),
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
    `Generated ${added.length || aiMissions.data.missions.length} learning missions targeting top skill gaps.`,
    ["Learn & Upskill", "Overview"]
  );

  await careerOSRepository.saveDatabase(db);
  return {
    message: `Added ${added.length} new gap-targeted learning mission(s).`,
    cascadeSteps: [
      "Analyzed top skill gaps against target role thresholds",
      `Created ${added.length} actionable mission(s) in Learn & Upskill`,
    ],
    snapshot: buildWorkspaceSnapshot(db, userId),
  };
}

export async function completeLearningMission(
  missionId: string
): Promise<IntelligenceCascadeResult> {
  const now = new Date().toISOString();
  const db = await careerOSRepository.loadDatabase(DEFAULT_USER_ID);
  const userId = db.users[0].id;
  const mission = db.learning_progress.find(
    (lp) => lp.id === missionId && lp.userId === userId
  );
  if (!mission) throw new Error("Learning mission not found");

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

  // Also sync any matching /learn task on active roadmap
  const activeRoadmap = db.career_roadmaps.find((r) => r.userId === userId && r.status === "active");
  if (activeRoadmap) {
    const matchingTask = db.roadmap_milestones
      .filter((m) => m.roadmapId === activeRoadmap.id && m.status !== "completed")
      .flatMap((m) => m.weeklyTasks)
      .find(
        (t) =>
          !t.completed &&
          t.moduleLink === "/learn" &&
          t.title.toLowerCase().includes(skillName.split(" ")[0].toLowerCase())
      );
    if (matchingTask) matchingTask.completed = true;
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
    `Completed "${mission.missionTitle}", boosted ${skillName} +8%, and recalculated opportunity & job fits.`,
    ["Learn & Upskill", "My Roadmap", "Opportunities", "Internships & Jobs", "Overview"]
  );

  await careerOSRepository.saveDatabase(db);
  return {
    message: `Mission completed! ${skillName} proficiency lifted +8% (+${mission.xpEarned} XP).`,
    cascadeSteps: [
      `Mission "${mission.missionTitle}" marked completed (+${mission.xpEarned} XP)`,
      `${skillName} proficiency increased +8% & verified`,
      "Recalculated skill gaps, opportunity matches & job fits",
    ],
    snapshot: buildWorkspaceSnapshot(db, userId),
  };
}

export async function generateAndAddProject(options?: {
  difficulty?: "beginner" | "intermediate" | "advanced";
  focusSkill?: string;
}): Promise<IntelligenceCascadeResult> {
  const now = new Date().toISOString();
  const db = await careerOSRepository.loadDatabase(DEFAULT_USER_ID);
  const userId = db.users[0].id;
  const snapshot = buildWorkspaceSnapshot(db, userId);

  const projectAI = await generate_project_ideas(snapshot, options);
  const projectId = uid("proj");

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
      id: `pm_${idx}_${Date.now()}`,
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
      id: uid("ps"),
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
    `New Project Blueprint: ${newProject.title}`,
    `Generated ${newProject.difficulty} project targeting ${linkedSkills.join(", ")}.`,
    ["Build & Showcase", "Overview"]
  );

  await careerOSRepository.saveDatabase(db);
  return {
    message: `Generated project blueprint "${newProject.title}" targeting ${linkedSkills.join(", ")}.`,
    cascadeSteps: [
      `Created ${newProject.difficulty} build "${newProject.title}" with ${newProject.milestones.length} milestones`,
      `Linked skill targets: ${linkedSkills.join(", ")}`,
    ],
    snapshot: buildWorkspaceSnapshot(db, userId),
  };
}

export async function toggleProjectMilestone(
  projectId: string,
  milestoneId: string
): Promise<IntelligenceCascadeResult> {
  const now = new Date().toISOString();
  const db = await careerOSRepository.loadDatabase(DEFAULT_USER_ID);
  const userId = db.users[0].id;
  const project = db.projects.find((p) => p.id === projectId && p.userId === userId);
  if (!project) throw new Error("Project not found");

  const milestone = project.milestones.find((m) => m.id === milestoneId);
  if (!milestone) throw new Error("Project milestone not found");

  milestone.completed = !milestone.completed;
  project.updatedAt = now;

  const allCompleted = project.milestones.every((m) => m.completed);
  const upgradedSkills: string[] = [];
  const modulesAffected = ["Build & Showcase"];

  if (allCompleted) {
    project.status = project.isFeatured ? "showcased" : "completed";
    project.completedAt = now;
    if (!project.impactSummary.includes("Verified")) {
      project.impactSummary = `${project.impactSummary} · Verified all ${project.milestones.length} engineering milestones.`;
    }

    // Upgrade every linked skill in student_skills
    const linked = db.project_skills.filter((ps) => ps.projectId === project.id);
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
    modulesAffected.push("Learn & Upskill");

    // Sync active roadmap milestones tied to /build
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
      activeRoadmap.aiAdaptationNote = `Adapted after ${project.title} shipped: verified skills upgraded and next phase unlocked.`;
      modulesAffected.push("My Roadmap");
    }

    // Award achievement
    awardAchievementIfMissing(
      db,
      userId,
      `PROJ_${project.id.toUpperCase()}`,
      `Shipped: ${project.title.split("—")[0].trim()}`,
      `Completed all milestones for ${project.title} and verified ${upgradedSkills.length} technical skills.`,
      "project",
      "Build & Showcase",
      project.id
    );

    // Sync resume automatically so ATS score & bullets reflect shipped project!
    await rebuildResumeInDb(db, userId);
    modulesAffected.push("Professional Identity", "Opportunities", "Internships & Jobs", "Overview");
  } else {
    project.status = "in_progress";
    project.completedAt = null;
  }

  recomputeIntelligenceInMemory(
    db,
    userId,
    allCompleted
      ? `Project Completed: ${project.title}`
      : `Project Milestone Updated: ${project.title}`,
    allCompleted
      ? `Completed final milestone "${milestone.title}". Demonstrated ${upgradedSkills.join(", ") || "project skills"}, adapted roadmap, refreshed resume, and recalculated job & opportunity matches.`
      : `Updated milestone "${milestone.title}" on ${project.title}.`,
    Array.from(new Set(modulesAffected))
  );

  await careerOSRepository.saveDatabase(db);
  const snapshot = buildWorkspaceSnapshot(db, userId);

  return {
    message: allCompleted
      ? `${project.title} completed! Cross-module intelligence updated across skills, roadmap, resume, and matches.`
      : `Milestone "${milestone.title}" updated.`,
    cascadeSteps: allCompleted
      ? [
          `Completed final milestone "${milestone.title}" -> status: ${project.status}`,
          upgradedSkills.length > 0
            ? `Skills verified & boosted: ${upgradedSkills.join(", ")}`
            : "Project skills verified",
          "Recalculated skill gaps & adapted 90-day roadmap",
          `Updated ATS Resume (score: ${snapshot.resume?.atsScore ?? 0}/100) & recalculated job/opportunity matches`,
          `Overall readiness score updated to ${snapshot.progress.overallReadinessScore}%`,
        ]
      : [`Milestone "${milestone.title}" marked ${milestone.completed ? "done" : "pending"}`],
    snapshot,
  };
}

export async function updateProjectDetails(
  projectId: string,
  updates: { status?: ProjectRecord["status"]; repoUrl?: string; demoUrl?: string }
): Promise<IntelligenceCascadeResult> {
  const now = new Date().toISOString();
  const db = await careerOSRepository.loadDatabase(DEFAULT_USER_ID);
  const userId = db.users[0].id;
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
      await rebuildResumeInDb(db, userId);
    }
  }
  project.updatedAt = now;

  recomputeIntelligenceInMemory(
    db,
    userId,
    `Project Updated: ${project.title}`,
    `Updated project showcase metadata and status (${project.status}).`,
    ["Build & Showcase", "Professional Identity", "Overview"]
  );

  await careerOSRepository.saveDatabase(db);
  return {
    message: `Updated ${project.title} (${project.status}).`,
    cascadeSteps: [`Saved updates to ${project.title}`, "Synchronized portfolio & resume readiness"],
    snapshot: buildWorkspaceSnapshot(db, userId),
  };
}

export async function refreshOpportunities(): Promise<IntelligenceCascadeResult> {
  const db = await careerOSRepository.loadDatabase(DEFAULT_USER_ID);
  const userId = db.users[0].id;
  const snapshot = buildWorkspaceSnapshot(db, userId);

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
        id: uid("om"),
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
    `Recalculated eligibility & fit scores across ${db.opportunities.length} hackathons, competitions, and workshops.`,
    ["Opportunities", "Overview"]
  );

  await careerOSRepository.saveDatabase(db);
  return {
    message: "Re-scored all opportunities against your live skills and portfolio.",
    cascadeSteps: [`Scored ${db.opportunities.length} opportunities with live profile alignment`],
    snapshot: buildWorkspaceSnapshot(db, userId),
  };
}

export async function bookmarkOpportunity(
  opportunityId: string,
  bookmarkStatus: OpportunityMatchRecord["bookmarkStatus"]
): Promise<IntelligenceCascadeResult> {
  const now = new Date().toISOString();
  const db = await careerOSRepository.loadDatabase(DEFAULT_USER_ID);
  const userId = db.users[0].id;
  const opp = db.opportunities.find((o) => o.id === opportunityId);
  if (!opp) throw new Error("Opportunity not found");

  let match = db.opportunity_matches.find(
    (m) => m.userId === userId && m.opportunityId === opportunityId
  );
  if (!match) {
    const snap = buildWorkspaceSnapshot(db, userId);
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
      "OPPORTUNITY_IN_MOTION",
      "Arena Contender",
      `Entered / applied to ${opp.title}.`,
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

  await careerOSRepository.saveDatabase(db);
  return {
    message: `Opportunity "${opp.title}" marked as ${bookmarkStatus}.`,
    cascadeSteps: [`Saved status "${bookmarkStatus}" for ${opp.title}`, "Updated opportunity momentum"],
    snapshot: buildWorkspaceSnapshot(db, userId),
  };
}

export async function regenerateResume(
  targetRole?: string
): Promise<IntelligenceCascadeResult> {
  const db = await careerOSRepository.loadDatabase(DEFAULT_USER_ID);
  const userId = db.users[0].id;
  const resume = await rebuildResumeInDb(db, userId, targetRole);

  awardAchievementIfMissing(
    db,
    userId,
    "IDENTITY_SYNTHESIZED",
    "Signal-Calibrated Resume",
    `Generated ATS resume (${resume.atsScore}/100) and LinkedIn positioning for ${resume.targetRole}.`,
    "identity",
    "Professional Identity",
    resume.id
  );

  recomputeIntelligenceInMemory(
    db,
    userId,
    "Resume & Professional Identity Calibrated",
    `Generated live resume (${resume.atsScore}/100 ATS score) synced with projects and verified skills.`,
    ["Professional Identity", "Internships & Jobs", "Overview"]
  );

  await careerOSRepository.saveDatabase(db);
  return {
    message: `Resume calibrated for ${resume.targetRole} (ATS score: ${resume.atsScore}/100).`,
    cascadeSteps: [
      `Synthesized resume sections from live skills & ${resume.resumeSections.projects.length} projects`,
      `ATS keyword score computed: ${resume.atsScore}/100`,
      "Generated LinkedIn headline recommendations & 30s/90s pitches",
    ],
    snapshot: buildWorkspaceSnapshot(db, userId),
  };
}

export async function trackJobApplication(
  jobListingId: string,
  status: JobApplicationRecord["status"],
  notes?: string
): Promise<IntelligenceCascadeResult> {
  const now = new Date().toISOString();
  const db = await careerOSRepository.loadDatabase(DEFAULT_USER_ID);
  const userId = db.users[0].id;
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
      id: uid("app"),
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

  await careerOSRepository.saveDatabase(db);
  return {
    message: `${listing.title} moved to "${status}" (${computed.matchScore}% match).`,
    cascadeSteps: [
      `Application status set to "${status}"`,
      `Missing skills tracked: ${computed.missingSkills.join(", ") || "None"}`,
    ],
    snapshot: buildWorkspaceSnapshot(db, userId),
  };
}

export async function analyzeCustomJobFit(input: {
  jobListingId?: string;
  customText?: string;
}) {
  const db = await careerOSRepository.loadDatabase(DEFAULT_USER_ID);
  const snapshot = buildWorkspaceSnapshot(db, DEFAULT_USER_ID);
  const listing = input.jobListingId
    ? db.job_listings.find((j) => j.id === input.jobListingId)
    : undefined;

  return analyze_job_description(snapshot, { listing, customText: input.customText });
}

export async function createInterviewPrepSession(input: {
  jobListingId?: string;
  targetRole?: string;
}): Promise<IntelligenceCascadeResult> {
  const now = new Date().toISOString();
  const db = await careerOSRepository.loadDatabase(DEFAULT_USER_ID);
  const userId = db.users[0].id;
  const snapshot = buildWorkspaceSnapshot(db, userId);

  const listing = input.jobListingId
    ? db.job_listings.find((j) => j.id === input.jobListingId)
    : undefined;
  const targetRole =
    input.targetRole ||
    (listing ? `${listing.title} (${listing.company})` : snapshot.activeGoal?.targetRole ?? "AI Engineer");

  const aiQuestions = await generate_interview_questions(snapshot, targetRole);
  db.interview_sessions.unshift({
    id: uid("iv"),
    userId,
    jobListingId: listing?.id ?? null,
    targetRole: aiQuestions.data.targetRole,
    questions: aiQuestions.data.questions.map((q, idx) => ({
      id: `q_${idx}_${Date.now()}`,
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
    `Generated ${aiQuestions.data.questions.length} tailored interview questions anchored to live projects.`,
    ["Internships & Jobs", "Overview"]
  );

  await careerOSRepository.saveDatabase(db);
  return {
    message: `Generated ${aiQuestions.data.questions.length} interview prep questions for ${targetRole}.`,
    cascadeSteps: [
      `Created tailored technical, system design, project deep-dive & behavioral questions`,
      "Updated job readiness momentum",
    ],
    snapshot: buildWorkspaceSnapshot(db, userId),
  };
}

export async function sendAgentMessage(userMessage: string): Promise<{
  snapshot: CareerOSWorkspaceSnapshot;
  proposedActions: AIProposedAction[];
}> {
  const now = new Date().toISOString();
  const db = await careerOSRepository.loadDatabase(DEFAULT_USER_ID);
  const userId = db.users[0].id;
  const snapshot = buildWorkspaceSnapshot(db, userId);

  let convo = db.ai_conversations.find((c) => c.userId === userId);
  if (!convo) {
    convo = {
      id: uid("conv"),
      userId,
      title: "AI Career Agent Thread",
      messages: [],
      createdAt: now,
      updatedAt: now,
    };
    db.ai_conversations.push(convo);
  }

  convo.messages.push({
    id: uid("msg"),
    role: "user",
    content: userMessage,
    timestamp: now,
  });

  const agentResult = await career_agent(snapshot, userMessage);
  const proposedActions: AIProposedAction[] = agentResult.data.proposedActions.map((act) => {
    const actionId = uid("act");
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
    id: uid("msg"),
    role: "assistant",
    content: agentResult.data.reply,
    timestamp: new Date().toISOString(),
    engineMode: agentResult.engineMode,
    suggestedActions: proposedActions,
    executedActionIds: [],
  });
  convo.updatedAt = new Date().toISOString();

  await careerOSRepository.saveDatabase(db);
  return {
    snapshot: buildWorkspaceSnapshot(db, userId),
    proposedActions,
  };
}

export async function executeAgentAction(
  actionId: string,
  directAction?: { actionType: string; payload: Record<string, unknown>; label?: string }
): Promise<IntelligenceCascadeResult> {
  const db = await careerOSRepository.loadDatabase(DEFAULT_USER_ID);
  const userId = db.users[0].id;
  const actionRecord = db.ai_actions.find((a) => a.id === actionId && a.userId === userId);

  const actionType = actionRecord?.actionType ?? directAction?.actionType;
  const payload = actionRecord?.payload ?? directAction?.payload ?? {};
  if (!actionType) {
    throw new Error("Action not found");
  }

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
      if (!missionId) {
        throw new Error("No pending learning mission found");
      }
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
        typeof payload.jobListingId === "string"
          ? payload.jobListingId
          : db.job_listings[0].id;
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

  // Record execution back on ai_actions and conversation
  const latestDb = await careerOSRepository.loadDatabase(userId);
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
      id: uid("msg"),
      role: "assistant",
      content: `Executed action: **${result.message}**\n\nCross-module updates applied:\n${result.cascadeSteps
        .map((s) => `- ${s}`)
        .join("\n")}`,
      timestamp: now,
      engineMode: "fallback",
    });
    convo.updatedAt = now;
  }

  await careerOSRepository.saveDatabase(latestDb);
  return {
    ...result,
    snapshot: buildWorkspaceSnapshot(latestDb, userId),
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
  const now = new Date().toISOString();
  const db = await careerOSRepository.loadDatabase(DEFAULT_USER_ID);
  const userId = db.users[0].id;
  const profile = db.student_profiles.find((p) => p.userId === userId)!;

  if (updates.displayName) {
    profile.displayName = updates.displayName;
    db.users[0].fullName = updates.displayName;
  }
  if (updates.degreeProgram) profile.degreeProgram = updates.degreeProgram;
  if (updates.institution) profile.institution = updates.institution;
  if (updates.graduationYear) profile.graduationYear = updates.graduationYear;
  if (updates.location) profile.location = updates.location;
  if (updates.workMode) profile.employmentPreferences.workMode = updates.workMode;
  if (updates.availability) profile.employmentPreferences.availability = updates.availability;
  profile.updatedAt = now;

  recomputeIntelligenceInMemory(
    db,
    userId,
    "Student Profile Updated",
    `Updated profile & employment preferences for ${profile.displayName}.`,
    ["Settings", "Professional Identity", "Overview"]
  );

  await careerOSRepository.saveDatabase(db);
  return {
    message: "Profile and preferences saved across CareerOS.",
    cascadeSteps: ["Updated unified student profile", "Synced preferences across modules"],
    snapshot: buildWorkspaceSnapshot(db, userId),
  };
}
