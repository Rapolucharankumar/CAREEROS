import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import {
  CATALOG_CAREER_PATHS,
  CATALOG_LEARNING_RESOURCES,
  CATALOG_OPPORTUNITIES,
  CATALOG_SKILLS,
} from "./catalog";
import { createEmptyUserDatabase } from "./seed";
import type {
  AchievementRecord,
  AIActionRecord,
  AIConversationRecord,
  CareerGoalRecord,
  CareerOSDatabase,
  CareerProgressRecord,
  CareerRoadmapRecord,
  InterviewSessionRecord,
  JobApplicationRecord,
  JobListingRecord,
  LearningProgressRecord,
  OpportunityMatchRecord,
  ProjectRecord,
  ProjectSkillRecord,
  ResumeRecord,
  RoadmapMilestoneRecord,
  StudentProfileRecord,
  StudentSkillRecord,
  UserRecord,
} from "@/lib/types/careeros";

let catalogSeededPromise: Promise<void> | null = null;

function throwOnSupabaseError(context: string, error: { message: string; code?: string } | null) {
  if (error) {
    throw new Error(`Supabase ${context} failed: ${error.message}`);
  }
}

export async function ensureCatalogSeeded(): Promise<void> {
  if (!catalogSeededPromise) {
    catalogSeededPromise = (async () => {
      const admin = createSupabaseAdminClient();
      if (!admin) return;

      const skillsRes = await admin.from("skills").upsert(
        CATALOG_SKILLS.map((s) => ({
          id: s.id,
          slug: s.slug,
          name: s.name,
          category: s.category,
          description: s.description,
        })),
        { onConflict: "id" }
      );
      throwOnSupabaseError("catalog skills seed", skillsRes.error);

      const pathsRes = await admin.from("career_paths").upsert(
        CATALOG_CAREER_PATHS.map((cp) => ({
          id: cp.id,
          slug: cp.slug,
          title: cp.title,
          domain: cp.domain,
          description: cp.description,
          median_entry_salary: cp.medianEntrySalary,
          demand_outlook: cp.demandOutlook,
          required_skills: cp.requiredSkills,
          core_responsibilities: cp.coreResponsibilities,
          is_system: cp.isSystem,
        })),
        { onConflict: "id" }
      );
      throwOnSupabaseError("catalog career_paths seed", pathsRes.error);

      const resourcesRes = await admin.from("learning_resources").upsert(
        CATALOG_LEARNING_RESOURCES.map((lr) => ({
          id: lr.id,
          skill_id: lr.skillId,
          title: lr.title,
          provider: lr.provider,
          resource_type: lr.resourceType,
          difficulty: lr.difficulty,
          estimated_hours: lr.estimatedHours,
          url: lr.url,
          is_demo: lr.isDemo,
        })),
        { onConflict: "id" }
      );
      throwOnSupabaseError("catalog learning_resources seed", resourcesRes.error);

      const oppsRes = await admin.from("opportunities").upsert(
        CATALOG_OPPORTUNITIES.map((opp) => ({
          id: opp.id,
          title: opp.title,
          organizer: opp.organizer,
          category: opp.category,
          description: opp.description,
          eligibility: opp.eligibility,
          required_skills: opp.requiredSkills,
          deadline: opp.deadline,
          prize_or_benefit: opp.prizeOrBenefit,
          application_url: opp.applicationUrl,
          source_type: opp.sourceType,
          location_mode: opp.locationMode,
        })),
        { onConflict: "id" }
      );
      throwOnSupabaseError("catalog opportunities seed", oppsRes.error);
    })().catch((err) => {
      catalogSeededPromise = null;
      throw err;
    });
  }
  await catalogSeededPromise;
}

export async function ensureAuthenticatedUserProvisioned(
  supabase: SupabaseClient,
  authUser: User,
  fullName: string
): Promise<void> {
  const existingUser = await supabase
    .from("users")
    .select("id")
    .eq("id", authUser.id)
    .maybeSingle();
  throwOnSupabaseError("check users row", existingUser.error);

  const emptySeed = createEmptyUserDatabase(
    authUser.id,
    authUser.email ?? `${authUser.id}@careeros.user`,
    fullName
  );

  if (!existingUser.data) {
    const u = emptySeed.users[0];
    const insUser = await supabase.from("users").insert({
      id: u.id,
      email: u.email,
      full_name: u.fullName,
      avatar_url: u.avatarUrl,
      auth_provider: "supabase",
    });
    throwOnSupabaseError("insert users row", insUser.error);
  }

  const existingProfile = await supabase
    .from("student_profiles")
    .select("id")
    .eq("user_id", authUser.id)
    .maybeSingle();
  throwOnSupabaseError("check student_profiles row", existingProfile.error);

  if (!existingProfile.data) {
    const p = emptySeed.student_profiles[0];
    const insProfile = await supabase.from("student_profiles").insert({
      id: p.id,
      user_id: p.userId,
      display_name: p.displayName,
      education_level: p.educationLevel,
      degree_program: p.degreeProgram,
      institution: p.institution,
      graduation_year: p.graduationYear,
      current_semester: p.currentSemester,
      location: p.location,
      bio: p.bio,
      interests: p.interests,
      employment_preferences: p.employmentPreferences,
      certifications: p.certifications,
      onboarding_completed: false,
      active_career_goal_id: null,
    });
    throwOnSupabaseError("insert student_profiles row", insProfile.error);
  }

  const existingProgress = await supabase
    .from("career_progress")
    .select("id")
    .eq("user_id", authUser.id)
    .maybeSingle();
  throwOnSupabaseError("check career_progress row", existingProgress.error);

  if (!existingProgress.data) {
    const cp = emptySeed.career_progress[0];
    const insProgress = await supabase.from("career_progress").insert({
      id: cp.id,
      user_id: cp.userId,
      overall_readiness_score: 0,
      skill_coverage_pct: 0,
      roadmap_completion_pct: 0,
      portfolio_strength_pct: 0,
      identity_strength_pct: 0,
      opportunity_momentum_pct: 0,
      next_best_action: cp.nextBestAction,
      intelligence_events: [],
    });
    throwOnSupabaseError("insert career_progress row", insProgress.error);
  }

  const existingConvo = await supabase
    .from("ai_conversations")
    .select("id")
    .eq("user_id", authUser.id)
    .limit(1);
  throwOnSupabaseError("check ai_conversations row", existingConvo.error);

  if (!existingConvo.data || existingConvo.data.length === 0) {
    const conv = emptySeed.ai_conversations[0];
    const insConvo = await supabase.from("ai_conversations").insert({
      id: conv.id,
      user_id: conv.userId,
      title: conv.title,
      messages: [],
    });
    throwOnSupabaseError("insert ai_conversations row", insConvo.error);
  }
}

export async function loadLiveDatabase(
  supabase: SupabaseClient,
  authUser: User,
  fullName: string
): Promise<CareerOSDatabase> {
  await ensureCatalogSeeded();
  await ensureAuthenticatedUserProvisioned(supabase, authUser, fullName);

  const userId = authUser.id;
  const userPrefix = `user:${userId}|`;

  const [
    usersRes,
    profilesRes,
    goalsRes,
    skillsRes,
    studentSkillsRes,
    pathsRes,
    roadmapsRes,
    milestonesRes,
    resourcesRes,
    learningProgressRes,
    projectsRes,
    projectSkillsRes,
    achievementsRes,
    opportunitiesRes,
    oppMatchesRes,
    resumesRes,
    jobListingsRes,
    jobAppsRes,
    interviewsRes,
    convosRes,
    actionsRes,
    progressRes,
  ] = await Promise.all([
    supabase.from("users").select("*").eq("id", userId),
    supabase.from("student_profiles").select("*").eq("user_id", userId),
    supabase.from("career_goals").select("*").eq("user_id", userId),
    supabase.from("skills").select("*"),
    supabase.from("student_skills").select("*").eq("user_id", userId),
    supabase.from("career_paths").select("*"),
    supabase.from("career_roadmaps").select("*").eq("user_id", userId),
    supabase.from("roadmap_milestones").select("*").eq("user_id", userId),
    supabase.from("learning_resources").select("*"),
    supabase.from("learning_progress").select("*").eq("user_id", userId),
    supabase.from("projects").select("*").eq("user_id", userId),
    supabase.from("project_skills").select("*").eq("user_id", userId),
    supabase.from("achievements").select("*").eq("user_id", userId),
    supabase.from("opportunities").select("*"),
    supabase.from("opportunity_matches").select("*").eq("user_id", userId),
    supabase.from("resumes").select("*").eq("user_id", userId),
    supabase.from("job_listings").select("*").like("posted_label", `${userPrefix}%`),
    supabase.from("job_applications").select("*").eq("user_id", userId),
    supabase.from("interview_sessions").select("*").eq("user_id", userId),
    supabase.from("ai_conversations").select("*").eq("user_id", userId),
    supabase.from("ai_actions").select("*").eq("user_id", userId),
    supabase.from("career_progress").select("*").eq("user_id", userId),
  ]);

  throwOnSupabaseError("load users", usersRes.error);
  throwOnSupabaseError("load student_profiles", profilesRes.error);
  throwOnSupabaseError("load career_goals", goalsRes.error);
  throwOnSupabaseError("load skills", skillsRes.error);
  throwOnSupabaseError("load student_skills", studentSkillsRes.error);
  throwOnSupabaseError("load career_paths", pathsRes.error);
  throwOnSupabaseError("load career_roadmaps", roadmapsRes.error);
  throwOnSupabaseError("load roadmap_milestones", milestonesRes.error);
  throwOnSupabaseError("load learning_resources", resourcesRes.error);
  throwOnSupabaseError("load learning_progress", learningProgressRes.error);
  throwOnSupabaseError("load projects", projectsRes.error);
  throwOnSupabaseError("load project_skills", projectSkillsRes.error);
  throwOnSupabaseError("load achievements", achievementsRes.error);
  throwOnSupabaseError("load opportunities", opportunitiesRes.error);
  throwOnSupabaseError("load opportunity_matches", oppMatchesRes.error);
  throwOnSupabaseError("load resumes", resumesRes.error);
  throwOnSupabaseError("load job_listings", jobListingsRes.error);
  throwOnSupabaseError("load job_applications", jobAppsRes.error);
  throwOnSupabaseError("load interview_sessions", interviewsRes.error);
  throwOnSupabaseError("load ai_conversations", convosRes.error);
  throwOnSupabaseError("load ai_actions", actionsRes.error);
  throwOnSupabaseError("load career_progress", progressRes.error);

  const users: UserRecord[] = (usersRes.data ?? []).map((u) => ({
    id: u.id,
    email: u.email,
    fullName: u.full_name,
    avatarUrl: u.avatar_url,
    authProvider: "supabase",
    createdAt: u.created_at,
    updatedAt: u.updated_at,
  }));

  const student_profiles: StudentProfileRecord[] = (profilesRes.data ?? []).map((p) => ({
    id: p.id,
    userId: p.user_id,
    displayName: p.display_name,
    educationLevel: p.education_level,
    degreeProgram: p.degree_program,
    institution: p.institution,
    graduationYear: p.graduation_year,
    currentSemester: p.current_semester,
    location: p.location,
    bio: p.bio,
    interests: p.interests ?? [],
    employmentPreferences: p.employment_preferences ?? {
      targetRoles: [],
      workMode: "hybrid",
      preferredLocations: [],
      availability: "",
    },
    certifications: p.certifications ?? [],
    onboardingCompleted: Boolean(p.onboarding_completed),
    activeCareerGoalId: p.active_career_goal_id,
    createdAt: p.created_at,
    updatedAt: p.updated_at,
  }));

  const career_goals: CareerGoalRecord[] = (goalsRes.data ?? []).map((g) => ({
    id: g.id,
    userId: g.user_id,
    careerPathId: g.career_path_id,
    targetRole: g.target_role,
    targetTimelineDays: g.target_timeline_days,
    fitScore: g.fit_score,
    suitabilitySummary: g.suitability_summary,
    status: g.status,
    selectedAt: g.selected_at,
    createdAt: g.created_at,
    updatedAt: g.updated_at,
  }));

  const student_skills: StudentSkillRecord[] = (studentSkillsRes.data ?? []).map((ss) => ({
    id: ss.id,
    userId: ss.user_id,
    skillId: ss.skill_id,
    proficiency: ss.proficiency,
    targetProficiency: ss.target_proficiency,
    confidenceSource: ss.confidence_source,
    evidenceCount: ss.evidence_count,
    lastVerifiedAt: ss.last_verified_at,
    createdAt: ss.created_at,
    updatedAt: ss.updated_at,
  }));

  const career_roadmaps: CareerRoadmapRecord[] = (roadmapsRes.data ?? []).map((r) => ({
    id: r.id,
    userId: r.user_id,
    careerGoalId: r.career_goal_id,
    title: r.title,
    summary: r.summary,
    horizonDays: r.horizon_days,
    status: r.status,
    aiAdaptationNote: r.ai_adaptation_note,
    completionPct: r.completion_pct,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));

  const roadmap_milestones: RoadmapMilestoneRecord[] = (milestonesRes.data ?? []).map((m) => ({
    id: m.id,
    roadmapId: m.roadmap_id,
    userId: m.user_id,
    phaseDay: m.phase_day,
    weekNumber: m.week_number,
    title: m.title,
    description: m.description,
    skillTargets: m.skill_targets ?? [],
    weeklyTasks: m.weekly_tasks ?? [],
    status: m.status,
    orderIndex: m.order_index,
    completedAt: m.completed_at,
    createdAt: m.created_at,
    updatedAt: m.updated_at,
  }));

  const learning_progress: LearningProgressRecord[] = (learningProgressRes.data ?? []).map((lp) => ({
    id: lp.id,
    userId: lp.user_id,
    resourceId: lp.resource_id,
    skillId: lp.skill_id,
    missionTitle: lp.mission_title,
    missionType: lp.mission_type,
    status: lp.status,
    progressPct: lp.progress_pct,
    xpEarned: lp.xp_earned,
    completedAt: lp.completed_at,
    createdAt: lp.created_at,
    updatedAt: lp.updated_at,
  }));

  const projects: ProjectRecord[] = (projectsRes.data ?? []).map((pr) => ({
    id: pr.id,
    userId: pr.user_id,
    careerGoalId: pr.career_goal_id,
    title: pr.title,
    tagline: pr.tagline,
    description: pr.description,
    difficulty: pr.difficulty,
    objectives: pr.objectives ?? [],
    techStack: pr.tech_stack ?? [],
    milestones: pr.milestones ?? [],
    status: pr.status,
    repoUrl: pr.repo_url,
    demoUrl: pr.demo_url,
    impactSummary: pr.impact_summary,
    isFeatured: Boolean(pr.is_featured),
    completedAt: pr.completed_at,
    createdAt: pr.created_at,
    updatedAt: pr.updated_at,
  }));

  const project_skills: ProjectSkillRecord[] = (projectSkillsRes.data ?? []).map((ps) => ({
    id: ps.id,
    projectId: ps.project_id,
    skillId: ps.skill_id,
    userId: ps.user_id,
    proficiencyBoost: ps.proficiency_boost,
    demonstrated: Boolean(ps.demonstrated),
    createdAt: ps.created_at,
  }));

  const achievements: AchievementRecord[] = (achievementsRes.data ?? []).map((a) => ({
    id: a.id,
    userId: a.user_id,
    title: a.title,
    description: a.description,
    category: a.category,
    badgeCode: a.badge_code,
    sourceModule: a.source_module,
    sourceEntityId: a.source_entity_id,
    awardedAt: a.awarded_at,
  }));

  const opportunity_matches: OpportunityMatchRecord[] = (oppMatchesRes.data ?? []).map((om) => ({
    id: om.id,
    userId: om.user_id,
    opportunityId: om.opportunity_id,
    matchScore: om.match_score,
    eligibilityStatus: om.eligibility_status,
    matchReason: om.match_reason,
    bookmarkStatus: om.bookmark_status,
    updatedAt: om.updated_at,
  }));

  const resumes: ResumeRecord[] = (resumesRes.data ?? []).map((r) => ({
    id: r.id,
    userId: r.user_id,
    versionLabel: r.version_label,
    targetRole: r.target_role,
    headline: r.headline,
    professionalSummary: r.professional_summary,
    resumeSections: r.resume_sections,
    atsScore: r.ats_score,
    analysisFeedback: r.analysis_feedback,
    linkedinRecommendations: r.linkedin_recommendations ?? [],
    selfIntroShort: r.self_intro_short,
    selfIntroPitch: r.self_intro_pitch,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));

  const job_listings: JobListingRecord[] = (jobListingsRes.data ?? []).map((jl) => {
    const rawLabel = String(jl.posted_label || "");
    const externalUrl = rawLabel.startsWith(userPrefix)
      ? rawLabel.slice(userPrefix.length) || undefined
      : undefined;
    return {
      id: jl.id,
      title: jl.title,
      company: jl.company,
      listingType: jl.listing_type,
      location: jl.location,
      workMode: jl.work_mode,
      compensationLabel: jl.compensation_label,
      requiredSkills: jl.required_skills ?? [],
      preferredSkills: jl.preferred_skills ?? [],
      eligibilityCriteria: jl.eligibility_criteria,
      description: jl.description,
      sourceType: "demo_listing",
      postedLabel: "User-Tracked External Posting",
      externalUrl,
      createdAt: jl.created_at,
    };
  });

  const job_applications: JobApplicationRecord[] = (jobAppsRes.data ?? []).map((ja) => ({
    id: ja.id,
    userId: ja.user_id,
    jobListingId: ja.job_listing_id,
    matchScore: ja.match_score,
    eligibilityFit: ja.eligibility_fit,
    missingSkills: ja.missing_skills ?? [],
    status: ja.status,
    notes: ja.notes,
    tailoredResumeId: ja.tailored_resume_id,
    appliedAt: ja.applied_at,
    updatedAt: ja.updated_at,
  }));

  const interview_sessions: InterviewSessionRecord[] = (interviewsRes.data ?? []).map((iv) => ({
    id: iv.id,
    userId: iv.user_id,
    jobListingId: iv.job_listing_id,
    targetRole: iv.target_role,
    questions: iv.questions ?? [],
    practiceNotes: iv.practice_notes,
    readinessRating: iv.readiness_rating,
    createdAt: iv.created_at,
    updatedAt: iv.updated_at,
  }));

  const ai_conversations: AIConversationRecord[] = (convosRes.data ?? []).map((c) => ({
    id: c.id,
    userId: c.user_id,
    title: c.title,
    messages: c.messages ?? [],
    createdAt: c.created_at,
    updatedAt: c.updated_at,
  }));

  const ai_actions: AIActionRecord[] = (actionsRes.data ?? []).map((act) => ({
    id: act.id,
    userId: act.user_id,
    conversationId: act.conversation_id,
    actionType: act.action_type,
    actionLabel: act.action_label,
    payload: act.payload ?? {},
    status: act.status,
    executionSummary: act.execution_summary,
    cascadeEffects: act.cascade_effects ?? [],
    executedAt: act.executed_at,
    createdAt: act.created_at,
  }));

  const career_progress: CareerProgressRecord[] = (progressRes.data ?? []).map((cp) => ({
    id: cp.id,
    userId: cp.user_id,
    overallReadinessScore: cp.overall_readiness_score,
    skillCoveragePct: cp.skill_coverage_pct,
    roadmapCompletionPct: cp.roadmap_completion_pct,
    portfolioStrengthPct: cp.portfolio_strength_pct,
    identityStrengthPct: cp.identity_strength_pct,
    opportunityMomentumPct: cp.opportunity_momentum_pct,
    nextBestAction: cp.next_best_action,
    intelligenceEvents: cp.intelligence_events ?? [],
    updatedAt: cp.updated_at,
  }));

  return {
    users,
    student_profiles,
    career_goals,
    skills:
      (skillsRes.data ?? []).map((s) => ({
        id: s.id,
        slug: s.slug,
        name: s.name,
        category: s.category,
        description: s.description,
        createdAt: s.created_at,
      })) || CATALOG_SKILLS,
    student_skills,
    career_paths:
      (pathsRes.data ?? []).map((cp) => ({
        id: cp.id,
        slug: cp.slug,
        title: cp.title,
        domain: cp.domain,
        description: cp.description,
        medianEntrySalary: cp.median_entry_salary,
        demandOutlook: cp.demand_outlook,
        requiredSkills: cp.required_skills ?? [],
        coreResponsibilities: cp.core_responsibilities ?? [],
        isSystem: Boolean(cp.is_system),
        createdAt: cp.created_at,
      })) || CATALOG_CAREER_PATHS,
    career_roadmaps,
    roadmap_milestones,
    learning_resources:
      (resourcesRes.data ?? []).map((lr) => ({
        id: lr.id,
        skillId: lr.skill_id,
        title: lr.title,
        provider: lr.provider,
        resourceType: lr.resource_type,
        difficulty: lr.difficulty,
        estimatedHours: Number(lr.estimated_hours),
        url: lr.url,
        isDemo: Boolean(lr.is_demo),
        createdAt: lr.created_at,
      })) || CATALOG_LEARNING_RESOURCES,
    learning_progress,
    projects,
    project_skills,
    achievements,
    opportunities:
      (opportunitiesRes.data ?? []).map((opp) => ({
        id: opp.id,
        title: opp.title,
        organizer: opp.organizer,
        category: opp.category,
        description: opp.description,
        eligibility: opp.eligibility,
        requiredSkills: opp.required_skills ?? [],
        deadline: opp.deadline,
        prizeOrBenefit: opp.prize_or_benefit,
        applicationUrl: opp.application_url,
        sourceType: opp.source_type,
        locationMode: opp.location_mode,
        createdAt: opp.created_at,
      })) || CATALOG_OPPORTUNITIES,
    opportunity_matches,
    resumes,
    job_listings,
    job_applications,
    interview_sessions,
    ai_conversations,
    ai_actions,
    career_progress,
  };
}

/**
 * Persists mutated user state to Supabase using relational INSERT / UPDATE / UPSERT / DELETE
 * under the authenticated user's RLS-enforced client.
 */
export async function syncLiveDatabaseChanges(
  supabase: SupabaseClient,
  userId: string,
  prevDb: CareerOSDatabase,
  nextDb: CareerOSDatabase
): Promise<void> {
  // 1. Users & Student Profile
  const u = nextDb.users.find((x) => x.id === userId);
  if (u) {
    const res = await supabase
      .from("users")
      .update({ full_name: u.fullName, avatar_url: u.avatarUrl })
      .eq("id", userId);
    throwOnSupabaseError("update users", res.error);
  }

  // 2. Career Goals (insert/update BEFORE updating student_profiles.active_career_goal_id FK)
  const prevGoalIds = new Set(prevDb.career_goals.map((g) => g.id));
  const nextGoalIds = new Set(nextDb.career_goals.map((g) => g.id));
  for (const g of nextDb.career_goals) {
    if (!prevGoalIds.has(g.id)) {
      const ins = await supabase.from("career_goals").insert({
        id: g.id,
        user_id: userId,
        career_path_id: g.careerPathId,
        target_role: g.targetRole,
        target_timeline_days: g.targetTimelineDays,
        fit_score: g.fitScore,
        suitability_summary: g.suitabilitySummary,
        status: g.status,
        selected_at: g.selectedAt,
      });
      throwOnSupabaseError("insert career_goals", ins.error);
    } else {
      const prevG = prevDb.career_goals.find((x) => x.id === g.id);
      if (JSON.stringify(prevG) !== JSON.stringify(g)) {
        const upd = await supabase
          .from("career_goals")
          .update({ status: g.status, fit_score: g.fitScore, suitability_summary: g.suitabilitySummary })
          .eq("id", g.id)
          .eq("user_id", userId);
        throwOnSupabaseError("update career_goals", upd.error);
      }
    }
  }
  for (const oldId of prevGoalIds) {
    if (!nextGoalIds.has(oldId)) {
      const del = await supabase.from("career_goals").delete().eq("id", oldId).eq("user_id", userId);
      throwOnSupabaseError("delete career_goals", del.error);
    }
  }

  const p = nextDb.student_profiles.find((x) => x.userId === userId);
  if (p) {
    const res = await supabase
      .from("student_profiles")
      .update({
        display_name: p.displayName,
        education_level: p.educationLevel,
        degree_program: p.degreeProgram,
        institution: p.institution,
        graduation_year: p.graduationYear,
        current_semester: p.currentSemester,
        location: p.location,
        bio: p.bio,
        interests: p.interests,
        employment_preferences: p.employmentPreferences,
        certifications: p.certifications,
        onboarding_completed: p.onboardingCompleted,
        active_career_goal_id: p.activeCareerGoalId,
      })
      .eq("user_id", userId);
    throwOnSupabaseError("update student_profiles", res.error);
  }

  // 3. Student Skills (UPSERT on (user_id, skill_id))
  if (nextDb.student_skills.length > 0) {
    const skillsUpsert = await supabase.from("student_skills").upsert(
      nextDb.student_skills.map((ss) => ({
        id: ss.id,
        user_id: userId,
        skill_id: ss.skillId,
        proficiency: ss.proficiency,
        target_proficiency: ss.targetProficiency,
        confidence_source: ss.confidenceSource,
        evidence_count: ss.evidenceCount,
        last_verified_at: ss.lastVerifiedAt,
      })),
      { onConflict: "user_id,skill_id" }
    );
    throwOnSupabaseError("upsert student_skills", skillsUpsert.error);
  }

  // 4. Roadmaps & Milestones
  const prevRmIds = new Set(prevDb.career_roadmaps.map((r) => r.id));
  for (const rm of nextDb.career_roadmaps) {
    if (!prevRmIds.has(rm.id)) {
      const ins = await supabase.from("career_roadmaps").insert({
        id: rm.id,
        user_id: userId,
        career_goal_id: rm.careerGoalId,
        title: rm.title,
        summary: rm.summary,
        horizon_days: rm.horizonDays,
        status: rm.status,
        ai_adaptation_note: rm.aiAdaptationNote,
        completion_pct: rm.completionPct,
      });
      throwOnSupabaseError("insert career_roadmaps", ins.error);
    } else {
      const prevR = prevDb.career_roadmaps.find((x) => x.id === rm.id);
      if (JSON.stringify(prevR) !== JSON.stringify(rm)) {
        const upd = await supabase
          .from("career_roadmaps")
          .update({
            status: rm.status,
            ai_adaptation_note: rm.aiAdaptationNote,
            completion_pct: rm.completionPct,
          })
          .eq("id", rm.id)
          .eq("user_id", userId);
        throwOnSupabaseError("update career_roadmaps", upd.error);
      }
    }
  }

  const prevMsIds = new Set(prevDb.roadmap_milestones.map((m) => m.id));
  const newMilestones = nextDb.roadmap_milestones.filter((m) => !prevMsIds.has(m.id));
  if (newMilestones.length > 0) {
    const insMs = await supabase.from("roadmap_milestones").insert(
      newMilestones.map((m) => ({
        id: m.id,
        roadmap_id: m.roadmapId,
        user_id: userId,
        phase_day: m.phaseDay,
        week_number: m.weekNumber,
        title: m.title,
        description: m.description,
        skill_targets: m.skillTargets,
        weekly_tasks: m.weeklyTasks,
        status: m.status,
        order_index: m.orderIndex,
        completed_at: m.completedAt,
      }))
    );
    throwOnSupabaseError("insert roadmap_milestones", insMs.error);
  }
  for (const m of nextDb.roadmap_milestones) {
    if (!prevMsIds.has(m.id)) continue;
    const prevM = prevDb.roadmap_milestones.find((x) => x.id === m.id);
    if (JSON.stringify(prevM) !== JSON.stringify(m)) {
      const upd = await supabase
        .from("roadmap_milestones")
        .update({
          weekly_tasks: m.weeklyTasks,
          status: m.status,
          completed_at: m.completedAt,
        })
        .eq("id", m.id)
        .eq("user_id", userId);
      throwOnSupabaseError("update roadmap_milestones", upd.error);
    }
  }

  // 5. Learning Progress
  const prevLpIds = new Set(prevDb.learning_progress.map((l) => l.id));
  const newLp = nextDb.learning_progress.filter((l) => !prevLpIds.has(l.id));
  if (newLp.length > 0) {
    const insLp = await supabase.from("learning_progress").insert(
      newLp.map((lp) => ({
        id: lp.id,
        user_id: userId,
        resource_id: lp.resourceId,
        skill_id: lp.skillId,
        mission_title: lp.missionTitle,
        mission_type: lp.missionType,
        status: lp.status,
        progress_pct: lp.progressPct,
        xp_earned: lp.xpEarned,
        completed_at: lp.completedAt,
      }))
    );
    throwOnSupabaseError("insert learning_progress", insLp.error);
  }
  for (const lp of nextDb.learning_progress) {
    if (!prevLpIds.has(lp.id)) continue;
    const prevL = prevDb.learning_progress.find((x) => x.id === lp.id);
    if (JSON.stringify(prevL) !== JSON.stringify(lp)) {
      const upd = await supabase
        .from("learning_progress")
        .update({
          status: lp.status,
          progress_pct: lp.progressPct,
          xp_earned: lp.xpEarned,
          completed_at: lp.completedAt,
        })
        .eq("id", lp.id)
        .eq("user_id", userId);
      throwOnSupabaseError("update learning_progress", upd.error);
    }
  }

  // 6. Projects & Project Skills (INSERT, UPDATE, DELETE)
  const prevProjIds = new Set(prevDb.projects.map((x) => x.id));
  const nextProjIds = new Set(nextDb.projects.map((x) => x.id));
  for (const oldProjId of prevProjIds) {
    if (!nextProjIds.has(oldProjId)) {
      const del = await supabase
        .from("projects")
        .delete()
        .eq("id", oldProjId)
        .eq("user_id", userId);
      throwOnSupabaseError("delete project", del.error);
    }
  }
  for (const pr of nextDb.projects) {
    if (!prevProjIds.has(pr.id)) {
      const ins = await supabase.from("projects").insert({
        id: pr.id,
        user_id: userId,
        career_goal_id: pr.careerGoalId,
        title: pr.title,
        tagline: pr.tagline,
        description: pr.description,
        difficulty: pr.difficulty,
        objectives: pr.objectives,
        tech_stack: pr.techStack,
        milestones: pr.milestones,
        status: pr.status,
        repo_url: pr.repoUrl,
        demo_url: pr.demoUrl,
        impact_summary: pr.impactSummary,
        is_featured: pr.isFeatured,
        completed_at: pr.completedAt,
      });
      throwOnSupabaseError("insert project", ins.error);
    } else {
      const prevP = prevDb.projects.find((x) => x.id === pr.id);
      if (JSON.stringify(prevP) !== JSON.stringify(pr)) {
        const upd = await supabase
          .from("projects")
          .update({
            milestones: pr.milestones,
            status: pr.status,
            repo_url: pr.repoUrl,
            demo_url: pr.demoUrl,
            impact_summary: pr.impactSummary,
            completed_at: pr.completedAt,
          })
          .eq("id", pr.id)
          .eq("user_id", userId);
        throwOnSupabaseError("update project", upd.error);
      }
    }
  }

  const prevPsIds = new Set(prevDb.project_skills.map((x) => x.id));
  const newPs = nextDb.project_skills.filter((ps) => !prevPsIds.has(ps.id));
  if (newPs.length > 0) {
    const insPs = await supabase.from("project_skills").insert(
      newPs.map((ps) => ({
        id: ps.id,
        project_id: ps.projectId,
        skill_id: ps.skillId,
        user_id: userId,
        proficiency_boost: ps.proficiencyBoost,
        demonstrated: ps.demonstrated,
      }))
    );
    throwOnSupabaseError("insert project_skills", insPs.error);
  }
  for (const ps of nextDb.project_skills) {
    if (!prevPsIds.has(ps.id)) continue;
    const prevOne = prevDb.project_skills.find((x) => x.id === ps.id);
    if (prevOne && prevOne.demonstrated !== ps.demonstrated) {
      const upd = await supabase
        .from("project_skills")
        .update({ demonstrated: ps.demonstrated })
        .eq("id", ps.id)
        .eq("user_id", userId);
      throwOnSupabaseError("update project_skills", upd.error);
    }
  }

  // 7. Achievements
  const prevAchIds = new Set(prevDb.achievements.map((a) => a.id));
  const newAchs = nextDb.achievements.filter((a) => !prevAchIds.has(a.id));
  if (newAchs.length > 0) {
    const insAch = await supabase.from("achievements").insert(
      newAchs.map((a) => ({
        id: a.id,
        user_id: userId,
        title: a.title,
        description: a.description,
        category: a.category,
        badge_code: a.badgeCode,
        source_module: a.sourceModule,
        source_entity_id: a.sourceEntityId,
        awarded_at: a.awardedAt,
      }))
    );
    throwOnSupabaseError("insert achievements", insAch.error);
  }

  // 8. Opportunity Matches
  if (nextDb.opportunity_matches.length > 0) {
    const oppUpsert = await supabase.from("opportunity_matches").upsert(
      nextDb.opportunity_matches.map((om) => ({
        id: om.id,
        user_id: userId,
        opportunity_id: om.opportunityId,
        match_score: om.matchScore,
        eligibility_status: om.eligibilityStatus,
        match_reason: om.matchReason,
        bookmark_status: om.bookmarkStatus,
      })),
      { onConflict: "user_id,opportunity_id" }
    );
    throwOnSupabaseError("upsert opportunity_matches", oppUpsert.error);
  }

  // 9. Resumes
  for (const res of nextDb.resumes) {
    const prevR = prevDb.resumes.find((x) => x.id === res.id);
    if (!prevR || JSON.stringify(prevR) !== JSON.stringify(res)) {
      const upRes = await supabase.from("resumes").upsert(
        {
          id: res.id,
          user_id: userId,
          version_label: res.versionLabel,
          target_role: res.targetRole,
          headline: res.headline,
          professional_summary: res.professionalSummary,
          resume_sections: res.resumeSections,
          ats_score: res.atsScore,
          analysis_feedback: res.analysisFeedback,
          linkedin_recommendations: res.linkedinRecommendations,
          self_intro_short: res.selfIntroShort,
          self_intro_pitch: res.selfIntroPitch,
        },
        { onConflict: "id" }
      );
      throwOnSupabaseError("upsert resumes", upRes.error);
    }
  }

  // 10. Custom User-Tracked Job Listings + Job Applications
  const prevJobIds = new Set(prevDb.job_listings.map((j) => j.id));
  const newJobs = nextDb.job_listings.filter((j) => !prevJobIds.has(j.id));
  if (newJobs.length > 0) {
    const admin = createSupabaseAdminClient();
    if (!admin) {
      throw new Error("SUPABASE_SERVICE_ROLE_KEY required to store custom job_listings");
    }
    const insJobs = await admin.from("job_listings").insert(
      newJobs.map((j) => ({
        id: j.id,
        title: j.title,
        company: j.company,
        listing_type: j.listingType,
        location: j.location,
        work_mode: j.workMode,
        compensation_label: j.compensationLabel,
        required_skills: j.requiredSkills,
        preferred_skills: j.preferredSkills,
        eligibility_criteria: j.eligibilityCriteria,
        description: j.description,
        source_type: "demo_listing",
        posted_label: `user:${userId}|${j.externalUrl ?? ""}`,
      }))
    );
    throwOnSupabaseError("insert user job_listings", insJobs.error);
  }

  const prevAppIds = new Set(prevDb.job_applications.map((a) => a.id));
  const nextAppIds = new Set(nextDb.job_applications.map((a) => a.id));
  for (const oldAppId of prevAppIds) {
    if (!nextAppIds.has(oldAppId)) {
      const delApp = await supabase
        .from("job_applications")
        .delete()
        .eq("id", oldAppId)
        .eq("user_id", userId);
      throwOnSupabaseError("delete job_applications", delApp.error);
    }
  }
  if (nextDb.job_applications.length > 0) {
    const appUpsert = await supabase.from("job_applications").upsert(
      nextDb.job_applications.map((ja) => ({
        id: ja.id,
        user_id: userId,
        job_listing_id: ja.jobListingId,
        match_score: ja.matchScore,
        eligibility_fit: ja.eligibilityFit,
        missing_skills: ja.missingSkills,
        status: ja.status,
        notes: ja.notes,
        tailored_resume_id: ja.tailoredResumeId,
        applied_at: ja.appliedAt,
      })),
      { onConflict: "user_id,job_listing_id" }
    );
    throwOnSupabaseError("upsert job_applications", appUpsert.error);
  }

  // 11. Interview Sessions
  const prevIvIds = new Set(prevDb.interview_sessions.map((i) => i.id));
  const newIvs = nextDb.interview_sessions.filter((i) => !prevIvIds.has(i.id));
  if (newIvs.length > 0) {
    const insIv = await supabase.from("interview_sessions").insert(
      newIvs.map((iv) => ({
        id: iv.id,
        user_id: userId,
        job_listing_id: iv.jobListingId,
        target_role: iv.targetRole,
        questions: iv.questions,
        practice_notes: iv.practiceNotes,
        readiness_rating: iv.readinessRating,
      }))
    );
    throwOnSupabaseError("insert interview_sessions", insIv.error);
  }

  // 12. AI Conversations & Actions
  for (const conv of nextDb.ai_conversations) {
    const prevC = prevDb.ai_conversations.find((x) => x.id === conv.id);
    if (!prevC || JSON.stringify(prevC) !== JSON.stringify(conv)) {
      const upConv = await supabase.from("ai_conversations").upsert(
        {
          id: conv.id,
          user_id: userId,
          title: conv.title,
          messages: conv.messages,
        },
        { onConflict: "id" }
      );
      throwOnSupabaseError("upsert ai_conversations", upConv.error);
    }
  }

  const prevActIds = new Set(prevDb.ai_actions.map((a) => a.id));
  for (const act of nextDb.ai_actions) {
    if (!prevActIds.has(act.id)) {
      const insAct = await supabase.from("ai_actions").insert({
        id: act.id,
        user_id: userId,
        conversation_id: act.conversationId,
        action_type: act.actionType,
        action_label: act.actionLabel,
        payload: act.payload,
        status: act.status,
        execution_summary: act.executionSummary,
        cascade_effects: act.cascadeEffects,
        executed_at: act.executedAt,
      });
      throwOnSupabaseError("insert ai_actions", insAct.error);
    } else {
      const prevA = prevDb.ai_actions.find((x) => x.id === act.id);
      if (JSON.stringify(prevA) !== JSON.stringify(act)) {
        const updAct = await supabase
          .from("ai_actions")
          .update({
            status: act.status,
            execution_summary: act.executionSummary,
            cascade_effects: act.cascadeEffects,
            executed_at: act.executedAt,
          })
          .eq("id", act.id)
          .eq("user_id", userId);
        throwOnSupabaseError("update ai_actions", updAct.error);
      }
    }
  }

  // 13. Career Progress
  const cp = nextDb.career_progress.find((x) => x.userId === userId);
  if (cp) {
    const upCp = await supabase.from("career_progress").upsert(
      {
        id: cp.id,
        user_id: userId,
        overall_readiness_score: cp.overallReadinessScore,
        skill_coverage_pct: cp.skillCoveragePct,
        roadmap_completion_pct: cp.roadmapCompletionPct,
        portfolio_strength_pct: cp.portfolioStrengthPct,
        identity_strength_pct: cp.identityStrengthPct,
        opportunity_momentum_pct: cp.opportunityMomentumPct,
        next_best_action: cp.nextBestAction,
        intelligence_events: cp.intelligenceEvents,
      },
      { onConflict: "user_id" }
    );
    throwOnSupabaseError("upsert career_progress", upCp.error);
  }
}
