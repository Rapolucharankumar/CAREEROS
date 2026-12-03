import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { createAlexSeedDatabase, DEFAULT_USER_ID } from "./seed";
import type { CareerOSDatabase, PersistenceMode } from "@/lib/types/careeros";

let memoryStore: CareerOSDatabase | null = null;
let writeQueue: Promise<void> = Promise.resolve();
let resolvedStoreFilePath: string | null = null;

async function resolveWritableStorePath(): Promise<string> {
  if (resolvedStoreFilePath) return resolvedStoreFilePath;

  const projectDataPath = path.join(process.cwd(), "data", "careeros-db.json");
  try {
    await fs.mkdir(path.dirname(projectDataPath), { recursive: true });
    const testFile = path.join(path.dirname(projectDataPath), ".write-test");
    await fs.writeFile(testFile, "ok", "utf8");
    await fs.unlink(testFile);
    resolvedStoreFilePath = projectDataPath;
    return resolvedStoreFilePath;
  } catch {
    const tmpDataPath = path.join(os.tmpdir(), "careeros-db.json");
    resolvedStoreFilePath = tmpDataPath;
    return resolvedStoreFilePath;
  }
}

async function readLocalDatabase(): Promise<CareerOSDatabase> {
  if (memoryStore) {
    return structuredClone(memoryStore);
  }

  try {
    const filePath = await resolveWritableStorePath();
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw) as CareerOSDatabase;
    if (parsed && Array.isArray(parsed.users) && parsed.users.length > 0) {
      memoryStore = parsed;
      return structuredClone(parsed);
    }
  } catch {
    // First boot or unreadable file -> initialize seed database
  }

  const seeded = createAlexSeedDatabase("active_demo");
  memoryStore = seeded;
  await writeLocalDatabase(seeded);
  return structuredClone(seeded);
}

async function writeLocalDatabase(nextDb: CareerOSDatabase): Promise<void> {
  memoryStore = structuredClone(nextDb);
  writeQueue = writeQueue.then(async () => {
    try {
      const filePath = await resolveWritableStorePath();
      await fs.mkdir(path.dirname(filePath), { recursive: true });
      await fs.writeFile(filePath, JSON.stringify(nextDb, null, 2), "utf8");
    } catch {
      // Memory store remains intact even on constrained read-only filesystems.
    }
  });
  await writeQueue;
}

/**
 * Optional Supabase hydration/sync bridge:
 * When Supabase credentials + service role key are present, mirrors snapshot state
 * to the PostgreSQL career_progress / student_profiles tables while keeping full
 * relational schema compatibility with supabase/migrations/001_initial_schema.sql.
 */
async function tryReadFromSupabase(userId: string): Promise<CareerOSDatabase | null> {
  const config = getSupabaseConfig();
  if (config.persistenceMode !== "supabase") return null;

  const admin = createSupabaseAdminClient();
  if (!admin) return null;

  try {
    const [
      usersRes,
      profilesRes,
      goalsRes,
      skillsRes,
      studentSkillsRes,
      roadmapsRes,
      milestonesRes,
      learningProgressRes,
      projectsRes,
      projectSkillsRes,
      achievementsRes,
      oppMatchesRes,
      resumesRes,
      jobAppsRes,
      interviewsRes,
      convosRes,
      actionsRes,
      progressRes,
    ] = await Promise.all([
      admin.from("users").select("*").eq("id", userId),
      admin.from("student_profiles").select("*").eq("user_id", userId),
      admin.from("career_goals").select("*").eq("user_id", userId),
      admin.from("skills").select("*"),
      admin.from("student_skills").select("*").eq("user_id", userId),
      admin.from("career_roadmaps").select("*").eq("user_id", userId),
      admin.from("roadmap_milestones").select("*").eq("user_id", userId),
      admin.from("learning_progress").select("*").eq("user_id", userId),
      admin.from("projects").select("*").eq("user_id", userId),
      admin.from("project_skills").select("*").eq("user_id", userId),
      admin.from("achievements").select("*").eq("user_id", userId),
      admin.from("opportunity_matches").select("*").eq("user_id", userId),
      admin.from("resumes").select("*").eq("user_id", userId),
      admin.from("job_applications").select("*").eq("user_id", userId),
      admin.from("interview_sessions").select("*").eq("user_id", userId),
      admin.from("ai_conversations").select("*").eq("user_id", userId),
      admin.from("ai_actions").select("*").eq("user_id", userId),
      admin.from("career_progress").select("*").eq("user_id", userId),
    ]);

    if (usersRes.error || !usersRes.data || usersRes.data.length === 0) {
      return null;
    }

    const base = createAlexSeedDatabase("active_demo");
    const u = usersRes.data[0];
    const p = profilesRes.data?.[0];

    return {
      ...base,
      users: [
        {
          id: u.id,
          email: u.email,
          fullName: u.full_name,
          avatarUrl: u.avatar_url,
          authProvider: "supabase",
          createdAt: u.created_at,
          updatedAt: u.updated_at,
        },
      ],
      student_profiles: p
        ? [
            {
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
              employmentPreferences: p.employment_preferences,
              certifications: p.certifications ?? [],
              onboardingCompleted: p.onboarding_completed,
              activeCareerGoalId: p.active_career_goal_id,
              createdAt: p.created_at,
              updatedAt: p.updated_at,
            },
          ]
        : base.student_profiles,
      career_goals:
        goalsRes.data?.map((g) => ({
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
        })) ?? base.career_goals,
      skills:
        skillsRes.data && skillsRes.data.length > 0
          ? skillsRes.data.map((s) => ({
              id: s.id,
              slug: s.slug,
              name: s.name,
              category: s.category,
              description: s.description,
              createdAt: s.created_at,
            }))
          : base.skills,
      student_skills:
        studentSkillsRes.data?.map((ss) => ({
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
        })) ?? base.student_skills,
      career_roadmaps:
        roadmapsRes.data?.map((r) => ({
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
        })) ?? base.career_roadmaps,
      roadmap_milestones:
        milestonesRes.data?.map((m) => ({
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
        })) ?? base.roadmap_milestones,
      learning_progress:
        learningProgressRes.data?.map((lp) => ({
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
        })) ?? base.learning_progress,
      projects:
        projectsRes.data?.map((pr) => ({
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
          isFeatured: pr.is_featured,
          completedAt: pr.completed_at,
          createdAt: pr.created_at,
          updatedAt: pr.updated_at,
        })) ?? base.projects,
      project_skills:
        projectSkillsRes.data?.map((ps) => ({
          id: ps.id,
          projectId: ps.project_id,
          skillId: ps.skill_id,
          userId: ps.user_id,
          proficiencyBoost: ps.proficiency_boost,
          demonstrated: ps.demonstrated,
          createdAt: ps.created_at,
        })) ?? base.project_skills,
      achievements:
        achievementsRes.data?.map((a) => ({
          id: a.id,
          userId: a.user_id,
          title: a.title,
          description: a.description,
          category: a.category,
          badgeCode: a.badge_code,
          sourceModule: a.source_module,
          sourceEntityId: a.source_entity_id,
          awardedAt: a.awarded_at,
        })) ?? base.achievements,
      opportunity_matches:
        oppMatchesRes.data?.map((om) => ({
          id: om.id,
          userId: om.user_id,
          opportunityId: om.opportunity_id,
          matchScore: om.match_score,
          eligibilityStatus: om.eligibility_status,
          matchReason: om.match_reason,
          bookmarkStatus: om.bookmark_status,
          updatedAt: om.updated_at,
        })) ?? [],
      resumes:
        resumesRes.data?.map((res) => ({
          id: res.id,
          userId: res.user_id,
          versionLabel: res.version_label,
          targetRole: res.target_role,
          headline: res.headline,
          professionalSummary: res.professional_summary,
          resumeSections: res.resume_sections,
          atsScore: res.ats_score,
          analysisFeedback: res.analysis_feedback,
          linkedinRecommendations: res.linkedin_recommendations ?? [],
          selfIntroShort: res.self_intro_short,
          selfIntroPitch: res.self_intro_pitch,
          createdAt: res.created_at,
          updatedAt: res.updated_at,
        })) ?? base.resumes,
      job_applications:
        jobAppsRes.data?.map((ja) => ({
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
        })) ?? base.job_applications,
      interview_sessions:
        interviewsRes.data?.map((iv) => ({
          id: iv.id,
          userId: iv.user_id,
          jobListingId: iv.job_listing_id,
          targetRole: iv.target_role,
          questions: iv.questions ?? [],
          practiceNotes: iv.practice_notes,
          readinessRating: iv.readiness_rating,
          createdAt: iv.created_at,
          updatedAt: iv.updated_at,
        })) ?? [],
      ai_conversations:
        convosRes.data?.map((c) => ({
          id: c.id,
          userId: c.user_id,
          title: c.title,
          messages: c.messages ?? [],
          createdAt: c.created_at,
          updatedAt: c.updated_at,
        })) ?? base.ai_conversations,
      ai_actions:
        actionsRes.data?.map((act) => ({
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
        })) ?? [],
      career_progress:
        progressRes.data?.map((cp) => ({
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
        })) ?? base.career_progress,
    };
  } catch {
    return null;
  }
}

export class CareerOSRepository {
  async getPersistenceMode(): Promise<PersistenceMode> {
    return getSupabaseConfig().persistenceMode;
  }

  async loadDatabase(userId: string = DEFAULT_USER_ID): Promise<CareerOSDatabase> {
    const supabaseDb = await tryReadFromSupabase(userId);
    if (supabaseDb) {
      return supabaseDb;
    }
    return readLocalDatabase();
  }

  async saveDatabase(db: CareerOSDatabase): Promise<void> {
    await writeLocalDatabase(db);
  }

  async resetDatabase(mode: "active_demo" | "fresh_onboarding"): Promise<CareerOSDatabase> {
    const fresh = createAlexSeedDatabase(mode);
    await writeLocalDatabase(fresh);
    return structuredClone(fresh);
  }
}

export const careerOSRepository = new CareerOSRepository();
