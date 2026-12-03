export type PersistenceMode = "supabase" | "demo_local";

export type AIEngineMode = "gemini" | "fallback";

export interface PublicJobPortal {
  id: string;
  name: string;
  url: string;
  focus: string;
  description: string;
}

export interface UserRecord {
  id: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  authProvider: "local" | "supabase";
  createdAt: string;
  updatedAt: string;
}

export interface EmploymentPreferences {
  targetRoles: string[];
  workMode: "remote" | "hybrid" | "onsite";
  preferredLocations: string[];
  availability: string;
}

export interface CertificationItem {
  id: string;
  title: string;
  issuer: string;
  year: string;
}

export interface StudentProfileRecord {
  id: string;
  userId: string;
  displayName: string;
  educationLevel: string;
  degreeProgram: string;
  institution: string;
  graduationYear: number;
  currentSemester: string;
  location: string;
  bio: string;
  interests: string[];
  employmentPreferences: EmploymentPreferences;
  certifications: CertificationItem[];
  onboardingCompleted: boolean;
  activeCareerGoalId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CareerPathSkillRequirement {
  skillSlug: string;
  skillName: string;
  category: string;
  targetProficiency: number;
  weight: number;
}

export interface CareerPathRecord {
  id: string;
  slug: string;
  title: string;
  domain: string;
  description: string;
  medianEntrySalary: string;
  demandOutlook: string;
  requiredSkills: CareerPathSkillRequirement[];
  coreResponsibilities: string[];
  isSystem: boolean;
  createdAt: string;
}

export interface CareerGoalRecord {
  id: string;
  userId: string;
  careerPathId: string | null;
  targetRole: string;
  targetTimelineDays: 30 | 60 | 90 | 180;
  fitScore: number;
  suitabilitySummary: string;
  status: "active" | "exploring" | "paused";
  selectedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface SkillRecord {
  id: string;
  slug: string;
  name: string;
  category: string;
  description: string;
  createdAt: string;
}

export interface StudentSkillRecord {
  id: string;
  userId: string;
  skillId: string;
  proficiency: number;
  targetProficiency: number;
  confidenceSource: "self_assessed" | "project_verified" | "learning_verified" | "ai_calibrated";
  evidenceCount: number;
  lastVerifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CareerRoadmapRecord {
  id: string;
  userId: string;
  careerGoalId: string;
  title: string;
  summary: string;
  horizonDays: 30 | 60 | 90;
  status: "active" | "archived";
  aiAdaptationNote: string;
  completionPct: number;
  createdAt: string;
  updatedAt: string;
}

export interface RoadmapWeeklyTask {
  id: string;
  title: string;
  completed: boolean;
  moduleLink: string;
}

export interface RoadmapMilestoneRecord {
  id: string;
  roadmapId: string;
  userId: string;
  phaseDay: 30 | 60 | 90;
  weekNumber: number;
  title: string;
  description: string;
  skillTargets: string[];
  weeklyTasks: RoadmapWeeklyTask[];
  status: "locked" | "active" | "completed";
  orderIndex: number;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LearningResourceRecord {
  id: string;
  skillId: string | null;
  title: string;
  provider: string;
  resourceType: "course" | "documentation" | "mission" | "video" | "lab";
  difficulty: "beginner" | "intermediate" | "advanced";
  estimatedHours: number;
  url: string;
  isDemo: boolean;
  createdAt: string;
}

export interface LearningProgressRecord {
  id: string;
  userId: string;
  resourceId: string | null;
  skillId: string | null;
  missionTitle: string;
  missionType: "daily_mission" | "learning_path";
  status: "not_started" | "in_progress" | "completed";
  progressPct: number;
  xpEarned: number;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectMilestoneItem {
  id: string;
  title: string;
  completed: boolean;
}

export interface ProjectRecord {
  id: string;
  userId: string;
  careerGoalId: string | null;
  title: string;
  tagline: string;
  description: string;
  difficulty: "beginner" | "intermediate" | "advanced";
  objectives: string[];
  techStack: string[];
  milestones: ProjectMilestoneItem[];
  status: "idea" | "in_progress" | "completed" | "showcased";
  repoUrl: string;
  demoUrl: string;
  impactSummary: string;
  isFeatured: boolean;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectSkillRecord {
  id: string;
  projectId: string;
  skillId: string;
  userId: string;
  proficiencyBoost: number;
  demonstrated: boolean;
  createdAt: string;
}

export interface AchievementRecord {
  id: string;
  userId: string;
  title: string;
  description: string;
  category: "onboarding" | "learning" | "project" | "roadmap" | "opportunity" | "identity";
  badgeCode: string;
  sourceModule: string;
  sourceEntityId: string | null;
  awardedAt: string;
}

export interface OpportunityRecord {
  id: string;
  title: string;
  organizer: string;
  category: "hackathon" | "competition" | "workshop" | "event" | "challenge";
  description: string;
  eligibility: string;
  requiredSkills: string[];
  deadline: string;
  prizeOrBenefit: string;
  applicationUrl: string;
  sourceType: "demo_sample" | "verified_program";
  locationMode: string;
  createdAt: string;
}

export interface OpportunityMatchRecord {
  id: string;
  userId: string;
  opportunityId: string;
  matchScore: number;
  eligibilityStatus: "eligible" | "stretch" | "needs_prep";
  matchReason: string;
  bookmarkStatus: "recommended" | "saved" | "applied";
  updatedAt: string;
}

export interface ResumeProjectEntry {
  title: string;
  stack: string[];
  highlights: string[];
}

export interface ResumeSections {
  education: {
    degree: string;
    institution: string;
    graduationYear: number;
    highlights: string[];
  };
  technicalSkills: {
    group: string;
    items: string[];
  }[];
  projects: ResumeProjectEntry[];
  achievements: string[];
}

export interface ResumeAnalysisFeedback {
  strengths: string[];
  improvements: string[];
  keywordCoveragePct: number;
  matchedKeywords: string[];
  missingKeywords: string[];
}

export interface LinkedInRecommendation {
  section: string;
  suggestion: string;
  priority: "high" | "medium";
}

export interface ResumeRecord {
  id: string;
  userId: string;
  versionLabel: string;
  targetRole: string;
  headline: string;
  professionalSummary: string;
  resumeSections: ResumeSections;
  atsScore: number;
  analysisFeedback: ResumeAnalysisFeedback;
  linkedinRecommendations: LinkedInRecommendation[];
  selfIntroShort: string;
  selfIntroPitch: string;
  createdAt: string;
  updatedAt: string;
}

export interface JobListingRecord {
  id: string;
  title: string;
  company: string;
  listingType: "internship" | "full_time" | "fellowship";
  location: string;
  workMode: string;
  compensationLabel: string;
  requiredSkills: string[];
  preferredSkills: string[];
  eligibilityCriteria: string;
  description: string;
  sourceType: "demo_listing";
  postedLabel: string;
  externalUrl?: string;
  createdAt: string;
}

export interface JobApplicationRecord {
  id: string;
  userId: string;
  jobListingId: string;
  matchScore: number;
  eligibilityFit: string;
  missingSkills: string[];
  status: "saved" | "tailoring" | "applied" | "interviewing" | "offer" | "archived";
  notes: string;
  tailoredResumeId: string | null;
  appliedAt: string | null;
  updatedAt: string;
}

export interface InterviewQuestionItem {
  id: string;
  category: "technical" | "system_design" | "behavioral" | "project_deep_dive";
  question: string;
  whyAsked: string;
  idealSignals: string[];
  sampleOutline: string;
}

export interface InterviewSessionRecord {
  id: string;
  userId: string;
  jobListingId: string | null;
  targetRole: string;
  questions: InterviewQuestionItem[];
  practiceNotes: string;
  readinessRating: number;
  createdAt: string;
  updatedAt: string;
}

export interface AIProposedAction {
  id: string;
  actionType:
    | "complete_project_milestone"
    | "complete_learning_mission"
    | "generate_project"
    | "create_learning_mission"
    | "select_career_path"
    | "regenerate_roadmap"
    | "generate_resume"
    | "apply_opportunity"
    | "track_job_application";
  label: string;
  description: string;
  payload: Record<string, unknown>;
}

export interface AIChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  engineMode?: AIEngineMode;
  fallbackReason?: string;
  suggestedActions?: AIProposedAction[];
  executedActionIds?: string[];
}

export interface AIConversationRecord {
  id: string;
  userId: string;
  title: string;
  messages: AIChatMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface AIActionRecord {
  id: string;
  userId: string;
  conversationId: string | null;
  actionType: string;
  actionLabel: string;
  payload: Record<string, unknown>;
  status: "proposed" | "approved" | "executed" | "rejected";
  executionSummary: string;
  cascadeEffects: string[];
  executedAt: string | null;
  createdAt: string;
}

export interface NextBestAction {
  title: string;
  description: string;
  module: string;
  href: string;
  priority: "critical" | "high" | "medium";
  reason: string;
}

export interface IntelligenceEvent {
  id: string;
  timestamp: string;
  trigger: string;
  summary: string;
  modulesAffected: string[];
}

export interface CareerProgressRecord {
  id: string;
  userId: string;
  overallReadinessScore: number;
  skillCoveragePct: number;
  roadmapCompletionPct: number;
  portfolioStrengthPct: number;
  identityStrengthPct: number;
  opportunityMomentumPct: number;
  nextBestAction: NextBestAction;
  intelligenceEvents: IntelligenceEvent[];
  updatedAt: string;
}

// Normalized database container matching all 22 entities
export interface CareerOSDatabase {
  users: UserRecord[];
  student_profiles: StudentProfileRecord[];
  career_goals: CareerGoalRecord[];
  skills: SkillRecord[];
  student_skills: StudentSkillRecord[];
  career_paths: CareerPathRecord[];
  career_roadmaps: CareerRoadmapRecord[];
  roadmap_milestones: RoadmapMilestoneRecord[];
  learning_resources: LearningResourceRecord[];
  learning_progress: LearningProgressRecord[];
  projects: ProjectRecord[];
  project_skills: ProjectSkillRecord[];
  achievements: AchievementRecord[];
  opportunities: OpportunityRecord[];
  opportunity_matches: OpportunityMatchRecord[];
  resumes: ResumeRecord[];
  job_listings: JobListingRecord[];
  job_applications: JobApplicationRecord[];
  interview_sessions: InterviewSessionRecord[];
  ai_conversations: AIConversationRecord[];
  ai_actions: AIActionRecord[];
  career_progress: CareerProgressRecord[];
}

// Hydrated views returned to UI & Server Components
export interface HydratedSkill {
  id: string;
  skillId: string;
  slug: string;
  name: string;
  category: string;
  proficiency: number;
  targetProficiency: number;
  gap: number;
  status: "mastered" | "on_track" | "gap" | "critical_gap";
  confidenceSource: StudentSkillRecord["confidenceSource"];
  evidenceCount: number;
  lastVerifiedAt: string | null;
}

export interface HydratedProject extends ProjectRecord {
  skills: {
    skillId: string;
    skillName: string;
    proficiencyBoost: number;
    demonstrated: boolean;
  }[];
}

export interface HydratedOpportunity extends OpportunityRecord {
  match: OpportunityMatchRecord;
}

export interface HydratedJobListing extends JobListingRecord {
  matchScore: number;
  eligibilityFit: string;
  matchedSkills: string[];
  missingSkills: string[];
  application: JobApplicationRecord | null;
}

export interface HydratedLearningMission extends LearningProgressRecord {
  skillName: string;
  resourceTitle: string | null;
  resourceUrl: string | null;
  resourceProvider: string | null;
  estimatedHours: number | null;
}

export interface DemoJourneyStepStatus {
  step: number;
  title: string;
  module: string;
  href: string;
  completed: boolean;
  detail: string;
}

export interface CareerOSWorkspaceSnapshot {
  accessMode: "live" | "demo";
  user: UserRecord;
  profile: StudentProfileRecord;
  activeGoal: CareerGoalRecord | null;
  careerPaths: CareerPathRecord[];
  skills: HydratedSkill[];
  roadmap: CareerRoadmapRecord | null;
  milestones: RoadmapMilestoneRecord[];
  learningResources: LearningResourceRecord[];
  learningMissions: HydratedLearningMission[];
  projects: HydratedProject[];
  achievements: AchievementRecord[];
  opportunities: HydratedOpportunity[];
  resume: ResumeRecord | null;
  jobs: HydratedJobListing[];
  publicJobPortals: PublicJobPortal[];
  interviewSessions: InterviewSessionRecord[];
  conversation: AIConversationRecord;
  aiActions: AIActionRecord[];
  progress: CareerProgressRecord;
  demoJourney: DemoJourneyStepStatus[];
  runtimeStatus: {
    persistenceMode: PersistenceMode;
    aiMode: AIEngineMode;
    lastFallbackReason?: string;
    supabaseConfigured: boolean;
    geminiConfigured: boolean;
  };
}

export interface IntelligenceCascadeResult {
  message: string;
  cascadeSteps: string[];
  aiEngineUsed?: AIEngineMode;
  aiFallbackReason?: string;
  snapshot: CareerOSWorkspaceSnapshot;
}
