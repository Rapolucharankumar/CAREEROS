import { getGeminiConfiguration } from "@/lib/ai/gemini-service";
import { DEFAULT_USER_ID } from "@/lib/db/seed";
import { getSupabaseConfig } from "@/lib/supabase/config";
import type {
  CareerOSDatabase,
  CareerOSWorkspaceSnapshot,
  CareerProgressRecord,
  DemoJourneyStepStatus,
  HydratedJobListing,
  HydratedLearningMission,
  HydratedOpportunity,
  HydratedProject,
  HydratedSkill,
  JobListingRecord,
  NextBestAction,
  OpportunityMatchRecord,
  SkillRecord,
} from "@/lib/types/careeros";

function computeSkillStatus(proficiency: number, target: number): HydratedSkill["status"] {
  const gap = Math.max(0, target - proficiency);
  if (gap === 0) return "mastered";
  if (gap <= 12) return "on_track";
  if (gap <= 26) return "gap";
  return "critical_gap";
}

export function hydrateSkills(db: CareerOSDatabase, userId: string): HydratedSkill[] {
  const skillById = new Map<string, SkillRecord>(db.skills.map((s) => [s.id, s]));
  return db.student_skills
    .filter((ss) => ss.userId === userId)
    .map((ss) => {
      const meta = skillById.get(ss.skillId);
      const name = meta?.name ?? ss.skillId;
      const slug = meta?.slug ?? ss.skillId;
      const category = meta?.category ?? "General";
      const gap = Math.max(0, ss.targetProficiency - ss.proficiency);
      return {
        id: ss.id,
        skillId: ss.skillId,
        slug,
        name,
        category,
        proficiency: ss.proficiency,
        targetProficiency: ss.targetProficiency,
        gap,
        status: computeSkillStatus(ss.proficiency, ss.targetProficiency),
        confidenceSource: ss.confidenceSource,
        evidenceCount: ss.evidenceCount,
        lastVerifiedAt: ss.lastVerifiedAt,
      };
    })
    .sort((a, b) => b.gap - a.gap);
}

export function computeOpportunityMatch(
  skills: HydratedSkill[],
  projectsCount: number,
  targetRole: string,
  oppId: string,
  requiredSkills: string[],
  existing?: OpportunityMatchRecord
): OpportunityMatchRecord {
  const skillMap = new Map(skills.map((s) => [s.name.toLowerCase(), s.proficiency]));
  const scores = requiredSkills.map((req) => skillMap.get(req.toLowerCase()) ?? 35);
  const avg = scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 60;
  const projectBonus = Math.min(12, projectsCount * 4);
  const matchScore = Math.min(98, Math.max(46, Math.round(avg + projectBonus)));
  const eligibilityStatus: OpportunityMatchRecord["eligibilityStatus"] =
    matchScore >= 72 ? "eligible" : matchScore >= 58 ? "stretch" : "needs_prep";

  const strongestMatched = requiredSkills.find((r) => (skillMap.get(r.toLowerCase()) ?? 0) >= 60);

  return {
    id: existing?.id ?? `om_${oppId}`,
    userId: existing?.userId ?? DEFAULT_USER_ID,
    opportunityId: oppId,
    matchScore,
    eligibilityStatus,
    matchReason: strongestMatched
      ? `Strong ${strongestMatched} baseline (${matchScore}% match for ${targetRole} path).`
      : `Good stretch build to strengthen ${requiredSkills.slice(0, 2).join(" & ")} for ${targetRole}.`,
    bookmarkStatus: existing?.bookmarkStatus ?? "recommended",
    updatedAt: existing?.updatedAt ?? "2026-12-03T14:00:00.000Z",
  };
}

export function computeJobMatch(
  skills: HydratedSkill[],
  completedProjectsCount: number,
  listing: JobListingRecord
) {
  const skillMap = new Map(skills.map((s) => [s.name.toLowerCase(), s]));
  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];
  let sum = 0;

  for (const req of listing.requiredSkills) {
    const found = skillMap.get(req.toLowerCase());
    if (found && found.proficiency >= 58) {
      matchedSkills.push(req);
      sum += found.proficiency;
    } else {
      missingSkills.push(req);
      sum += found?.proficiency ?? 32;
    }
  }

  for (const pref of listing.preferredSkills) {
    const found = skillMap.get(pref.toLowerCase());
    if (found && found.proficiency >= 60) {
      matchedSkills.push(pref);
    }
  }

  const base = listing.requiredSkills.length > 0 ? sum / listing.requiredSkills.length : 62;
  const projectLift = Math.min(14, completedProjectsCount * 6);
  const matchScore = Math.min(97, Math.max(42, Math.round(base + projectLift)));

  const eligibilityFit =
    missingSkills.length === 0
      ? "Strong Match · All required core competencies verified."
      : `Eligible (${matchedSkills.length} core matched) · Close ${missingSkills.join(", ")} for higher signal.`;

  return {
    matchScore,
    eligibilityFit,
    matchedSkills: Array.from(new Set(matchedSkills)),
    missingSkills,
  };
}

function computeNextBestAction(
  onboardingCompleted: boolean,
  hasGoal: boolean,
  hasRoadmap: boolean,
  skills: HydratedSkill[],
  projects: HydratedProject[],
  hasResume: boolean,
  applicationsCount: number
): NextBestAction {
  if (!onboardingCompleted) {
    return {
      title: "Complete Student Onboarding",
      description: "Set your education, interests, and baseline skills to unlock CareerOS intelligence.",
      module: "Discover",
      href: "/discover",
      priority: "critical",
      reason: "Onboarding calibrates your career matches, skill gaps, and 90-day roadmap.",
    };
  }
  if (!hasGoal) {
    return {
      title: "Select Target Career Path",
      description: "Compare AI-assessed career trajectories and lock your primary goal.",
      module: "Discover",
      href: "/discover",
      priority: "critical",
      reason: "Every roadmap, skill target, and job match calibrates around your active career goal.",
    };
  }
  if (!hasRoadmap) {
    return {
      title: "Generate 90-Day Roadmap",
      description: "Create a phased 30/60/90-day execution plan from your skill baseline.",
      module: "My Roadmap",
      href: "/roadmap",
      priority: "high",
      reason: "Structured weekly milestones keep learning and building aligned.",
    };
  }

  const activeProject = projects.find((p) => p.status === "in_progress");
  const nextProjMilestone = activeProject?.milestones.find((m) => !m.completed);
  if (activeProject && nextProjMilestone) {
    return {
      title: `Complete "${nextProjMilestone.title}"`,
      description: `Finish the active milestone on ${activeProject.title} to verify demonstrated skills.`,
      module: "Build & Showcase",
      href: "/build",
      priority: "critical",
      reason: `Completing this project automatically boosts ${activeProject.skills.map((s) => s.skillName).slice(0, 2).join(" & ")}, updates your resume, and unlocks roadmap progress.`,
    };
  }

  const topGap = skills.filter((s) => s.gap > 0).sort((a, b) => b.gap - a.gap)[0];
  if (topGap && topGap.gap >= 18) {
    return {
      title: `Close ${topGap.name} Gap (-${topGap.gap} pts)`,
      description: `Complete a targeted mission or build proof to raise ${topGap.name} toward ${topGap.targetProficiency}%.`,
      module: "Learn & Upskill",
      href: "/learn",
      priority: "high",
      reason: `${topGap.name} is currently your widest gap against target role benchmarks.`,
    };
  }

  if (!hasResume) {
    return {
      title: "Generate ATS Resume & Pitch",
      description: "Synthesize your skills and projects into an ATS-calibrated resume.",
      module: "Professional Identity",
      href: "/identity",
      priority: "high",
      reason: "Recruiter-ready proof unlocks higher confidence when applying to internships.",
    };
  }

  if (applicationsCount === 0) {
    return {
      title: "Track Top Matched Internship",
      description: "Review eligibility fit and initiate your first tailored application.",
      module: "Internships & Jobs",
      href: "/jobs",
      priority: "medium",
      reason: "Your skills and projects meet baseline readiness for initial applications.",
    };
  }

  return {
    title: "Drill AI Technical & System Interviews",
    description: "Generate role-specific interview questions grounded in your verified projects.",
    module: "Internships & Jobs",
    href: "/jobs",
    priority: "medium",
    reason: "Readiness is strong across modules — shift momentum toward interview execution.",
  };
}

export function recomputeIntelligenceInMemory(
  db: CareerOSDatabase,
  userId: string,
  trigger: string,
  summary: string,
  modulesAffected: string[]
): CareerProgressRecord {
  const now = new Date().toISOString();
  const profile = db.student_profiles.find((p) => p.userId === userId);
  const activeGoal =
    db.career_goals.find((g) => g.id === profile?.activeCareerGoalId) ??
    db.career_goals.find((g) => g.userId === userId && g.status === "active") ??
    null;

  // Align student skill targets with active career path
  if (activeGoal?.careerPathId) {
    const path = db.career_paths.find((cp) => cp.id === activeGoal.careerPathId);
    if (path) {
      for (const req of path.requiredSkills) {
        const skillMeta = db.skills.find((s) => s.slug === req.skillSlug);
        if (!skillMeta) continue;
        const existing = db.student_skills.find(
          (ss) => ss.userId === userId && ss.skillId === skillMeta.id
        );
        if (existing) {
          existing.targetProficiency = req.targetProficiency;
          existing.updatedAt = now;
        } else {
          db.student_skills.push({
            id: `ss_${skillMeta.slug}_${Date.now()}`,
            userId,
            skillId: skillMeta.id,
            proficiency: 32,
            targetProficiency: req.targetProficiency,
            confidenceSource: "ai_calibrated",
            evidenceCount: 0,
            lastVerifiedAt: null,
            createdAt: now,
            updatedAt: now,
          });
        }
      }
    }
  }

  const skills = hydrateSkills(db, userId);

  // Sync roadmap completion & milestone unlocking
  const activeRoadmap =
    db.career_roadmaps.find((r) => r.userId === userId && r.status === "active") ?? null;
  const milestones = activeRoadmap
    ? db.roadmap_milestones
        .filter((m) => m.roadmapId === activeRoadmap.id)
        .sort((a, b) => a.orderIndex - b.orderIndex)
    : [];

  let roadmapCompletionPct = 0;
  if (activeRoadmap && milestones.length > 0) {
    // Unlock next locked milestone if all earlier milestones in lower order are completed or active >= 2
    let completedCount = 0;
    for (let i = 0; i < milestones.length; i++) {
      const m = milestones[i];
      const allTasksDone = m.weeklyTasks.length > 0 && m.weeklyTasks.every((t) => t.completed);
      if (allTasksDone && m.status !== "completed") {
        m.status = "completed";
        m.completedAt = now;
        m.updatedAt = now;
      }
      if (m.status === "completed") {
        completedCount++;
      } else if (m.status === "locked") {
        const prev = milestones[i - 1];
        if (!prev || prev.status === "completed") {
          m.status = "active";
          m.updatedAt = now;
        }
      }
    }

    const totalTasks = milestones.reduce((acc, m) => acc + m.weeklyTasks.length, 0);
    const doneTasks = milestones.reduce(
      (acc, m) => acc + m.weeklyTasks.filter((t) => t.completed).length,
      0
    );
    roadmapCompletionPct =
      totalTasks > 0
        ? Math.round((doneTasks / totalTasks) * 100)
        : Math.round((completedCount / milestones.length) * 100);
    activeRoadmap.completionPct = roadmapCompletionPct;
    activeRoadmap.updatedAt = now;
  }

  // Hydrate projects for scoring
  const userProjects = db.projects.filter((p) => p.userId === userId);
  const completedProjects = userProjects.filter(
    (p) => p.status === "completed" || p.status === "showcased"
  );
  const hydratedProjects: HydratedProject[] = userProjects.map((p) => ({
    ...p,
    skills: db.project_skills
      .filter((ps) => ps.projectId === p.id)
      .map((ps) => ({
        skillId: ps.skillId,
        skillName: db.skills.find((s) => s.id === ps.skillId)?.name ?? ps.skillId,
        proficiencyBoost: ps.proficiencyBoost,
        demonstrated: ps.demonstrated,
      })),
  }));

  // Refresh opportunity matches
  const targetRole = activeGoal?.targetRole ?? "AI Engineer";
  db.opportunities.forEach((opp) => {
    const existing = db.opportunity_matches.find(
      (m) => m.userId === userId && m.opportunityId === opp.id
    );
    const computed = computeOpportunityMatch(
      skills,
      completedProjects.length,
      targetRole,
      opp.id,
      opp.requiredSkills,
      existing
    );
    if (existing) {
      existing.matchScore = computed.matchScore;
      existing.eligibilityStatus = computed.eligibilityStatus;
      existing.matchReason = computed.matchReason;
      existing.updatedAt = now;
    } else {
      db.opportunity_matches.push({ ...computed, userId });
    }
  });

  // Refresh tracked job applications
  for (const app of db.job_applications.filter((a) => a.userId === userId)) {
    const listing = db.job_listings.find((j) => j.id === app.jobListingId);
    if (!listing) continue;
    const match = computeJobMatch(skills, completedProjects.length, listing);
    app.matchScore = match.matchScore;
    app.eligibilityFit = match.eligibilityFit;
    app.missingSkills = match.missingSkills;
    app.updatedAt = now;
  }

  // Compute sub-metrics
  const skillCoveragePct =
    skills.length > 0
      ? Math.round(
          skills.reduce(
            (acc, s) => acc + Math.min(100, (s.proficiency / Math.max(1, s.targetProficiency)) * 100),
            0
          ) / skills.length
        )
      : 35;

  const learningDone = db.learning_progress.filter(
    (lp) => lp.userId === userId && lp.status === "completed"
  ).length;
  const portfolioStrengthPct = Math.min(
    100,
    completedProjects.length * 32 +
      userProjects.filter((p) => p.status === "in_progress").length * 14 +
      Math.min(16, learningDone * 6)
  );

  const latestResume = db.resumes
    .filter((r) => r.userId === userId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  const identityStrengthPct = latestResume
    ? latestResume.atsScore
    : profile?.onboardingCompleted
    ? 38
    : 20;

  const savedOrAppliedOpps = db.opportunity_matches.filter(
    (om) => om.userId === userId && om.bookmarkStatus !== "recommended"
  ).length;
  const userApps = db.job_applications.filter((ja) => ja.userId === userId);
  const interviewCount = db.interview_sessions.filter((i) => i.userId === userId).length;
  const opportunityMomentumPct = Math.min(
    100,
    25 + savedOrAppliedOpps * 14 + userApps.length * 16 + interviewCount * 15
  );

  const overallReadinessScore = Math.min(
    99,
    Math.max(
      18,
      Math.round(
        skillCoveragePct * 0.34 +
          roadmapCompletionPct * 0.22 +
          portfolioStrengthPct * 0.22 +
          identityStrengthPct * 0.14 +
          opportunityMomentumPct * 0.08
      )
    )
  );

  const nextBestAction = computeNextBestAction(
    Boolean(profile?.onboardingCompleted),
    Boolean(activeGoal),
    Boolean(activeRoadmap),
    skills,
    hydratedProjects,
    Boolean(latestResume),
    userApps.length
  );

  let progress = db.career_progress.find((cp) => cp.userId === userId);
  const newEvent = {
    id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: now,
    trigger,
    summary,
    modulesAffected,
  };

  if (!progress) {
    progress = {
      id: `cp_${Date.now()}`,
      userId,
      overallReadinessScore,
      skillCoveragePct,
      roadmapCompletionPct,
      portfolioStrengthPct,
      identityStrengthPct,
      opportunityMomentumPct,
      nextBestAction,
      intelligenceEvents: [newEvent],
      updatedAt: now,
    };
    db.career_progress.push(progress);
  } else {
    progress.overallReadinessScore = overallReadinessScore;
    progress.skillCoveragePct = skillCoveragePct;
    progress.roadmapCompletionPct = roadmapCompletionPct;
    progress.portfolioStrengthPct = portfolioStrengthPct;
    progress.identityStrengthPct = identityStrengthPct;
    progress.opportunityMomentumPct = opportunityMomentumPct;
    progress.nextBestAction = nextBestAction;
    progress.intelligenceEvents = [newEvent, ...progress.intelligenceEvents].slice(0, 20);
    progress.updatedAt = now;
  }

  return progress;
}

export function buildWorkspaceSnapshot(
  db: CareerOSDatabase,
  userId: string = DEFAULT_USER_ID
): CareerOSWorkspaceSnapshot {
  const user = db.users.find((u) => u.id === userId) ?? db.users[0];
  const profile = db.student_profiles.find((p) => p.userId === user.id) ?? db.student_profiles[0];
  const activeGoal =
    db.career_goals.find((g) => g.id === profile.activeCareerGoalId) ??
    db.career_goals.find((g) => g.userId === user.id && g.status === "active") ??
    null;

  const skills = hydrateSkills(db, user.id);
  const roadmap =
    db.career_roadmaps.find((r) => r.userId === user.id && r.status === "active") ?? null;
  const milestones = roadmap
    ? db.roadmap_milestones
        .filter((m) => m.roadmapId === roadmap.id)
        .sort((a, b) => a.orderIndex - b.orderIndex)
    : [];

  const resourceMap = new Map(db.learning_resources.map((r) => [r.id, r]));
  const skillMap = new Map(db.skills.map((s) => [s.id, s]));
  const learningMissions: HydratedLearningMission[] = db.learning_progress
    .filter((lp) => lp.userId === user.id)
    .map((lp) => {
      const res = lp.resourceId ? resourceMap.get(lp.resourceId) : null;
      const sk = lp.skillId ? skillMap.get(lp.skillId) : null;
      return {
        ...lp,
        skillName: sk?.name ?? "General",
        resourceTitle: res?.title ?? null,
        resourceUrl: res?.url ?? null,
        resourceProvider: res?.provider ?? null,
        estimatedHours: res?.estimatedHours ?? null,
      };
    });

  const projects: HydratedProject[] = db.projects
    .filter((p) => p.userId === user.id)
    .map((p) => ({
      ...p,
      skills: db.project_skills
        .filter((ps) => ps.projectId === p.id)
        .map((ps) => ({
          skillId: ps.skillId,
          skillName: skillMap.get(ps.skillId)?.name ?? ps.skillId,
          proficiencyBoost: ps.proficiencyBoost,
          demonstrated: ps.demonstrated,
        })),
    }));

  const completedProjectsCount = projects.filter(
    (p) => p.status === "completed" || p.status === "showcased"
  ).length;
  const targetRole = activeGoal?.targetRole ?? "AI Engineer";

  const opportunities: HydratedOpportunity[] = db.opportunities
    .map((opp) => {
      const existing = db.opportunity_matches.find(
        (m) => m.userId === user.id && m.opportunityId === opp.id
      );
      const match =
        existing ??
        computeOpportunityMatch(skills, completedProjectsCount, targetRole, opp.id, opp.requiredSkills);
      return { ...opp, match };
    })
    .sort((a, b) => b.match.matchScore - a.match.matchScore);

  const resume =
    db.resumes
      .filter((r) => r.userId === user.id)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] ?? null;

  const jobs: HydratedJobListing[] = db.job_listings
    .map((job) => {
      const computed = computeJobMatch(skills, completedProjectsCount, job);
      const application =
        db.job_applications.find((a) => a.userId === user.id && a.jobListingId === job.id) ?? null;
      return {
        ...job,
        matchScore: computed.matchScore,
        eligibilityFit: computed.eligibilityFit,
        matchedSkills: computed.matchedSkills,
        missingSkills: computed.missingSkills,
        application,
      };
    })
    .sort((a, b) => b.matchScore - a.matchScore);

  const achievements = db.achievements
    .filter((a) => a.userId === user.id)
    .sort((a, b) => b.awardedAt.localeCompare(a.awardedAt));

  const interviewSessions = db.interview_sessions
    .filter((s) => s.userId === user.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const conversation = db.ai_conversations.find((c) => c.userId === user.id) ?? {
    id: "conv_default",
    userId: user.id,
    title: "CareerOS Intelligence Thread",
    messages: [],
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
  };

  const aiActions = db.ai_actions
    .filter((a) => a.userId === user.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const progress =
    db.career_progress.find((cp) => cp.userId === user.id) ??
    recomputeIntelligenceInMemory(
      db,
      user.id,
      "Snapshot Hydrated",
      "Calculated readiness metrics across modules.",
      ["Overview"]
    );

  const demoJourney: DemoJourneyStepStatus[] = [
    {
      step: 1,
      title: "Student Onboarding",
      module: "Discover",
      href: "/discover",
      completed: profile.onboardingCompleted,
      detail: `${profile.displayName} · ${profile.degreeProgram}`,
    },
    {
      step: 2,
      title: "Interests & Skills Assessment",
      module: "Discover",
      href: "/discover",
      completed: profile.onboardingCompleted && skills.length >= 3,
      detail: `${skills.length} calibrated competencies`,
    },
    {
      step: 3,
      title: "AI Engineering Recommended",
      module: "Discover",
      href: "/discover",
      completed: Boolean(activeGoal),
      detail: activeGoal ? `${activeGoal.targetRole} (${activeGoal.fitScore}% fit)` : "Pending assessment",
    },
    {
      step: 4,
      title: "Career Path Selected",
      module: "Discover",
      href: "/discover",
      completed: Boolean(activeGoal),
      detail: activeGoal?.targetRole ?? "Not selected",
    },
    {
      step: 5,
      title: "90-Day Roadmap Generated",
      module: "My Roadmap",
      href: "/roadmap",
      completed: Boolean(roadmap && milestones.length > 0),
      detail: roadmap ? `${milestones.length} milestones (${roadmap.completionPct}% complete)` : "Not generated",
    },
    {
      step: 6,
      title: "Skill Gaps Identified",
      module: "Learn & Upskill",
      href: "/learn",
      completed: skills.some((s) => s.gap > 0) && learningMissions.length > 0,
      detail: `${skills.filter((s) => s.gap > 0).length} active gaps tracked`,
    },
    {
      step: 7,
      title: "Practical ML Project Active",
      module: "Build & Showcase",
      href: "/build",
      completed: projects.length > 0,
      detail: projects[0]?.title ?? "No projects yet",
    },
    {
      step: 8,
      title: "Competitions & Hackathons Matched",
      module: "Opportunities",
      href: "/opportunities",
      completed: opportunities.length > 0,
      detail: `${opportunities[0]?.match.matchScore ?? 0}% top match`,
    },
    {
      step: 9,
      title: "ATS Resume & Identity Built",
      module: "Professional Identity",
      href: "/identity",
      completed: Boolean(resume),
      detail: resume ? `ATS ${resume.atsScore}/100` : "Not generated",
    },
    {
      step: 10,
      title: "Internships & Jobs Matched",
      module: "Internships & Jobs",
      href: "/jobs",
      completed: jobs.length > 0,
      detail: `${jobs[0]?.matchScore ?? 0}% top role fit`,
    },
    {
      step: 11,
      title: "AI Career Agent Conversation",
      module: "AI Career Agent",
      href: "/agent",
      completed: conversation.messages.some((m) => m.role === "user"),
      detail: `${conversation.messages.length} thread messages`,
    },
    {
      step: 12,
      title: "Project Milestone Completed",
      module: "Build & Showcase",
      href: "/build",
      completed: projects.some(
        (p) => p.id === "proj_contextguard" && (p.status === "completed" || p.status === "showcased")
      ) || projects.filter((p) => p.status === "completed" || p.status === "showcased").length >= 2,
      detail: "Finish final milestone on ContextGuard or new ML build",
    },
    {
      step: 13,
      title: "Cross-Module Intelligence Cascade",
      module: "Overview",
      href: "/",
      completed:
        progress.intelligenceEvents.some((e) => e.modulesAffected.length >= 4) ||
        aiActions.some((a) => a.status === "executed"),
      detail: `${progress.intelligenceEvents.length} cascade events logged`,
    },
  ];

  const supaCfg = getSupabaseConfig();
  const geminiCfg = getGeminiConfiguration();

  return {
    user,
    profile,
    activeGoal,
    careerPaths: db.career_paths,
    skills,
    roadmap,
    milestones,
    learningResources: db.learning_resources,
    learningMissions,
    projects,
    achievements,
    opportunities,
    resume,
    jobs,
    interviewSessions,
    conversation,
    aiActions,
    progress,
    demoJourney,
    runtimeStatus: {
      persistenceMode: supaCfg.persistenceMode,
      aiMode: geminiCfg.configured ? "gemini" : "fallback",
      supabaseConfigured: supaCfg.configured,
      geminiConfigured: geminiCfg.configured,
    },
  };
}
