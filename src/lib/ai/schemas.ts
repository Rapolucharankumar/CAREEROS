import { z } from "zod";

export const CareerAssessmentSchema = z.object({
  recommendedPathSlug: z.string(),
  recommendedRole: z.string(),
  fitScore: z.number().min(0).max(100),
  suitabilitySummary: z.string(),
  strengths: z.array(z.string()).min(1),
  keyGrowthAreas: z.array(z.string()).min(1),
  pathRankings: z
    .array(
      z.object({
        slug: z.string(),
        title: z.string(),
        fitScore: z.number().min(0).max(100),
        rationale: z.string(),
      })
    )
    .min(1),
});

export const RoadmapGenerationSchema = z.object({
  title: z.string(),
  summary: z.string(),
  aiAdaptationNote: z.string(),
  milestones: z
    .array(
      z.object({
        phaseDay: z.coerce
          .number()
          .transform((n): 30 | 60 | 90 => (n <= 30 ? 30 : n <= 60 ? 60 : 90)),
        weekNumber: z.coerce
          .number()
          .transform((n) => Math.max(1, Math.min(12, Math.round(n)))),
        title: z.string(),
        description: z.string(),
        skillTargets: z.array(z.string()).min(1),
        tasks: z
          .array(
            z.object({
              title: z.string(),
              moduleLink: z.string(),
            })
          )
          .min(1),
      })
    )
    .min(3),
});

export const SkillGapAnalysisSchema = z.object({
  summary: z.string(),
  readinessEstimate: z.number().min(0).max(100),
  topGaps: z.array(
    z.object({
      skillSlug: z.string(),
      skillName: z.string(),
      current: z.number().min(0).max(100),
      target: z.number().min(0).max(100),
      gap: z.number().min(0).max(100),
      priority: z.enum(["critical", "high", "medium"]),
      recommendation: z.string(),
    })
  ),
});

export const LearningMissionsSchema = z.object({
  missions: z
    .array(
      z.object({
        skillSlug: z.string(),
        missionTitle: z.string(),
        missionType: z.enum(["daily_mission", "learning_path"]),
        xpReward: z.coerce
          .number()
          .transform((n) => Math.max(40, Math.min(300, Math.round(n)))),
      })
    )
    .min(1),
});

export const ProjectIdeaSchema = z.object({
  title: z.string(),
  tagline: z.string(),
  description: z.string(),
  difficulty: z.enum(["beginner", "intermediate", "advanced"]),
  objectives: z.array(z.string()).min(2),
  techStack: z.array(z.string()).min(3),
  milestones: z.array(z.string()).min(3),
  targetSkillSlugs: z.array(z.string()).min(2),
  impactSummary: z.string(),
});

export const ResumeAnalysisSchema = z.object({
  headline: z.string(),
  professionalSummary: z.string(),
  atsScore: z.coerce
    .number()
    .transform((n) => Math.max(0, Math.min(100, Math.round(n)))),
  strengths: z.array(z.string()).min(1),
  improvements: z.array(z.string()).min(1),
  matchedKeywords: z.array(z.string()),
  missingKeywords: z.array(z.string()),
  linkedinRecommendations: z.array(
    z.object({
      section: z.string(),
      suggestion: z.string(),
      priority: z.enum(["high", "medium"]),
    })
  ),
  selfIntroShort: z.string(),
  selfIntroPitch: z.string(),
});

export const OpportunityMatchOutputSchema = z.object({
  matches: z.array(
    z.object({
      opportunityId: z.string(),
      matchScore: z.number().min(0).max(100),
      eligibilityStatus: z.enum(["eligible", "stretch", "needs_prep"]),
      matchReason: z.string(),
    })
  ),
});

export const JobDescriptionAnalysisSchema = z.object({
  roleTitle: z.string(),
  matchScore: z.number().min(0).max(100),
  eligibilityFit: z.string(),
  matchedSkills: z.array(z.string()),
  missingSkills: z.array(z.string()),
  tailoringTips: z.array(z.string()).min(2),
});

const CoercedString = z.union([
  z.string(),
  z.array(z.string()).transform((arr) => arr.join(" -> ")),
]);

export const InterviewQuestionsSchema = z.object({
  targetRole: z.string(),
  questions: z
    .array(
      z.object({
        category: z
          .string()
          .transform((c): "technical" | "system_design" | "behavioral" | "project_deep_dive" => {
            const lower = c.toLowerCase();
            if (lower.includes("system")) return "system_design";
            if (lower.includes("behav")) return "behavioral";
            if (lower.includes("proj")) return "project_deep_dive";
            return "technical";
          }),
        question: CoercedString,
        whyAsked: CoercedString,
        idealSignals: z.union([
          z.array(z.string()).min(1),
          z.string().transform((s) => [s]),
        ]),
        sampleOutline: CoercedString,
      })
    )
    .min(1),
});

export const CareerAgentResponseSchema = z.object({
  reply: z.string(),
  proposedActions: z
    .array(
      z.object({
        actionType: z.enum([
          "complete_project_milestone",
          "complete_learning_mission",
          "generate_project",
          "create_learning_mission",
          "select_career_path",
          "regenerate_roadmap",
          "generate_resume",
          "apply_opportunity",
          "track_job_application",
        ]),
        label: z.string(),
        description: z.string(),
        payload: z.record(z.string(), z.unknown()),
      })
    )
    .default([]),
});
