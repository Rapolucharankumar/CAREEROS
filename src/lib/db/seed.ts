import {
  CATALOG_CAREER_PATHS,
  CATALOG_LEARNING_RESOURCES,
  CATALOG_OPPORTUNITIES,
  CATALOG_SKILLS,
  DEMO_JOB_IDS,
  DEMO_SAMPLE_JOBS,
  PATH_IDS,
  RESOURCE_IDS,
  SKILL_IDS,
} from "./catalog";
import type { CareerOSDatabase } from "@/lib/types/careeros";

export const DEMO_USER_ID = "00000000-0000-4000-8000-000000000101";

const DEMO_TS = "2026-12-03T14:00:00.000Z";

/**
 * Creates an honest, completely clean initial database for a newly registered real student.
 * Contains zero fictional projects, skills, roadmaps, resumes, achievements, or job history.
 */
export function createEmptyUserDatabase(
  userId: string,
  email: string,
  fullName: string
): CareerOSDatabase {
  const now = new Date().toISOString();
  const displayName = fullName.trim() || email.split("@")[0] || "Student";

  return {
    users: [
      {
        id: userId,
        email,
        fullName: displayName,
        avatarUrl: null,
        authProvider: "supabase",
        createdAt: now,
        updatedAt: now,
      },
    ],
    student_profiles: [
      {
        id: crypto.randomUUID(),
        userId,
        displayName,
        educationLevel: "",
        degreeProgram: "",
        institution: "",
        graduationYear: 2027,
        currentSemester: "",
        location: "",
        bio: "",
        interests: [],
        employmentPreferences: {
          targetRoles: [],
          workMode: "hybrid",
          preferredLocations: [],
          availability: "",
        },
        certifications: [],
        onboardingCompleted: false,
        activeCareerGoalId: null,
        createdAt: now,
        updatedAt: now,
      },
    ],
    career_paths: CATALOG_CAREER_PATHS,
    career_goals: [],
    skills: CATALOG_SKILLS,
    student_skills: [],
    career_roadmaps: [],
    roadmap_milestones: [],
    learning_resources: CATALOG_LEARNING_RESOURCES,
    learning_progress: [],
    projects: [],
    project_skills: [],
    achievements: [],
    opportunities: CATALOG_OPPORTUNITIES,
    opportunity_matches: [],
    resumes: [],
    job_listings: [],
    job_applications: [],
    interview_sessions: [],
    ai_conversations: [
      {
        id: crypto.randomUUID(),
        userId,
        title: "CareerOS Intelligence Thread",
        messages: [],
        createdAt: now,
        updatedAt: now,
      },
    ],
    ai_actions: [],
    career_progress: [
      {
        id: crypto.randomUUID(),
        userId,
        overallReadinessScore: 0,
        skillCoveragePct: 0,
        roadmapCompletionPct: 0,
        portfolioStrengthPct: 0,
        identityStrengthPct: 0,
        opportunityMomentumPct: 0,
        nextBestAction: {
          title: "Complete Student Onboarding",
          description:
            "Enter your education background, career interests, and real baseline skill ratings to activate CareerOS.",
          module: "Discover",
          href: "/discover",
          priority: "critical",
          reason:
            "Your profile has no baseline skills or target goal yet. Complete onboarding to unlock personalized AI assessment and planning.",
        },
        intelligenceEvents: [],
        updatedAt: now,
      },
    ],
  };
}

/**
 * Strictly isolated Demo Mode dataset ("Alex").
 * Only activated when the user explicitly enters Demo Mode.
 */
export function createDemoAlexDatabase(
  mode: "active_demo" | "fresh_onboarding" = "active_demo"
): CareerOSDatabase {
  const userId = DEMO_USER_ID;
  const isFresh = mode === "fresh_onboarding";
  const goalId = "90000000-0000-4000-8000-000000000001";
  const roadmapId = "90000000-0000-4000-8000-000000000002";
  const proj1Id = "90000000-0000-4000-8000-000000000011";
  const proj2Id = "90000000-0000-4000-8000-000000000012";
  const resId = "90000000-0000-4000-8000-000000000021";
  const convId = "90000000-0000-4000-8000-000000000031";

  return {
    users: [
      {
        id: userId,
        email: "alex.demo@careeros.local",
        fullName: "Alex (Demo Sample)",
        avatarUrl: null,
        authProvider: "local",
        createdAt: DEMO_TS,
        updatedAt: DEMO_TS,
      },
    ],
    student_profiles: [
      {
        id: "90000000-0000-4000-8000-000000000099",
        userId,
        displayName: "Alex (Demo)",
        educationLevel: "Undergraduate",
        degreeProgram: "B.Tech Computer Science",
        institution: "Demo Institute of Technology",
        graduationYear: 2027,
        currentSemester: "Semester 6",
        location: "Bengaluru, India",
        bio: isFresh
          ? ""
          : "Sample demo student profile exploring AI Engineering roles.",
        interests: isFresh ? [] : ["Generative AI & Agents", "RAG Systems", "Model Evaluation"],
        employmentPreferences: {
          targetRoles: ["AI Engineer Intern"],
          workMode: "hybrid",
          preferredLocations: ["Bengaluru", "Remote"],
          availability: "Summer 2027",
        },
        certifications: [],
        onboardingCompleted: !isFresh,
        activeCareerGoalId: isFresh ? null : goalId,
        createdAt: DEMO_TS,
        updatedAt: DEMO_TS,
      },
    ],
    career_paths: CATALOG_CAREER_PATHS,
    career_goals: isFresh
      ? []
      : [
          {
            id: goalId,
            userId,
            careerPathId: PATH_IDS.ai_engineer,
            targetRole: "AI Engineer",
            targetTimelineDays: 90,
            fitScore: 84,
            suitabilitySummary:
              "Sample demo assessment: Python and ML coursework align with AI Engineering once Evals and MLOps gaps are closed.",
            status: "active",
            selectedAt: DEMO_TS,
            createdAt: DEMO_TS,
            updatedAt: DEMO_TS,
          },
        ],
    skills: CATALOG_SKILLS,
    student_skills: isFresh
      ? []
      : [
          { id: "80000000-0000-4000-8000-000000000001", userId, skillId: SKILL_IDS.python, proficiency: 78, targetProficiency: 85, confidenceSource: "project_verified", evidenceCount: 1, lastVerifiedAt: DEMO_TS, createdAt: DEMO_TS, updatedAt: DEMO_TS },
          { id: "80000000-0000-4000-8000-000000000002", userId, skillId: SKILL_IDS.ml, proficiency: 68, targetProficiency: 80, confidenceSource: "project_verified", evidenceCount: 1, lastVerifiedAt: DEMO_TS, createdAt: DEMO_TS, updatedAt: DEMO_TS },
          { id: "80000000-0000-4000-8000-000000000003", userId, skillId: SKILL_IDS.pytorch, proficiency: 58, targetProficiency: 78, confidenceSource: "self_assessed", evidenceCount: 0, lastVerifiedAt: null, createdAt: DEMO_TS, updatedAt: DEMO_TS },
          { id: "80000000-0000-4000-8000-000000000004", userId, skillId: SKILL_IDS.llm, proficiency: 60, targetProficiency: 85, confidenceSource: "self_assessed", evidenceCount: 0, lastVerifiedAt: null, createdAt: DEMO_TS, updatedAt: DEMO_TS },
          { id: "80000000-0000-4000-8000-000000000005", userId, skillId: SKILL_IDS.rag, proficiency: 54, targetProficiency: 82, confidenceSource: "self_assessed", evidenceCount: 0, lastVerifiedAt: null, createdAt: DEMO_TS, updatedAt: DEMO_TS },
          { id: "80000000-0000-4000-8000-000000000006", userId, skillId: SKILL_IDS.evals, proficiency: 40, targetProficiency: 78, confidenceSource: "self_assessed", evidenceCount: 0, lastVerifiedAt: null, createdAt: DEMO_TS, updatedAt: DEMO_TS },
          { id: "80000000-0000-4000-8000-000000000007", userId, skillId: SKILL_IDS.fastapi, proficiency: 65, targetProficiency: 75, confidenceSource: "project_verified", evidenceCount: 1, lastVerifiedAt: DEMO_TS, createdAt: DEMO_TS, updatedAt: DEMO_TS },
          { id: "80000000-0000-4000-8000-000000000008", userId, skillId: SKILL_IDS.sql, proficiency: 62, targetProficiency: 75, confidenceSource: "self_assessed", evidenceCount: 0, lastVerifiedAt: null, createdAt: DEMO_TS, updatedAt: DEMO_TS },
          { id: "80000000-0000-4000-8000-000000000009", userId, skillId: SKILL_IDS.mlops, proficiency: 35, targetProficiency: 70, confidenceSource: "self_assessed", evidenceCount: 0, lastVerifiedAt: null, createdAt: DEMO_TS, updatedAt: DEMO_TS },
          { id: "80000000-0000-4000-8000-000000000010", userId, skillId: SKILL_IDS.sysdesign, proficiency: 48, targetProficiency: 75, confidenceSource: "self_assessed", evidenceCount: 0, lastVerifiedAt: null, createdAt: DEMO_TS, updatedAt: DEMO_TS },
        ],
    career_roadmaps: isFresh
      ? []
      : [
          {
            id: roadmapId,
            userId,
            careerGoalId: goalId,
            title: "90-Day AI Engineer Execution Plan (Demo)",
            summary:
              "Sample 30/60/90-day progression building grounded RAG, evaluation, and deployment proof.",
            horizonDays: 90,
            status: "active",
            aiAdaptationNote:
              "Prioritized RAG architecture and automated evaluation ahead of container deployment.",
            completionPct: 25,
            createdAt: DEMO_TS,
            updatedAt: DEMO_TS,
          },
        ],
    roadmap_milestones: isFresh
      ? []
      : [
          {
            id: "70000000-0000-4000-8000-000000000001",
            roadmapId,
            userId,
            phaseDay: 30,
            weekNumber: 1,
            title: "Core Python, Structured LLM APIs & Vector Foundations",
            description: "Establish typed FastAPI endpoints and PostgreSQL vector indexing.",
            skillTargets: ["Python", "LLM Engineering", "SQL & Data Modeling"],
            weeklyTasks: [
              { id: "t1", title: "Build Pydantic-validated Gemini API wrapper", completed: true, moduleLink: "/learn" },
              { id: "t2", title: "Design normalized PostgreSQL schema", completed: true, moduleLink: "/learn" },
            ],
            status: "completed",
            orderIndex: 1,
            completedAt: DEMO_TS,
            createdAt: DEMO_TS,
            updatedAt: DEMO_TS,
          },
          {
            id: "70000000-0000-4000-8000-000000000002",
            roadmapId,
            userId,
            phaseDay: 30,
            weekNumber: 3,
            title: "Ship Grounded RAG Engine & Evaluation Harness",
            description: "Complete ContextGuard project milestones with hybrid retrieval and evals.",
            skillTargets: ["RAG & Vector Retrieval", "AI Evaluation & Evals"],
            weeklyTasks: [
              { id: "t3", title: "Implement hybrid BM25 + semantic retriever", completed: true, moduleLink: "/build" },
              { id: "t4", title: "Ship evaluation harness & benchmark report", completed: false, moduleLink: "/build" },
            ],
            status: "active",
            orderIndex: 2,
            completedAt: null,
            createdAt: DEMO_TS,
            updatedAt: DEMO_TS,
          },
          {
            id: "70000000-0000-4000-8000-000000000003",
            roadmapId,
            userId,
            phaseDay: 60,
            weekNumber: 5,
            title: "PyTorch Reranker & Containerized MLOps",
            description: "Train PyTorch reranker and package FastAPI inference in Docker.",
            skillTargets: ["PyTorch", "Docker & MLOps"],
            weeklyTasks: [
              { id: "t5", title: "Complete PyTorch deep learning tutorial lab", completed: false, moduleLink: "/learn" },
              { id: "t6", title: "Containerize inference endpoint with Docker", completed: false, moduleLink: "/learn" },
            ],
            status: "locked",
            orderIndex: 3,
            completedAt: null,
            createdAt: DEMO_TS,
            updatedAt: DEMO_TS,
          },
          {
            id: "70000000-0000-4000-8000-000000000004",
            roadmapId,
            userId,
            phaseDay: 90,
            weekNumber: 9,
            title: "Resume Calibration & Target Applications",
            description: "Align ATS resume and drill technical interviews.",
            skillTargets: ["AI System Design"],
            weeklyTasks: [
              { id: "t7", title: "Calibrate AI Engineer resume in Identity", completed: false, moduleLink: "/identity" },
              { id: "t8", title: "Practice AI system design interview drills", completed: false, moduleLink: "/jobs" },
            ],
            status: "locked",
            orderIndex: 4,
            completedAt: null,
            createdAt: DEMO_TS,
            updatedAt: DEMO_TS,
          },
        ],
    learning_resources: CATALOG_LEARNING_RESOURCES,
    learning_progress: isFresh
      ? []
      : [
          {
            id: "60000000-0000-4000-8000-000000000001",
            userId,
            resourceId: RESOURCE_IDS.evals,
            skillId: SKILL_IDS.evals,
            missionTitle: "Gap Mission: Build a 25-Case Faithfulness Eval Harness",
            missionType: "daily_mission",
            status: "not_started",
            progressPct: 0,
            xpEarned: 0,
            completedAt: null,
            createdAt: DEMO_TS,
            updatedAt: DEMO_TS,
          },
          {
            id: "60000000-0000-4000-8000-000000000002",
            userId,
            resourceId: RESOURCE_IDS.docker_ml,
            skillId: SKILL_IDS.mlops,
            missionTitle: "Infrastructure Track: Containerize FastAPI Inference Endpoint",
            missionType: "learning_path",
            status: "not_started",
            progressPct: 0,
            xpEarned: 0,
            completedAt: null,
            createdAt: DEMO_TS,
            updatedAt: DEMO_TS,
          },
        ],
    projects: isFresh
      ? []
      : [
          {
            id: proj1Id,
            userId,
            careerGoalId: goalId,
            title: "ContextGuard — Grounded RAG & Eval Engine (Demo)",
            tagline: "Hybrid retrieval pipeline with automated citation verification",
            description:
              "Sample demo project demonstrating retrieval + evaluation workflow.",
            difficulty: "intermediate",
            objectives: [
              "Index technical Markdown/PDF chunks into vector + keyword stores",
              "Generate grounded responses with Zod-validated citation blocks",
              "Measure precision and faithfulness across an evaluation test suite",
            ],
            techStack: ["Python", "FastAPI", "PostgreSQL", "Gemini API"],
            milestones: [
              { id: "pm_1", title: "Build ingestion & hybrid chunking pipeline", completed: true },
              { id: "pm_2", title: "Implement citation-grounded synthesis endpoint", completed: true },
              { id: "pm_3", title: "Ship automated evaluation suite & benchmark report", completed: false },
            ],
            status: "in_progress",
            repoUrl: "",
            demoUrl: "",
            impactSummary: "Demo project tracking RAG groundedness benchmarks.",
            isFeatured: true,
            completedAt: null,
            createdAt: DEMO_TS,
            updatedAt: DEMO_TS,
          },
          {
            id: proj2Id,
            userId,
            careerGoalId: goalId,
            title: "PulsePredict — Student Risk Classifier (Demo)",
            tagline: "Calibrated supervised ML classifier with FastAPI scoring",
            description:
              "Sample completed demo ML project.",
            difficulty: "beginner",
            objectives: [
              "Engineer tabular features in Python & SQL",
              "Evaluate stratified cross-validation calibration",
              "Serve predictions via FastAPI endpoint",
            ],
            techStack: ["Python", "Scikit-Learn", "FastAPI", "SQL"],
            milestones: [
              { id: "pm_4", title: "Feature engineering & cross-validation", completed: true },
              { id: "pm_5", title: "Model calibration & error analysis", completed: true },
              { id: "pm_6", title: "Expose FastAPI prediction endpoint", completed: true },
            ],
            status: "showcased",
            repoUrl: "",
            demoUrl: "",
            impactSummary: "Demo ML classification benchmark.",
            isFeatured: true,
            completedAt: DEMO_TS,
            createdAt: DEMO_TS,
            updatedAt: DEMO_TS,
          },
        ],
    project_skills: isFresh
      ? []
      : [
          { id: "61000000-0000-4000-8000-000000000001", projectId: proj1Id, skillId: SKILL_IDS.rag, userId, proficiencyBoost: 12, demonstrated: false, createdAt: DEMO_TS },
          { id: "61000000-0000-4000-8000-000000000002", projectId: proj1Id, skillId: SKILL_IDS.evals, userId, proficiencyBoost: 14, demonstrated: false, createdAt: DEMO_TS },
          { id: "61000000-0000-4000-8000-000000000003", projectId: proj2Id, skillId: SKILL_IDS.python, userId, proficiencyBoost: 6, demonstrated: true, createdAt: DEMO_TS },
          { id: "61000000-0000-4000-8000-000000000004", projectId: proj2Id, skillId: SKILL_IDS.ml, userId, proficiencyBoost: 10, demonstrated: true, createdAt: DEMO_TS },
        ],
    achievements: isFresh
      ? []
      : [
          {
            id: "62000000-0000-4000-8000-000000000001",
            userId,
            title: "Demo Mode Initialized",
            description: "Loaded isolated Alex sample dataset.",
            category: "onboarding",
            badgeCode: "DEMO_MODE",
            sourceModule: "Discover",
            sourceEntityId: goalId,
            awardedAt: DEMO_TS,
          },
        ],
    opportunities: CATALOG_OPPORTUNITIES,
    opportunity_matches: [],
    resumes: isFresh
      ? []
      : [
          {
            id: resId,
            userId,
            versionLabel: "AI Engineer — Sample Demo Resume",
            targetRole: "AI Engineer",
            headline: "B.Tech Computer Science Student | Applied AI & RAG Builder (Demo)",
            professionalSummary:
              "Sample demo resume generated from Alex's demo skills and projects.",
            resumeSections: {
              education: {
                degree: "B.Tech Computer Science",
                institution: "Demo Institute of Technology",
                graduationYear: 2027,
                highlights: ["Semester 6 · Core CS & ML coursework"],
              },
              technicalSkills: [
                { group: "AI & ML", items: ["Python", "Machine Learning", "PyTorch", "LLM Engineering"] },
                { group: "Backend", items: ["FastAPI", "SQL"] },
              ],
              projects: [
                {
                  title: "PulsePredict — Student Risk Classifier (Demo)",
                  stack: ["Python", "Scikit-Learn", "FastAPI"],
                  highlights: ["Built calibrated ML classifier and REST endpoint."],
                },
              ],
              achievements: ["Demo sample student record"],
            },
            atsScore: 68,
            analysisFeedback: {
              strengths: ["Clear Python and FastAPI fundamentals."],
              improvements: ["Complete ContextGuard evaluation milestone to verify AI Evals."],
              keywordCoveragePct: 66,
              matchedKeywords: ["Python", "Machine Learning", "FastAPI"],
              missingKeywords: ["AI Evaluation & Evals", "Docker & MLOps"],
            },
            linkedinRecommendations: [
              {
                section: "Headline",
                suggestion: "Highlight your target AI Engineer specialization and key technical stack.",
                priority: "high",
              },
            ],
            selfIntroShort:
              "Hi, I'm Alex (Demo), a B.Tech Computer Science student focused on applied AI engineering.",
            selfIntroPitch:
              "I'm Alex (Demo), a B.Tech CS student building grounded RAG pipelines and calibrated ML services.",
            createdAt: DEMO_TS,
            updatedAt: DEMO_TS,
          },
        ],
    job_listings: DEMO_SAMPLE_JOBS,
    job_applications: isFresh
      ? []
      : [
          {
            id: "63000000-0000-4000-8000-000000000001",
            userId,
            jobListingId: DEMO_JOB_IDS.horizon,
            matchScore: 64,
            eligibilityFit: "Sample Demo Benchmark Match",
            missingSkills: ["AI Evaluation & Evals", "Docker & MLOps"],
            status: "tailoring",
            notes: "Demo sample tracked role.",
            tailoredResumeId: resId,
            appliedAt: null,
            updatedAt: DEMO_TS,
          },
        ],
    interview_sessions: [],
    ai_conversations: [
      {
        id: convId,
        userId,
        title: "Demo Mode · AI Career Agent",
        messages: [
          {
            id: "msg_demo_welcome",
            role: "assistant",
            content: isFresh
              ? "Demo Mode (Fresh Pre-Onboarding): Complete onboarding in Discover to test full ecosystem initialization."
              : "You are exploring isolated Demo Mode as Alex. Ask a career question or complete ContextGuard Milestone 3 to observe cross-module recalculation.",
            timestamp: DEMO_TS,
            engineMode: "fallback",
            suggestedActions: isFresh
              ? []
              : [
                  {
                    id: "act_demo_pm3",
                    actionType: "complete_project_milestone",
                    label: "Complete ContextGuard Eval Milestone",
                    description: "Marks Milestone 3 complete on the demo project and recalculates connected modules.",
                    payload: { projectId: proj1Id, milestoneId: "pm_3" },
                  },
                ],
          },
        ],
        createdAt: DEMO_TS,
        updatedAt: DEMO_TS,
      },
    ],
    ai_actions: [],
    career_progress: [
      {
        id: "64000000-0000-4000-8000-000000000001",
        userId,
        overallReadinessScore: isFresh ? 0 : 54,
        skillCoveragePct: isFresh ? 0 : 62,
        roadmapCompletionPct: isFresh ? 0 : 38,
        portfolioStrengthPct: isFresh ? 0 : 58,
        identityStrengthPct: isFresh ? 0 : 68,
        opportunityMomentumPct: isFresh ? 0 : 18,
        nextBestAction: isFresh
          ? {
              title: "Complete Demo Onboarding",
              description: "Test student onboarding in Discover.",
              module: "Discover",
              href: "/discover",
              priority: "critical",
              reason: "Demo profile awaits onboarding input.",
            }
          : {
              title: "Ship ContextGuard Evaluation Milestone",
              description: "Complete Milestone 3 in Build & Showcase to verify RAG & Eval skills.",
              module: "Build & Showcase",
              href: "/build",
              priority: "critical",
              reason: "Closing AI Evaluation gap unlocks Phase 60 progress and lifts role matches.",
            },
        intelligenceEvents: isFresh
          ? []
          : [
              {
                id: "evt_demo_1",
                timestamp: DEMO_TS,
                trigger: "Demo Workspace Loaded",
                summary: "Isolated Alex demo profile loaded with sample project and roadmap.",
                modulesAffected: ["Overview", "Discover", "Build & Showcase"],
              },
            ],
        updatedAt: DEMO_TS,
      },
    ],
  };
}
