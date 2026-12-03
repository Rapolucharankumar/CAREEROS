import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import {
  CareerAgentResponseSchema,
  CareerAssessmentSchema,
  InterviewQuestionsSchema,
  JobDescriptionAnalysisSchema,
  LearningMissionsSchema,
  OpportunityMatchOutputSchema,
  ProjectIdeaSchema,
  ResumeAnalysisSchema,
  RoadmapGenerationSchema,
  SkillGapAnalysisSchema,
} from "./schemas";
import type {
  AIEngineMode,
  CareerOSWorkspaceSnapshot,
  CareerPathRecord,
  JobListingRecord,
  OpportunityRecord,
} from "@/lib/types/careeros";

const AI_TIMEOUT_MS = 25000;

export function getGeminiConfiguration() {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || null;
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
  return {
    configured: Boolean(apiKey),
    apiKey,
    model,
  };
}

export interface AIResult<T> {
  data: T;
  engineMode: AIEngineMode;
  fallbackReason?: string;
}

let lastRuntimeAIState: { mode: AIEngineMode; reason?: string } = {
  mode: Boolean(process.env.GEMINI_API_KEY?.trim()) ? "gemini" : "fallback",
  reason: process.env.GEMINI_API_KEY?.trim() ? undefined : "GEMINI_API_KEY not set",
};

export function getLastAIState() {
  return lastRuntimeAIState;
}

async function runStructuredGemini<T>(
  prompt: string,
  schema: z.ZodType<T>,
  fallbackFn: () => T
): Promise<AIResult<T>> {
  const { apiKey, model } = getGeminiConfiguration();
  if (!apiKey) {
    lastRuntimeAIState = { mode: "fallback", reason: "GEMINI_API_KEY not configured" };
    return { data: fallbackFn(), engineMode: "fallback", fallbackReason: "GEMINI_API_KEY not configured" };
  }

  // Primary -> fast lite -> 3.5-flash -> final retry of primary after brief pause
  const sequence = [model, "gemini-3.5-flash-lite", "gemini-3.5-flash", model].filter(
    (m, i, arr) => i === 0 || m !== arr[i - 1]
  );
  const errors: string[] = [];

  for (let idx = 0; idx < sequence.length; idx++) {
    const targetModel = sequence[idx];
    if (idx > 0 && targetModel === model) {
      await new Promise((r) => setTimeout(r, 1200));
    }
    try {
      const ai = new GoogleGenAI({ apiKey });
      const config: Record<string, unknown> = {
        responseMimeType: "application/json",
        temperature: 0.3,
      };
      if (targetModel.startsWith("gemini-2.5")) {
        config.thinkingConfig = { thinkingBudget: 0 };
      }

      const response = await Promise.race([
        ai.models.generateContent({
          model: targetModel,
          contents: prompt,
          config,
        }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error(`Timeout (${AI_TIMEOUT_MS}ms)`)), AI_TIMEOUT_MS)
        ),
      ]);

      const rawText = response.text?.trim();
      if (!rawText) {
        errors.push(`${targetModel}: empty response`);
        continue;
      }

      const cleaned = rawText
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/```$/i, "")
        .trim();

      const parsedJson = JSON.parse(cleaned);
      const validated = schema.safeParse(parsedJson);
      if (!validated.success) {
        errors.push(
          `${targetModel}: schema mismatch (${validated.error.issues[0]?.message ?? "invalid"})`
        );
        continue;
      }

      lastRuntimeAIState = { mode: "gemini" };
      return { data: validated.data, engineMode: "gemini" };
    } catch (err) {
      errors.push(`${targetModel}: ${err instanceof Error ? err.message : "request failed"}`);
    }
  }

  const reason = errors.join(" | ");
  lastRuntimeAIState = { mode: "fallback", reason };
  return { data: fallbackFn(), engineMode: "fallback", fallbackReason: reason };
}

function summarizeSnapshotForPrompt(snapshot: CareerOSWorkspaceSnapshot): string {
  const topGaps = snapshot.skills
    .filter((s) => s.gap > 0)
    .sort((a, b) => b.gap - a.gap)
    .slice(0, 5)
    .map((s) => `${s.name} (${s.proficiency}/${s.targetProficiency}, gap ${s.gap})`);

  const projects = snapshot.projects.map(
    (p) =>
      `${p.title} [${p.status}] (${p.milestones.filter((m) => m.completed).length}/${p.milestones.length} milestones)`
  );

  return JSON.stringify({
    student: {
      name: snapshot.profile.displayName,
      education: `${snapshot.profile.degreeProgram} (${snapshot.profile.currentSemester}, ${snapshot.profile.graduationYear})`,
      interests: snapshot.profile.interests,
      activeGoal: snapshot.activeGoal?.targetRole ?? "Unassigned",
    },
    readiness: snapshot.progress.overallReadinessScore,
    skills: snapshot.skills.map((s) => ({
      slug: s.slug,
      name: s.name,
      proficiency: s.proficiency,
      target: s.targetProficiency,
      gap: s.gap,
    })),
    topGaps,
    projects,
    activeMilestones: snapshot.milestones
      .filter((m) => m.status !== "completed")
      .slice(0, 3)
      .map((m) => ({ id: m.id, phaseDay: m.phaseDay, title: m.title, status: m.status })),
    pendingLearningMissions: snapshot.learningMissions
      .filter((m) => m.status !== "completed")
      .map((m) => ({ id: m.id, title: m.missionTitle, skill: m.skillName })),
  });
}

// 1. career_assessment()
export async function career_assessment(input: {
  displayName: string;
  degreeProgram: string;
  interests: string[];
  preferredGoalText: string;
  skillRatings: { slug: string; name: string; proficiency: number }[];
  availablePaths: CareerPathRecord[];
}) {
  const fallback = (): z.infer<typeof CareerAssessmentSchema> => {
    const skillMap = new Map(input.skillRatings.map((s) => [s.slug, s.proficiency]));
    const interestJoined = `${input.interests.join(" ")} ${input.preferredGoalText}`.toLowerCase();

    const rankings = input.availablePaths
      .map((path) => {
        let weightedScore = 0;
        let totalWeight = 0;
        for (const req of path.requiredSkills) {
          const val = skillMap.get(req.skillSlug) ?? 35;
          const ratio = Math.min(1, val / req.targetProficiency);
          weightedScore += ratio * req.weight * 100;
          totalWeight += req.weight;
        }
        const skillBase = totalWeight > 0 ? weightedScore / totalWeight : 55;
        let affinityBoost = 0;
        if (path.slug === "ai-engineer" && /ai|ml|llm|rag|agent|intelligence/.test(interestJoined)) {
          affinityBoost += 22;
        } else if (path.slug === "mlops-systems-engineer" && /infra|ops|docker|cloud|deploy/.test(interestJoined)) {
          affinityBoost += 20;
        } else if (path.slug === "applied-data-scientist" && /data|stat|analytics|science/.test(interestJoined)) {
          affinityBoost += 20;
        } else if (path.slug === "fullstack-ai-product-engineer" && /web|react|typescript|product|full/.test(interestJoined)) {
          affinityBoost += 20;
        }
        const fitScore = Math.min(96, Math.max(54, Math.round(skillBase * 0.68 + 18 + affinityBoost)));
        return {
          slug: path.slug,
          title: path.title,
          fitScore,
          rationale: `Evaluated across ${path.requiredSkills.length} role competencies and alignment with ${input.degreeProgram} + interests (${input.interests.slice(0, 2).join(", ") || "CS"}).`,
        };
      })
      .sort((a, b) => b.fitScore - a.fitScore);

    const top = rankings[0];
    const strongSkills = input.skillRatings
      .filter((s) => s.proficiency >= 60)
      .map((s) => `${s.name} (${s.proficiency}%)`);
    const weakSkills = input.skillRatings
      .filter((s) => s.proficiency < 60)
      .map((s) => `${s.name} (${s.proficiency}%)`);

    return {
      recommendedPathSlug: top.slug,
      recommendedRole: top.title,
      fitScore: top.fitScore,
      suitabilitySummary: `${input.displayName}'s ${input.degreeProgram} foundation aligns strongest with ${top.title} (${top.fitScore}% fit), combining programming fundamentals with high-growth applied AI engineering demand.`,
      strengths: strongSkills.length > 0 ? strongSkills : ["Computer Science core foundations", "Analytical problem solving"],
      keyGrowthAreas: weakSkills.length > 0 ? weakSkills : ["AI Evaluation & Evals", "Docker & MLOps", "Production RAG Architecture"],
      pathRankings: rankings,
    };
  };

  const prompt = `You are CareerOS Intelligence Engine. Assess this student and rank the career paths. Return ONLY valid JSON matching:
{ "recommendedPathSlug": string, "recommendedRole": string, "fitScore": number, "suitabilitySummary": string, "strengths": string[], "keyGrowthAreas": string[], "pathRankings": [{ "slug": string, "title": string, "fitScore": number, "rationale": string }] }.
Student: ${JSON.stringify({
    displayName: input.displayName,
    degreeProgram: input.degreeProgram,
    interests: input.interests,
    preferredGoalText: input.preferredGoalText,
    skillRatings: input.skillRatings,
    availablePathSlugs: input.availablePaths.map((p) => ({ slug: p.slug, title: p.title })),
  })}`;

  return runStructuredGemini(prompt, CareerAssessmentSchema, fallback);
}

// 2. generate_career_roadmap()
export async function generate_career_roadmap(input: {
  targetRole: string;
  horizonDays: 30 | 60 | 90;
  topGaps: { name: string; proficiency: number; target: number }[];
  degreeProgram: string;
}) {
  const fallback = (): z.infer<typeof RoadmapGenerationSchema> => {
    const gap1 = input.topGaps[0]?.name ?? "LLM Engineering";
    const gap2 = input.topGaps[1]?.name ?? "AI Evaluation & Evals";
    const gap3 = input.topGaps[2]?.name ?? "Docker & MLOps";

    const allMilestones: z.infer<typeof RoadmapGenerationSchema>["milestones"] = [
      {
        phaseDay: 30,
        weekNumber: 1,
        title: `Foundation Calibration for ${input.targetRole}`,
        description: `Consolidate core engineering workflows and establish typed data + API tooling tailored to ${input.degreeProgram}.`,
        skillTargets: ["Python", "SQL & Data Modeling"],
        tasks: [
          { title: `Complete baseline ${gap1} calibration mission`, moduleLink: "/learn" },
          { title: "Configure reproducible Git + typed API starter", moduleLink: "/build" },
        ],
      },
      {
        phaseDay: 30,
        weekNumber: 3,
        title: `Bridge Priority Gap: ${gap1} & ${gap2}`,
        description: `Build and benchmark a practical flagship system directly closing your steepest ${input.targetRole} gaps.`,
        skillTargets: [gap1, gap2],
        tasks: [
          { title: `Build core pipeline for flagship ${input.targetRole} project`, moduleLink: "/build" },
          { title: `Ship automated evaluation metrics for ${gap2}`, moduleLink: "/build" },
        ],
      },
      {
        phaseDay: 60,
        weekNumber: 5,
        title: `Applied Systems Depth & ${gap3}`,
        description: `Harden reliability, containerize workloads, and validate skills in competitive build environments.`,
        skillTargets: [gap3, "FastAPI & Backend APIs"],
        tasks: [
          { title: `Complete ${gap3} containerization learning track`, moduleLink: "/learn" },
          { title: "Enter a matched AI hackathon or open challenge", moduleLink: "/opportunities" },
        ],
      },
      {
        phaseDay: 60,
        weekNumber: 7,
        title: "Second Portfolio Proof & Architecture Review",
        description: "Publish clean architecture documentation, latency benchmarks, and reproducible demos.",
        skillTargets: ["AI System Design", gap1],
        tasks: [
          { title: "Add reproducible benchmarks and demo video/URL", moduleLink: "/build" },
          { title: "Update project skills & verify proficiency lift", moduleLink: "/build" },
        ],
      },
      {
        phaseDay: 90,
        weekNumber: 9,
        title: "Professional Identity & ATS Calibration",
        description: "Convert verified projects and measured metrics into high-signal resume bullets and LinkedIn positioning.",
        skillTargets: [gap1, "AI System Design"],
        tasks: [
          { title: `Generate ATS-tuned ${input.targetRole} resume`, moduleLink: "/identity" },
          { title: "Refine 90-second technical architecture pitch", moduleLink: "/identity" },
        ],
      },
      {
        phaseDay: 90,
        weekNumber: 11,
        title: "Targeted Applications & Interview Execution",
        description: "Match with high-fit internships/roles and drill technical + system design interviews.",
        skillTargets: [gap2, "AI System Design"],
        tasks: [
          { title: "Submit tailored applications to top 80%+ matches", moduleLink: "/jobs" },
          { title: "Complete AI technical & behavioral interview simulation", moduleLink: "/jobs" },
        ],
      },
    ];

    const filtered = allMilestones.filter((m) => m.phaseDay <= input.horizonDays);
    return {
      title: `${input.horizonDays}-Day ${input.targetRole} Execution Plan`,
      summary: `Adaptive ${input.horizonDays}-day execution track sequenced to close ${gap1}, ${gap2}, and ${gap3} while compounding portfolio proof.`,
      aiAdaptationNote: `Sequenced ${gap1} and ${gap2} into the first 30 days because they carry the highest weight for ${input.targetRole} hiring rubrics.`,
      milestones: filtered,
    };
  };

  const prompt = `Generate a ${input.horizonDays}-day career roadmap for a ${input.degreeProgram} student targeting ${input.targetRole}. Top gaps: ${JSON.stringify(
    input.topGaps
  )}. Return ONLY valid JSON with keys: title, summary, aiAdaptationNote, milestones (array of { phaseDay: 30|60|90, weekNumber: 1..12, title, description, skillTargets: string[], tasks: [{ title, moduleLink }] }). Use valid moduleLinks from: /discover, /roadmap, /learn, /build, /opportunities, /identity, /jobs.`;

  return runStructuredGemini(prompt, RoadmapGenerationSchema, fallback);
}

// 3. analyze_skill_gaps()
export async function analyze_skill_gaps(snapshot: CareerOSWorkspaceSnapshot) {
  const fallback = (): z.infer<typeof SkillGapAnalysisSchema> => {
    const gaps = snapshot.skills
      .map((s) => {
        const priority: "critical" | "high" | "medium" =
          s.gap >= 28 ? "critical" : s.gap >= 15 ? "high" : "medium";
        return {
          skillSlug: s.slug,
          skillName: s.name,
          current: s.proficiency,
          target: s.targetProficiency,
          gap: s.gap,
          priority,
          recommendation:
            s.gap >= 25
              ? `Prioritize hands-on project proof + daily eval mission to lift ${s.name} from ${s.proficiency}% toward ${s.targetProficiency}%.`
              : `Reinforce ${s.name} with one focused implementation task.`,
        };
      })
      .filter((g) => g.gap > 0)
      .sort((a, b) => b.gap - a.gap);

    return {
      summary:
        gaps.length > 0
          ? `${gaps.length} skill gaps identified for ${snapshot.activeGoal?.targetRole ?? "AI Engineer"}, led by ${gaps[0].skillName} (-${gaps[0].gap} pts).`
          : "All target competencies meet or exceed benchmark thresholds.",
      readinessEstimate: snapshot.progress.overallReadinessScore,
      topGaps: gaps,
    };
  };

  const prompt = `Analyze skill gaps for this student and return ONLY valid JSON matching { summary, readinessEstimate, topGaps: [{ skillSlug, skillName, current, target, gap, priority: "critical"|"high"|"medium", recommendation }] }. Context: ${summarizeSnapshotForPrompt(
    snapshot
  )}`;

  return runStructuredGemini(prompt, SkillGapAnalysisSchema, fallback);
}

// 4. generate_learning_missions()
export async function generate_learning_missions(snapshot: CareerOSWorkspaceSnapshot) {
  const fallback = (): z.infer<typeof LearningMissionsSchema> => {
    const gaps = snapshot.skills
      .filter((s) => s.gap > 0)
      .sort((a, b) => b.gap - a.gap)
      .slice(0, 3);

    if (gaps.length === 0) {
      return {
        missions: [
          {
            skillSlug: "system-design",
            missionTitle: "Daily Mission: Latency & Fallback Resilience Audit",
            missionType: "daily_mission",
            xpReward: 150,
          },
        ],
      };
    }

    return {
      missions: gaps.map((gap, idx) => ({
        skillSlug: gap.slug,
        missionTitle:
          idx === 0
            ? `Daily Mission: Close ${gap.name} Gap (+${gap.gap} pts needed)`
            : `Focused Track: Applied ${gap.name} Implementation Lab`,
        missionType: idx === 0 ? "daily_mission" : "learning_path",
        xpReward: idx === 0 ? 150 : 120,
      })),
    };
  };

  const prompt = `Generate 2-3 targeted learning missions addressing the student's biggest skill gaps. Return ONLY JSON: { missions: [{ skillSlug, missionTitle, missionType: "daily_mission"|"learning_path", xpReward }] }. Context: ${summarizeSnapshotForPrompt(
    snapshot
  )}`;

  return runStructuredGemini(prompt, LearningMissionsSchema, fallback);
}

// 5. generate_project_ideas()
export async function generate_project_ideas(
  snapshot: CareerOSWorkspaceSnapshot,
  options?: { difficulty?: "beginner" | "intermediate" | "advanced"; focusSkill?: string }
) {
  const difficulty = options?.difficulty ?? "intermediate";
  const topGaps = snapshot.skills
    .filter((s) => s.gap > 0)
    .sort((a, b) => b.gap - a.gap);
  const primaryGap = options?.focusSkill
    ? snapshot.skills.find((s) => s.slug === options.focusSkill || s.name === options.focusSkill) ?? topGaps[0]
    : topGaps[0];

  const fallback = (): z.infer<typeof ProjectIdeaSchema> => {
    const role = snapshot.activeGoal?.targetRole ?? "AI Engineer";
    const gapName = primaryGap?.name ?? "AI Evaluation & Evals";
    const gapSlug = primaryGap?.slug ?? "evaluation-metrics";
    const secondarySlug = topGaps[1]?.slug ?? "docker-mlops";

    const existingTitles = new Set(snapshot.projects.map((p) => p.title.toLowerCase()));
    const titleBase =
      gapSlug === "docker-mlops"
        ? "InferScale — Containerized Model Gateway & Latency Profiler"
        : gapSlug === "pytorch"
        ? "RankTune — PyTorch Cross-Encoder Reranker Service"
        : "TraceEval — Automated Agent & RAG Benchmark Studio";

    const title = existingTitles.has(titleBase.toLowerCase())
      ? `${titleBase} (${difficulty.toUpperCase()} Edition)`
      : titleBase;

    return {
      title,
      tagline: `Production-focused ${role} build specifically closing your ${gapName} gap`,
      description: `Designed for ${snapshot.profile.displayName} (${snapshot.profile.degreeProgram}) to demonstrate verified competence in ${gapName} and systems reliability with measurable benchmarks.`,
      difficulty,
      objectives: [
        `Design a reproducible workflow demonstrating ${gapName} under real constraints`,
        "Instrument structured JSON outputs, latency tracking, and regression checks",
        "Publish clean architecture notes and benchmark metrics for recruiter review",
      ],
      techStack: ["Python", "FastAPI", "PyTorch", "PostgreSQL", "Docker", "Gemini API"],
      milestones: [
        `Scaffold typed architecture & ${gapName} baseline dataset`,
        "Implement core pipeline with automated validation & fallback handling",
        "Run benchmark suite, verify metrics, and document portfolio impact",
      ],
      targetSkillSlugs: Array.from(new Set([gapSlug, secondarySlug, "python", "fastapi-apis"])).slice(0, 4),
      impactSummary: `Demonstrates measurable ${gapName} execution tailored to ${role} internship screening.`,
    };
  };

  const prompt = `Design ONE high-impact practical project idea tailored to this student's career goal and top skill gaps. Difficulty: ${difficulty}. Focus skill: ${
    primaryGap?.name ?? "highest gap"
  }. Return ONLY JSON: { title, tagline, description, difficulty, objectives: string[], techStack: string[], milestones: string[], targetSkillSlugs: string[], impactSummary }. Allowed skill slugs: ${snapshot.skills
    .map((s) => s.slug)
    .join(", ")}. Context: ${summarizeSnapshotForPrompt(snapshot)}`;

  return runStructuredGemini(prompt, ProjectIdeaSchema, fallback);
}

// 6. analyze_resume()
export async function analyze_resume(snapshot: CareerOSWorkspaceSnapshot, targetRoleOverride?: string) {
  const targetRole = targetRoleOverride || snapshot.activeGoal?.targetRole || "AI Engineer";

  const fallback = (): z.infer<typeof ResumeAnalysisSchema> => {
    const completedProjects = snapshot.projects.filter(
      (p) => p.status === "completed" || p.status === "showcased"
    );
    const verifiedSkills = snapshot.skills.filter((s) => s.proficiency >= 60);
    const missingKeywords = snapshot.skills
      .filter((s) => s.gap >= 15)
      .map((s) => s.name);

    const projectBonus = Math.min(18, completedProjects.length * 8);
    const skillAvg =
      snapshot.skills.length > 0
        ? snapshot.skills.reduce((acc, s) => acc + s.proficiency, 0) / snapshot.skills.length
        : 50;
    const atsScore = Math.min(97, Math.max(58, Math.round(skillAvg * 0.72 + 24 + projectBonus)));

    const topProjectNames = completedProjects.map((p) => p.title.split("—")[0].trim());

    return {
      headline: `${snapshot.profile.degreeProgram} '${String(snapshot.profile.graduationYear).slice(-2)} | ${targetRole} · ${verifiedSkills
        .slice(0, 4)
        .map((s) => s.name)
        .join(", ")}`,
      professionalSummary: `${snapshot.profile.degreeProgram} undergraduate (${snapshot.profile.graduationYear}) focused on ${targetRole} workflows. Shipped ${
        completedProjects.length
      } verified project${completedProjects.length === 1 ? "" : "s"}${
        topProjectNames.length > 0 ? ` (${topProjectNames.join(", ")})` : ""
      } with measurable evaluation and API engineering rigor.`,
      atsScore,
      strengths: [
        `${completedProjects.length} completed/showcased project(s) anchored with technical stacks and evaluation focus.`,
        `Strong proficiency in ${verifiedSkills
          .slice(0, 4)
          .map((s) => `${s.name} (${s.proficiency}%)`)
          .join(", ")}.`,
      ],
      improvements:
        missingKeywords.length > 0
          ? [
              `Close and verify proof in: ${missingKeywords.slice(0, 3).join(", ")} to push ATS score past 90.`,
              "Quantify latency, accuracy, or recall metrics on every project bullet.",
            ]
          : ["Keep adding production deployment benchmarks and open-source PR links."],
      matchedKeywords: verifiedSkills.map((s) => s.name),
      missingKeywords: missingKeywords.slice(0, 4),
      linkedinRecommendations: [
        {
          section: "Headline",
          suggestion: `${snapshot.profile.degreeProgram} | Aspiring ${targetRole} · ${verifiedSkills
            .slice(0, 3)
            .map((s) => s.name)
            .join(" · ")}`,
          priority: "high",
        },
        {
          section: "Featured Projects",
          suggestion:
            completedProjects.length > 0
              ? `Pin ${completedProjects[0].title} architecture diagram and benchmark metrics in Featured.`
              : "Ship your first end-to-end project milestone and feature the repository README.",
          priority: "high",
        },
      ],
      selfIntroShort: `Hi, I'm ${snapshot.profile.displayName}, a ${snapshot.profile.degreeProgram} student focused on ${targetRole}. I've built ${
        completedProjects.length
      } production-oriented AI/ML project${completedProjects.length === 1 ? "" : "s"} using ${verifiedSkills
        .slice(0, 3)
        .map((s) => s.name)
        .join(", ")}.`,
      selfIntroPitch: `I'm ${snapshot.profile.displayName}, a ${snapshot.profile.currentSemester} ${snapshot.profile.degreeProgram} student targeting ${targetRole} internships. ${
        completedProjects.length > 0
          ? `Recently I shipped ${completedProjects.map((p) => p.title).join(" and ")}, focusing on measurable evaluation, clean APIs, and reproducible pipelines.`
          : "I'm actively building end-to-end ML and RAG projects backed by automated evaluation benchmarks."
      } I'm excited to bring disciplined engineering and rapid iteration to your team.`,
    };
  };

  const prompt = `Generate a high-signal resume profile, ATS analysis, LinkedIn recommendations, and self-introductions for targetRole "${targetRole}". Return ONLY JSON matching { headline, professionalSummary, atsScore, strengths, improvements, matchedKeywords, missingKeywords, linkedinRecommendations: [{ section, suggestion, priority: "high"|"medium" }], selfIntroShort, selfIntroPitch }. Context: ${summarizeSnapshotForPrompt(
    snapshot
  )}`;

  return runStructuredGemini(prompt, ResumeAnalysisSchema, fallback);
}

// 7. match_opportunities()
export async function match_opportunities(
  snapshot: CareerOSWorkspaceSnapshot,
  opportunities: OpportunityRecord[]
) {
  const fallback = (): z.infer<typeof OpportunityMatchOutputSchema> => {
    const skillByName = new Map(snapshot.skills.map((s) => [s.name.toLowerCase(), s.proficiency]));

    return {
      matches: opportunities.map((opp) => {
        const scores = opp.requiredSkills.map((req) => skillByName.get(req.toLowerCase()) ?? 35);
        const avg = scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 60;
        const completedBonus = snapshot.projects.filter((p) => p.status !== "idea").length * 4;
        const matchScore = Math.min(97, Math.max(48, Math.round(avg + completedBonus)));
        const eligibilityStatus: "eligible" | "stretch" | "needs_prep" =
          matchScore >= 72 ? "eligible" : matchScore >= 58 ? "stretch" : "needs_prep";

        return {
          opportunityId: opp.id,
          matchScore,
          eligibilityStatus,
          matchReason: `Aligns with ${opp.requiredSkills.slice(0, 2).join(" & ")} (${matchScore}% profile alignment for ${
            snapshot.activeGoal?.targetRole ?? "AI Engineer"
          }).`,
        };
      }),
    };
  };

  const prompt = `Score how well these opportunities match the student. Return ONLY JSON { matches: [{ opportunityId, matchScore, eligibilityStatus: "eligible"|"stretch"|"needs_prep", matchReason }] }. Student: ${summarizeSnapshotForPrompt(
    snapshot
  )}. Opportunities: ${JSON.stringify(
    opportunities.map((o) => ({ id: o.id, title: o.title, requiredSkills: o.requiredSkills }))
  )}`;

  return runStructuredGemini(prompt, OpportunityMatchOutputSchema, fallback);
}

// 8. analyze_job_description()
export async function analyze_job_description(
  snapshot: CareerOSWorkspaceSnapshot,
  input: { listing?: JobListingRecord; customText?: string }
) {
  const fallback = (): z.infer<typeof JobDescriptionAnalysisSchema> => {
    const skillMap = new Map(snapshot.skills.map((s) => [s.name.toLowerCase(), s]));
    if (input.listing) {
      const allReqs = [...input.listing.requiredSkills, ...input.listing.preferredSkills];
      const matched: string[] = [];
      const missing: string[] = [];
      let total = 0;

      for (const req of input.listing.requiredSkills) {
        const found = skillMap.get(req.toLowerCase());
        if (found && found.proficiency >= 58) {
          matched.push(req);
          total += found.proficiency;
        } else {
          missing.push(req);
          total += found?.proficiency ?? 30;
        }
      }

      const base = input.listing.requiredSkills.length > 0 ? total / input.listing.requiredSkills.length : 65;
      const projectBonus = Math.min(14, snapshot.projects.filter((p) => p.status === "completed" || p.status === "showcased").length * 6);
      const matchScore = Math.min(96, Math.max(45, Math.round(base + projectBonus)));
      const matchedPreferred = input.listing.preferredSkills.filter((s) => {
        const found = skillMap.get(s.toLowerCase());
        return found && found.proficiency >= 55;
      });

      return {
        roleTitle: `${input.listing.title} — ${input.listing.company}`,
        matchScore,
        eligibilityFit:
          missing.length === 0
            ? "Strong Eligible Match — meets all core technical requirements."
            : `Eligible / Competitive — close ${missing.join(", ")} to maximize interview conversion.`,
        matchedSkills: Array.from(new Set([...matched, ...matchedPreferred])),
        missingSkills: missing.length > 0 ? missing : allReqs.filter((r) => !matched.includes(r)).slice(0, 2),
        tailoringTips: [
          `Lead your resume summary with ${matched.slice(0, 2).join(" & ") || "Python"} outcomes from your top project.`,
          missing.length > 0
            ? `Ship proof for ${missing[0]} before submitting to close the primary screening gap.`
            : "Highlight latency, accuracy, and evaluation metrics in your top two project bullets.",
        ],
      };
    }

    const text = (input.customText ?? "").toLowerCase();
    const matched = snapshot.skills
      .filter((s) => text.includes(s.name.toLowerCase()) || text.includes(s.slug.split("-")[0]))
      .map((s) => s.name);
    const missing = snapshot.skills
      .filter((s) => !matched.includes(s.name) && s.gap > 15)
      .slice(0, 3)
      .map((s) => s.name);
    const matchScore = Math.min(92, Math.max(52, 58 + matched.length * 7));

    return {
      roleTitle: "Custom Analyzed Job Description",
      matchScore,
      eligibilityFit:
        matchScore >= 75
          ? "Strong alignment with your current AI/CS technical profile."
          : "Moderate fit — tailor your project bullets and close top missing keywords.",
      matchedSkills: matched.length > 0 ? matched : ["Python", "Machine Learning"],
      missingSkills: missing,
      tailoringTips: [
        "Mirror exact terminology from the job description in your resume technical skills block.",
        "Attach live repository / benchmark metrics demonstrating real-world execution.",
      ],
    };
  };

  const prompt = `Analyze how well this student fits the job description. Return ONLY JSON: { roleTitle, matchScore, eligibilityFit, matchedSkills, missingSkills, tailoringTips }. Student: ${summarizeSnapshotForPrompt(
    snapshot
  )}. Job: ${JSON.stringify(input.listing ?? { customText: input.customText })}`;

  return runStructuredGemini(prompt, JobDescriptionAnalysisSchema, fallback);
}

// 9. generate_interview_questions()
export async function generate_interview_questions(
  snapshot: CareerOSWorkspaceSnapshot,
  targetRole: string
) {
  const fallback = (): z.infer<typeof InterviewQuestionsSchema> => {
    const topProject = snapshot.projects[0]?.title ?? "your flagship AI project";
    const gapSkill = snapshot.skills.sort((a, b) => b.gap - a.gap)[0]?.name ?? "AI Evaluation & Evals";

    return {
      targetRole,
      questions: [
        {
          category: "project_deep_dive",
          question: `Walk me through the architecture of ${topProject}. What trade-offs did you make between latency, cost, and accuracy?`,
          whyAsked: "Verifies real engineering ownership vs surface-level tutorial usage.",
          idealSignals: [
            "Explains retrieval/model architecture step-by-step",
            "Quotes concrete latency, recall, or accuracy numbers",
            "Identifies failure modes and deterministic fallbacks",
          ],
          sampleOutline:
            "Context -> Pipeline architecture -> Bottleneck encountered -> Concrete metric improvement -> What you'd upgrade next.",
        },
        {
          category: "technical",
          question: `How do you design an automated evaluation suite for ${gapSkill} so regressions are caught before deployment?`,
          whyAsked: "Tests production AI quality discipline beyond prompt tweaking.",
          idealSignals: [
            "Separates retrieval metrics from generation faithfulness",
            "Defines golden test sets and schema validation",
            "Discusses CI gating and deterministic fallback handling",
          ],
          sampleOutline:
            "Golden dataset curation -> Metric definitions -> Automated assertion checks -> Regression threshold in CI.",
        },
        {
          category: "system_design",
          question: `Design a multi-tenant AI career assistant API serving 5,000 concurrent students with strict latency and cost ceilings.`,
          whyAsked: "Assesses backend system design and LLM resilience.",
          idealSignals: [
            "Caching, rate limiting, and timeout budgets",
            "Graceful fallback model or deterministic cache",
            "Row-level data isolation and async audit logging",
          ],
          sampleOutline:
            "Traffic profile -> API gateway & auth -> Context retrieval + semantic cache -> Timeout & fallback path -> Telemetry.",
        },
        {
          category: "behavioral",
          question: `Tell me about a time a model or system behaved unexpectedly right before a deadline. How did you diagnose and stabilize it?`,
          whyAsked: "Evaluates debugging discipline and ownership under pressure.",
          idealSignals: [
            "Reproduced issue systematically with logs/data",
            "Isolated root cause rather than guessing",
            "Added automated guardrails afterward",
          ],
          sampleOutline: "Situation -> Diagnostic steps -> Fix -> Preventive safeguard added.",
        },
      ],
    };
  };

  const prompt = `Generate 4 tailored interview preparation questions for role "${targetRole}" grounded in this student's actual projects and skill gaps. Return ONLY JSON: { "targetRole": string, "questions": [{ "category": "technical"|"system_design"|"behavioral"|"project_deep_dive", "question": string, "whyAsked": string, "idealSignals": string[], "sampleOutline": "concise single string outline" }] }. Context: ${summarizeSnapshotForPrompt(
    snapshot
  )}`;

  return runStructuredGemini(prompt, InterviewQuestionsSchema, fallback);
}

// 10. career_agent()
export async function career_agent(
  snapshot: CareerOSWorkspaceSnapshot,
  userMessage: string
) {
  const fallback = (): z.infer<typeof CareerAgentResponseSchema> => {
    const lower = userMessage.toLowerCase();
    const goalRole = snapshot.activeGoal?.targetRole ?? "AI Engineer";
    const topGaps = snapshot.skills
      .filter((s) => s.gap > 0)
      .sort((a, b) => b.gap - a.gap);
    const activeProject = snapshot.projects.find((p) => p.status === "in_progress") ?? snapshot.projects[0];
    const nextProjectMilestone = activeProject?.milestones.find((m) => !m.completed);
    const pendingMission = snapshot.learningMissions.find((m) => m.status !== "completed");

    // Case 1: Student reports completing a project or milestone
    if (/complete|finish|shipped|done|milestone|project/.test(lower) && activeProject && nextProjectMilestone) {
      return {
        reply: `I see your active project **${activeProject.title}** currently has **${activeProject.milestones.filter((m) => m.completed).length}/${activeProject.milestones.length}** milestones done, with **"${nextProjectMilestone.title}"** remaining.\n\nIf you approve the action below, I will:\n1. Mark **"${nextProjectMilestone.title}"** complete in Build & Showcase.\n2. Verify the project's demonstrated skills (${activeProject.skills.map((s) => s.skillName).join(", ")}).\n3. Recalculate your skill gaps, unlock your next 90-day roadmap phase, refresh your ATS resume, and update internship match scores.`,
        proposedActions: [
          {
            actionType: "complete_project_milestone",
            label: `Complete "${nextProjectMilestone.title}"`,
            description: `Marks milestone done on ${activeProject.title} and triggers full cross-module intelligence cascade.`,
            payload: { projectId: activeProject.id, milestoneId: nextProjectMilestone.id },
          },
          {
            actionType: "generate_resume",
            label: "Refresh ATS Resume After Update",
            description: "Syncs Professional Identity summary and ATS score with your latest verified skills.",
            payload: { targetRole: goalRole },
          },
        ],
      };
    }

    // Case 2: Student asks about becoming an AI Engineer / switching goal / roadmap / what to do next
    if (/become|switch|goal|roadmap|plan|next|engineer|gap/.test(lower)) {
      const requestedAi = /ai engineer/.test(lower);
      const targetMention = requestedAi ? "AI Engineer" : goalRole;
      const gapSummary = topGaps
        .slice(0, 3)
        .map((g) => `- **${g.name}**: ${g.proficiency}% → target ${g.targetProficiency}% (gap **-${g.gap} pts**)`)
        .join("\n");

      return {
        reply: `Here is your live **${targetMention}** diagnostic for **${snapshot.profile.displayName}** (${snapshot.profile.degreeProgram}):\n\n- **Overall Readiness:** ${snapshot.progress.overallReadinessScore}%\n- **Top Priority Skill Gaps:**\n${gapSummary || "- All core targets on track!"}\n- **Recommended Sequence:**\n  1. Close **${topGaps[0]?.name ?? "AI Evaluation & Evals"}** by ${nextProjectMilestone ? `completing "${nextProjectMilestone.title}" in ${activeProject?.title}` : "shipping a benchmarked AI project"}.\n  2. Execute **${pendingMission?.missionTitle ?? "focused learning missions"}** in Learn & Upskill.\n  3. Sync your verified metrics into your **${targetMention}** resume and apply to top matched roles.\n\nApprove any action below to execute it directly across CareerOS:`,
        proposedActions: [
          ...(nextProjectMilestone && activeProject
            ? [
                {
                  actionType: "complete_project_milestone" as const,
                  label: `Complete Next Project Milestone`,
                  description: `Finish "${nextProjectMilestone.title}" on ${activeProject.title} and upgrade verified skills.`,
                  payload: { projectId: activeProject.id, milestoneId: nextProjectMilestone.id },
                },
              ]
            : [
                {
                  actionType: "generate_project" as const,
                  label: `Generate New ${targetMention} Project`,
                  description: `Creates a tailored practical build targeting ${topGaps[0]?.name ?? "AI Evals"}.`,
                  payload: { difficulty: "intermediate" },
                },
              ]),
          ...(pendingMission
            ? [
                {
                  actionType: "complete_learning_mission" as const,
                  label: `Complete Learning Mission`,
                  description: `Completes "${pendingMission.missionTitle}" (+${pendingMission.xpEarned || 120} XP) and lifts ${pendingMission.skillName}.`,
                  payload: { missionId: pendingMission.id },
                },
              ]
            : [
                {
                  actionType: "create_learning_mission" as const,
                  label: "Generate Gap Learning Missions",
                  description: "Creates fresh daily missions targeting your steepest skill gaps.",
                  payload: {},
                },
              ]),
          {
            actionType: "regenerate_roadmap" as const,
            label: "Adapt 90-Day Roadmap",
            description: `Recalibrates 30/60/90 milestones around your latest ${targetMention} skill gaps.`,
            payload: { horizonDays: 90 },
          },
        ],
      };
    }

    // Case 3: Resume, internships, jobs, opportunities
    if (/resume|cv|linkedin|job|internship|opportunit|hackathon|interview/.test(lower)) {
      const topJob = [...snapshot.jobs].sort((a, b) => b.matchScore - a.matchScore)[0];
      const topOpp = [...snapshot.opportunities].sort((a, b) => b.match.matchScore - a.match.matchScore)[0];

      return {
        reply: `Based on your current **${snapshot.progress.overallReadinessScore}%** readiness:\n\n- **Resume ATS Score:** ${snapshot.resume?.atsScore ?? 0}/100 (${snapshot.resume?.analysisFeedback.missingKeywords.slice(0, 3).join(", ") || "well aligned"})\n- **Top Job Match:** ${topJob ? `${topJob.title} at ${topJob.company} (**${topJob.matchScore}% match**)` : "Browse Internships & Jobs"}\n- **Top Opportunity:** ${topOpp ? `${topOpp.title} (**${topOpp.match.matchScore}% fit**)` : "Browse Opportunities"}\n\nYou can regenerate your ATS resume with live project metrics or track your top role directly below:`,
        proposedActions: [
          {
            actionType: "generate_resume",
            label: "Regenerate & Calibrate Resume",
            description: "Updates headline, bullets, ATS score, and 90s pitch from live profile state.",
            payload: { targetRole: goalRole },
          },
          ...(topJob
            ? [
                {
                  actionType: "track_job_application" as const,
                  label: `Track "${topJob.title}"`,
                  description: `Adds ${topJob.company} to your active tailoring pipeline.`,
                  payload: { jobListingId: topJob.id, status: "tailoring" },
                },
              ]
            : []),
          ...(topOpp
            ? [
                {
                  actionType: "apply_opportunity" as const,
                  label: `Save "${topOpp.title.slice(0, 34)}..."`,
                  description: "Bookmarks this top-matched opportunity in your tracker.",
                  payload: { opportunityId: topOpp.id, bookmarkStatus: "saved" },
                },
              ]
            : []),
        ],
      };
    }

    // Default holistic contextual answer
    return {
      reply: `I'm looking across all 8 CareerOS modules for **${snapshot.profile.displayName}** (**${goalRole}**, **${snapshot.progress.overallReadinessScore}% readiness**):\n\n- **Next Best Action:** ${snapshot.progress.nextBestAction.title} — ${snapshot.progress.nextBestAction.reason}\n- **Top Gap:** ${topGaps[0] ? `${topGaps[0].name} (${topGaps[0].proficiency}/${topGaps[0].targetProficiency})` : "None"}\n- **Active Project:** ${activeProject ? `${activeProject.title} (${activeProject.milestones.filter((m) => m.completed).length}/${activeProject.milestones.length} milestones)` : "None yet"}\n\nTell me what you just accomplished (e.g., *"I completed my ML project milestone"*) or pick an action below to execute across your CareerOS workspace:`,
      proposedActions: [
        ...(nextProjectMilestone && activeProject
          ? [
              {
                actionType: "complete_project_milestone" as const,
                label: `Complete "${nextProjectMilestone.title}"`,
                description: "Executes the next milestone and triggers cross-module skill & roadmap updates.",
                payload: { projectId: activeProject.id, milestoneId: nextProjectMilestone.id },
              },
            ]
          : []),
        {
          actionType: "generate_project",
          label: "Generate New AI Project Idea",
          description: "Creates a new project blueprint targeting your top remaining skill gap.",
          payload: { difficulty: "intermediate" },
        },
        {
          actionType: "generate_resume",
          label: "Sync Resume & LinkedIn Tips",
          description: "Recomputes your resume and ATS analysis from live CareerOS achievements.",
          payload: { targetRole: goalRole },
        },
      ],
    };
  };

  const prompt = `You are CareerOS AI Career Agent, an intelligent operating system assistant connected to all 8 modules of a student's workspace.
Use ONLY the factual student context below. Never invent unverified live job vacancies or fabricate past completions.
If the student has not completed onboarding yet, guide them to /discover first rather than inventing skills.
If appropriate, propose 1-3 concrete executable actions using exact IDs from Student Context that the user can approve with one click.
Available actionTypes and payload shapes:
- complete_project_milestone: { projectId: string, milestoneId: string }
- complete_learning_mission: { missionId: string }
- generate_project: { difficulty?: "beginner"|"intermediate"|"advanced", focusSkill?: string }
- create_learning_mission: {}
- select_career_path: { careerPathSlug: string }
- regenerate_roadmap: { horizonDays: 30|60|90 }
- generate_resume: { targetRole?: string }
- apply_opportunity: { opportunityId: string, bookmarkStatus: "saved"|"applied" }
- track_job_application: { jobListingId: string, status: "saved"|"tailoring"|"applied" }

Return ONLY valid JSON: { "reply": string, "proposedActions": [{ "actionType": ..., "label": string, "description": string, "payload": object }] }.

Student Context:
${summarizeSnapshotForPrompt(snapshot)}

Recent Conversation:
${JSON.stringify(snapshot.conversation.messages.slice(-4).map((m) => ({ role: m.role, content: m.content })))}

Student Message: ${userMessage}`;

  return runStructuredGemini(prompt, CareerAgentResponseSchema, fallback);
}
