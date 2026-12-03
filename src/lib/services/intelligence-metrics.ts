import { getGeminiConfiguration, getLastAIState } from "@/lib/ai/gemini-service";
import { PUBLIC_JOB_PORTALS } from "@/lib/db/catalog";
import { DEMO_USER_ID } from "@/lib/db/seed";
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
  userId: string,
  existing?: OpportunityMatchRecord
): OpportunityMatchRecord {
  if (skills.length === 0) {
    return {
      id: existing?.id ?? crypto.randomUUID(),
      userId,
      opportunityId: oppId,
      matchScore: 0,
      eligibilityStatus: "needs_prep",
      matchReason: "Complete onboarding skill assessment to calculate requirement match.",
      bookmarkStatus: existing?.bookmarkStatus ?? "recommended",
      updatedAt: existing?.updatedAt ?? "2026-12-03T14:00:00.000Z",
    };
  }

  const skillMap = new Map(skills.map((s) => [s.name.toLowerCase(), s.proficiency]));
  const scores = requiredSkills.map((req) => skillMap.get(req.toLowerCase()) ?? 0);
  const avg = scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
  const projectBonus = Math.min(10, projectsCount * 4);
  const matchScore = Math.min(100, Math.max(0, Math.round(avg + projectBonus)));
  const eligibilityStatus: OpportunityMatchRecord["eligibilityStatus"] =
    matchScore >= 70 ? "eligible" : matchScore >= 45 ? "stretch" : "needs_prep";

  const strongestMatched = requiredSkills.find((r) => (skillMap.get(r.toLowerCase()) ?? 0) >= 55);

  return {
    id: existing?.id ?? crypto.randomUUID(),
    userId,
    opportunityId: oppId,
    matchScore,
    eligibilityStatus,
    matchReason: strongestMatched
      ? `Matches ${strongestMatched} requirement (${matchScore}% alignment for ${targetRole || "your profile"}).`
      : `Builds required ${requiredSkills.slice(0, 2).join(" & ")} experience.`,
    bookmarkStatus: existing?.bookmarkStatus ?? "recommended",
    updatedAt: existing?.updatedAt ?? "2026-12-03T14:00:00.000Z",
  };
}

export function computeJobMatch(
  skills: HydratedSkill[],
  completedProjectsCount: number,
  listing: JobListingRecord
) {
  if (skills.length === 0) {
    return {
      matchScore: 0,
      eligibilityFit: "Complete onboarding skill calibration to evaluate role readiness.",
      matchedSkills: [],
      missingSkills: listing.requiredSkills,
    };
  }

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
      sum += found?.proficiency ?? 0;
    }
  }

  for (const pref of listing.preferredSkills) {
    const found = skillMap.get(pref.toLowerCase());
    if (found && found.proficiency >= 60) {
      matchedSkills.push(pref);
    }
  }

  const base = listing.requiredSkills.length > 0 ? sum / listing.requiredSkills.length : 0;
  const projectLift = Math.min(12, completedProjectsCount * 5);
  const matchScore = Math.min(100, Math.max(0, Math.round(base + projectLift)));

  const eligibilityFit =
    missingSkills.length === 0
      ? "Strong Fit · Required competencies meet role threshold."
      : `${matchedSkills.length} requirement(s) met · Missing/gap: ${missingSkills.join(", ")}.`;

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
      description: "Set your education, interests, and real baseline skills in Discover.",
      module: "Discover",
      href: "/discover",
      priority: "critical",
      reason: "Onboarding is required before CareerOS can assess skill gaps or build your roadmap.",
    };
  }
  if (!hasGoal) {
    return {
      title: "Select Target Career Path",
      description: "Compare AI-assessed paths and choose your primary target role.",
      module: "Discover",
      href: "/discover",
      priority: "critical",
      reason: "Your target role defines skill benchmarks, roadmap milestones, and resume positioning.",
    };
  }
  if (!hasRoadmap) {
    return {
      title: "Generate 90-Day Roadmap",
      description: "Generate a 30/60/90-day roadmap grounded in your current skill gaps.",
      module: "My Roadmap",
      href: "/roadmap",
      priority: "high",
      reason: "Phased weekly milestones structure your learning and build schedule.",
    };
  }

  const activeProject = projects.find((p) => p.status === "in_progress");
  const nextProjMilestone = activeProject?.milestones.find((m) => !m.completed);
  if (activeProject && nextProjMilestone) {
    return {
      title: `Complete "${nextProjMilestone.title}"`,
      description: `Finish the active milestone on ${activeProject.title} to verify linked skills.`,
      module: "Build & Showcase",
      href: "/build",
      priority: "high",
      reason: `Shipping this project milestone verifies practical proof for ${
        activeProject.skills.map((s) => s.skillName).slice(0, 2).join(" & ") || "your target role"
      }.`,
    };
  }

  const topGap = skills.filter((s) => s.gap > 0).sort((a, b) => b.gap - a.gap)[0];
  if (topGap && topGap.gap >= 20) {
    return {
      title: `Close ${topGap.name} Gap (-${topGap.gap} pts)`,
      description: `Complete a learning mission or project targeting ${topGap.name}.`,
      module: "Learn & Upskill",
      href: "/learn",
      priority: "high",
      reason: `${topGap.name} (${topGap.proficiency}%/${topGap.targetProficiency}%) is currently your widest gap.`,
    };
  }

  if (!hasResume) {
    return {
      title: "Generate ATS Resume & Pitch",
      description: "Build a structured resume reflecting your real skills and projects.",
      module: "Professional Identity",
      href: "/identity",
      priority: "high",
      reason: "A calibrated resume lets you evaluate readiness against real job descriptions.",
    };
  }

  if (applicationsCount === 0) {
    return {
      title: "Analyze & Track a Real Job Posting",
      description: "Paste a real internship/job description in Internships & Jobs to check fit.",
      module: "Internships & Jobs",
      href: "/jobs",
      priority: "medium",
      reason: "Benchmark your real profile against active external roles.",
    };
  }

  return {
    title: "Practice Tailored Technical Interviews",
    description: "Run an AI interview prep session grounded in your real projects.",
    module: "Internships & Jobs",
    href: "/jobs",
    priority: "medium",
    reason: "Strengthen interview execution for your tracked applications.",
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

  // Align student skill targets with active career path (unassessed skills start at 0, never inflated!)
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
            id: crypto.randomUUID(),
            userId,
            skillId: skillMeta.id,
            proficiency: 0,
            targetProficiency: req.targetProficiency,
            confidenceSource: "self_assessed",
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

  // Hydrate projects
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

  // Refresh opportunity matches (only persist once user has onboarded or already has matches)
  const targetRole = activeGoal?.targetRole ?? "";
  if (profile?.onboardingCompleted || db.opportunity_matches.length > 0) {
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
        userId,
        existing
      );
      if (existing) {
        existing.matchScore = computed.matchScore;
        existing.eligibilityStatus = computed.eligibilityStatus;
        existing.matchReason = computed.matchReason;
        existing.updatedAt = now;
      } else {
        db.opportunity_matches.push({ ...computed, userId, updatedAt: now });
      }
    });
  }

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

  // Honest zero-floor sub-metrics
  const skillCoveragePct =
    skills.length > 0
      ? Math.round(
          skills.reduce(
            (acc, s) => acc + Math.min(100, (s.proficiency / Math.max(1, s.targetProficiency)) * 100),
            0
          ) / skills.length
        )
      : 0;

  const learningDone = db.learning_progress.filter(
    (lp) => lp.userId === userId && lp.status === "completed"
  ).length;
  const portfolioStrengthPct =
    userProjects.length === 0 && learningDone === 0
      ? 0
      : Math.min(
          100,
          completedProjects.length * 35 +
            userProjects.filter((p) => p.status === "in_progress").length * 15 +
            Math.min(15, learningDone * 5)
        );

  const latestResume = db.resumes
    .filter((r) => r.userId === userId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  const identityStrengthPct = latestResume ? latestResume.atsScore : 0;

  const savedOrAppliedOpps = db.opportunity_matches.filter(
    (om) => om.userId === userId && om.bookmarkStatus !== "recommended"
  ).length;
  const userApps = db.job_applications.filter((ja) => ja.userId === userId);
  const interviewCount = db.interview_sessions.filter((i) => i.userId === userId).length;
  const opportunityMomentumPct =
    savedOrAppliedOpps === 0 && userApps.length === 0 && interviewCount === 0
      ? 0
      : Math.min(100, savedOrAppliedOpps * 20 + userApps.length * 25 + interviewCount * 20);

  const overallReadinessScore = Math.min(
    100,
    Math.max(
      0,
      Math.round(
        skillCoveragePct * 0.35 +
          roadmapCompletionPct * 0.22 +
          portfolioStrengthPct * 0.23 +
          identityStrengthPct * 0.12 +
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
    id: crypto.randomUUID(),
    timestamp: now,
    trigger,
    summary,
    modulesAffected,
  };

  if (!progress) {
    progress = {
      id: crypto.randomUUID(),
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
  userId: string,
  accessMode: "live" | "demo" = userId === DEMO_USER_ID ? "demo" : "live"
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
  const targetRole = activeGoal?.targetRole ?? "";

  const opportunities: HydratedOpportunity[] = db.opportunities
    .map((opp) => {
      const existing = db.opportunity_matches.find(
        (m) => m.userId === user.id && m.opportunityId === opp.id
      );
      const match =
        existing ??
        computeOpportunityMatch(
          skills,
          completedProjectsCount,
          targetRole,
          opp.id,
          opp.requiredSkills,
          user.id
        );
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
    id: crypto.randomUUID(),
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
      "Workspace Initialized",
      "Awaiting onboarding & student activity.",
      ["Overview"]
    );

  const demoJourney: DemoJourneyStepStatus[] = [
    {
      step: 1,
      title: "Student Onboarding",
      module: "Discover",
      href: "/discover",
      completed: profile.onboardingCompleted,
      detail: profile.onboardingCompleted
        ? `${profile.displayName} · ${profile.degreeProgram}`
        : "Not completed yet",
    },
    {
      step: 2,
      title: "Skills Assessed",
      module: "Discover",
      href: "/discover",
      completed: profile.onboardingCompleted && skills.some((s) => s.proficiency > 0),
      detail: `${skills.filter((s) => s.proficiency > 0).length} rated competencies`,
    },
    {
      step: 3,
      title: "Career Path Recommended",
      module: "Discover",
      href: "/discover",
      completed: Boolean(activeGoal),
      detail: activeGoal ? `${activeGoal.targetRole} (${activeGoal.fitScore}% fit)` : "None selected",
    },
    {
      step: 4,
      title: "Career Goal Locked",
      module: "Discover",
      href: "/discover",
      completed: Boolean(activeGoal),
      detail: activeGoal?.targetRole ?? "Not selected",
    },
    {
      step: 5,
      title: "Roadmap Generated",
      module: "My Roadmap",
      href: "/roadmap",
      completed: Boolean(roadmap && milestones.length > 0),
      detail: roadmap ? `${milestones.length} milestones (${roadmap.completionPct}%)` : "None",
    },
    {
      step: 6,
      title: "Skill Gaps & Missions",
      module: "Learn & Upskill",
      href: "/learn",
      completed: learningMissions.length > 0,
      detail: `${skills.filter((s) => s.gap > 0).length} gaps · ${learningMissions.length} missions`,
    },
    {
      step: 7,
      title: "Practical Project Active",
      module: "Build & Showcase",
      href: "/build",
      completed: projects.length > 0,
      detail: projects[0]?.title ?? "No projects yet",
    },
    {
      step: 8,
      title: "Opportunities Matched",
      module: "Opportunities",
      href: "/opportunities",
      completed: opportunities.some((o) => o.match.matchScore > 0),
      detail: `${opportunities[0]?.match.matchScore ?? 0}% top alignment`,
    },
    {
      step: 9,
      title: "ATS Resume Generated",
      module: "Professional Identity",
      href: "/identity",
      completed: Boolean(resume),
      detail: resume ? `ATS ${resume.atsScore}/100` : "Not generated",
    },
    {
      step: 10,
      title: "Jobs & JD Analysis",
      module: "Internships & Jobs",
      href: "/jobs",
      completed: db.job_applications.length > 0 || interviewSessions.length > 0,
      detail: `${db.job_applications.length} tracked · ${interviewSessions.length} interview preps`,
    },
    {
      step: 11,
      title: "AI Career Agent Active",
      module: "AI Career Agent",
      href: "/agent",
      completed: conversation.messages.some((m) => m.role === "user"),
      detail: `${conversation.messages.length} messages`,
    },
    {
      step: 12,
      title: "Project Completed",
      module: "Build & Showcase",
      href: "/build",
      completed: projects.some((p) => p.status === "completed" || p.status === "showcased"),
      detail: `${completedProjectsCount} completed build(s)`,
    },
    {
      step: 13,
      title: "Cross-Module Cascade",
      module: "Overview",
      href: "/",
      completed:
        progress.intelligenceEvents.some((e) => e.modulesAffected.length >= 4) ||
        aiActions.some((a) => a.status === "executed"),
      detail: `${progress.intelligenceEvents.length} events logged`,
    },
  ];

  const supaCfg = getSupabaseConfig();
  const geminiCfg = getGeminiConfiguration();
  const lastAi = getLastAIState();

  return {
    accessMode,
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
    publicJobPortals: PUBLIC_JOB_PORTALS,
    interviewSessions,
    conversation,
    aiActions,
    progress,
    demoJourney,
    runtimeStatus: {
      persistenceMode: accessMode === "live" ? "supabase" : "demo_local",
      aiMode: lastAi.mode,
      lastFallbackReason: lastAi.reason,
      supabaseConfigured: supaCfg.configured,
      geminiConfigured: geminiCfg.configured,
    },
  };
}
