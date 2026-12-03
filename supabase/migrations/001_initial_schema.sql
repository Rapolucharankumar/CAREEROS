-- CareerOS Initial Database Schema & Row Level Security Policies
-- Compatible with Supabase PostgreSQL (Auth + RLS)

create extension if not exists "pgcrypto";

-- Shared updated_at trigger helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. users
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  full_name text not null,
  avatar_url text,
  auth_provider text not null default 'supabase',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. career_paths (catalog of target career paths)
create table if not exists public.career_paths (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  domain text not null,
  description text not null,
  median_entry_salary text not null,
  demand_outlook text not null,
  required_skills jsonb not null default '[]'::jsonb,
  core_responsibilities text[] not null default '{}',
  is_system boolean not null default true,
  created_at timestamptz not null default now()
);

-- 3. career_goals
create table if not exists public.career_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  career_path_id uuid references public.career_paths(id) on delete set null,
  target_role text not null,
  target_timeline_days integer not null default 90 check (target_timeline_days in (30, 60, 90, 180)),
  fit_score integer not null default 0 check (fit_score between 0 and 100),
  suitability_summary text not null default '',
  status text not null default 'active' check (status in ('active', 'exploring', 'paused')),
  selected_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. student_profiles
create table if not exists public.student_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique not null references public.users(id) on delete cascade,
  display_name text not null,
  education_level text not null,
  degree_program text not null,
  institution text not null default '',
  graduation_year integer not null default 2027,
  current_semester text not null default 'Semester 6',
  location text not null default 'Remote / Hybrid',
  bio text not null default '',
  interests text[] not null default '{}',
  employment_preferences jsonb not null default '{"targetRoles":[],"workMode":"hybrid","preferredLocations":[],"availability":"Summer 2027"}'::jsonb,
  certifications jsonb not null default '[]'::jsonb,
  onboarding_completed boolean not null default false,
  active_career_goal_id uuid references public.career_goals(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. skills
create table if not exists public.skills (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  category text not null,
  description text not null default '',
  created_at timestamptz not null default now()
);

-- 6. student_skills
create table if not exists public.student_skills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  skill_id uuid not null references public.skills(id) on delete cascade,
  proficiency integer not null default 0 check (proficiency between 0 and 100),
  target_proficiency integer not null default 80 check (target_proficiency between 0 and 100),
  confidence_source text not null default 'self_assessed' check (confidence_source in ('self_assessed', 'project_verified', 'learning_verified', 'ai_calibrated')),
  evidence_count integer not null default 0,
  last_verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, skill_id)
);

-- 7. career_roadmaps
create table if not exists public.career_roadmaps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  career_goal_id uuid not null references public.career_goals(id) on delete cascade,
  title text not null,
  summary text not null default '',
  horizon_days integer not null default 90 check (horizon_days in (30, 60, 90)),
  status text not null default 'active' check (status in ('active', 'archived')),
  ai_adaptation_note text not null default '',
  completion_pct integer not null default 0 check (completion_pct between 0 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 8. roadmap_milestones
create table if not exists public.roadmap_milestones (
  id uuid primary key default gen_random_uuid(),
  roadmap_id uuid not null references public.career_roadmaps(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  phase_day integer not null check (phase_day in (30, 60, 90)),
  week_number integer not null default 1 check (week_number between 1 and 12),
  title text not null,
  description text not null default '',
  skill_targets text[] not null default '{}',
  weekly_tasks jsonb not null default '[]'::jsonb,
  status text not null default 'active' check (status in ('locked', 'active', 'completed')),
  order_index integer not null default 0,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 9. learning_resources
create table if not exists public.learning_resources (
  id uuid primary key default gen_random_uuid(),
  skill_id uuid references public.skills(id) on delete set null,
  title text not null,
  provider text not null,
  resource_type text not null check (resource_type in ('course', 'documentation', 'mission', 'video', 'lab')),
  difficulty text not null check (difficulty in ('beginner', 'intermediate', 'advanced')),
  estimated_hours numeric(5,1) not null default 4.0,
  url text not null default '',
  is_demo boolean not null default true,
  created_at timestamptz not null default now()
);

-- 10. learning_progress
create table if not exists public.learning_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  resource_id uuid references public.learning_resources(id) on delete set null,
  skill_id uuid references public.skills(id) on delete set null,
  mission_title text not null,
  mission_type text not null default 'daily_mission' check (mission_type in ('daily_mission', 'learning_path')),
  status text not null default 'not_started' check (status in ('not_started', 'in_progress', 'completed')),
  progress_pct integer not null default 0 check (progress_pct between 0 and 100),
  xp_earned integer not null default 0,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 11. projects
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  career_goal_id uuid references public.career_goals(id) on delete set null,
  title text not null,
  tagline text not null default '',
  description text not null default '',
  difficulty text not null default 'intermediate' check (difficulty in ('beginner', 'intermediate', 'advanced')),
  objectives text[] not null default '{}',
  tech_stack text[] not null default '{}',
  milestones jsonb not null default '[]'::jsonb,
  status text not null default 'in_progress' check (status in ('idea', 'in_progress', 'completed', 'showcased')),
  repo_url text not null default '',
  demo_url text not null default '',
  impact_summary text not null default '',
  is_featured boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 12. project_skills
create table if not exists public.project_skills (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  skill_id uuid not null references public.skills(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  proficiency_boost integer not null default 12 check (proficiency_boost between 1 and 50),
  demonstrated boolean not null default false,
  created_at timestamptz not null default now(),
  unique (project_id, skill_id)
);

-- 13. achievements
create table if not exists public.achievements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  title text not null,
  description text not null,
  category text not null check (category in ('onboarding', 'learning', 'project', 'roadmap', 'opportunity', 'identity')),
  badge_code text not null,
  source_module text not null,
  source_entity_id text,
  awarded_at timestamptz not null default now()
);

-- 14. opportunities
create table if not exists public.opportunities (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  organizer text not null,
  category text not null check (category in ('hackathon', 'competition', 'workshop', 'event', 'challenge')),
  description text not null,
  eligibility text not null,
  required_skills text[] not null default '{}',
  deadline text not null,
  prize_or_benefit text not null,
  application_url text not null default '',
  source_type text not null default 'demo_sample' check (source_type in ('demo_sample', 'verified_program')),
  location_mode text not null default 'Online',
  created_at timestamptz not null default now()
);

-- 15. opportunity_matches
create table if not exists public.opportunity_matches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  match_score integer not null default 0 check (match_score between 0 and 100),
  eligibility_status text not null default 'eligible' check (eligibility_status in ('eligible', 'stretch', 'needs_prep')),
  match_reason text not null default '',
  bookmark_status text not null default 'recommended' check (bookmark_status in ('recommended', 'saved', 'applied')),
  updated_at timestamptz not null default now(),
  unique (user_id, opportunity_id)
);

-- 16. resumes
create table if not exists public.resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  version_label text not null default 'Primary AI Engineer Resume',
  target_role text not null,
  headline text not null default '',
  professional_summary text not null default '',
  resume_sections jsonb not null default '{}'::jsonb,
  ats_score integer not null default 0 check (ats_score between 0 and 100),
  analysis_feedback jsonb not null default '{}'::jsonb,
  linkedin_recommendations jsonb not null default '[]'::jsonb,
  self_intro_short text not null default '',
  self_intro_pitch text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 17. job_listings
create table if not exists public.job_listings (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  company text not null,
  listing_type text not null check (listing_type in ('internship', 'full_time', 'fellowship')),
  location text not null,
  work_mode text not null default 'Hybrid',
  compensation_label text not null default '',
  required_skills text[] not null default '{}',
  preferred_skills text[] not null default '{}',
  eligibility_criteria text not null default '',
  description text not null,
  source_type text not null default 'demo_listing' check (source_type in ('demo_listing')),
  posted_label text not null default 'Sample Demo Listing',
  created_at timestamptz not null default now()
);

-- 18. job_applications
create table if not exists public.job_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  job_listing_id uuid not null references public.job_listings(id) on delete cascade,
  match_score integer not null default 0 check (match_score between 0 and 100),
  eligibility_fit text not null default '',
  missing_skills text[] not null default '{}',
  status text not null default 'saved' check (status in ('saved', 'tailoring', 'applied', 'interviewing', 'offer', 'archived')),
  notes text not null default '',
  tailored_resume_id uuid references public.resumes(id) on delete set null,
  applied_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (user_id, job_listing_id)
);

-- 19. interview_sessions
create table if not exists public.interview_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  job_listing_id uuid references public.job_listings(id) on delete set null,
  target_role text not null,
  questions jsonb not null default '[]'::jsonb,
  practice_notes text not null default '',
  readiness_rating integer not null default 0 check (readiness_rating between 0 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 20. ai_conversations
create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  title text not null default 'Career Intelligence Thread',
  messages jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 21. ai_actions
create table if not exists public.ai_actions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  conversation_id uuid references public.ai_conversations(id) on delete set null,
  action_type text not null,
  action_label text not null,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'proposed' check (status in ('proposed', 'approved', 'executed', 'rejected')),
  execution_summary text not null default '',
  cascade_effects jsonb not null default '[]'::jsonb,
  executed_at timestamptz,
  created_at timestamptz not null default now()
);

-- 22. career_progress
create table if not exists public.career_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique not null references public.users(id) on delete cascade,
  overall_readiness_score integer not null default 0 check (overall_readiness_score between 0 and 100),
  skill_coverage_pct integer not null default 0 check (skill_coverage_pct between 0 and 100),
  roadmap_completion_pct integer not null default 0 check (roadmap_completion_pct between 0 and 100),
  portfolio_strength_pct integer not null default 0 check (portfolio_strength_pct between 0 and 100),
  identity_strength_pct integer not null default 0 check (identity_strength_pct between 0 and 100),
  opportunity_momentum_pct integer not null default 0 check (opportunity_momentum_pct between 0 and 100),
  next_best_action jsonb not null default '{}'::jsonb,
  intelligence_events jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- Indexes for query performance
create index if not exists idx_career_goals_user_id on public.career_goals(user_id);
create index if not exists idx_student_skills_user_id on public.student_skills(user_id);
create index if not exists idx_career_roadmaps_user_id on public.career_roadmaps(user_id);
create index if not exists idx_roadmap_milestones_roadmap_id on public.roadmap_milestones(roadmap_id);
create index if not exists idx_learning_progress_user_id on public.learning_progress(user_id);
create index if not exists idx_projects_user_id on public.projects(user_id);
create index if not exists idx_achievements_user_id on public.achievements(user_id);
create index if not exists idx_opportunity_matches_user_id on public.opportunity_matches(user_id);
create index if not exists idx_resumes_user_id on public.resumes(user_id);
create index if not exists idx_job_applications_user_id on public.job_applications(user_id);
create index if not exists idx_interview_sessions_user_id on public.interview_sessions(user_id);
create index if not exists idx_ai_conversations_user_id on public.ai_conversations(user_id);
create index if not exists idx_ai_actions_user_id on public.ai_actions(user_id);

-- Updated_at triggers
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'users','career_goals','student_profiles','student_skills',
    'career_roadmaps','roadmap_milestones','learning_progress','projects',
    'opportunity_matches','resumes','job_applications','interview_sessions',
    'ai_conversations','career_progress'
  ]
  loop
    execute format('drop trigger if exists trg_%s_updated_at on public.%I', tbl, tbl);
    execute format('create trigger trg_%s_updated_at before update on public.%I for each row execute function public.set_updated_at()', tbl, tbl);
  end loop;
end $$;

-- Row Level Security (RLS)
alter table public.users enable row level security;
alter table public.student_profiles enable row level security;
alter table public.career_goals enable row level security;
alter table public.career_paths enable row level security;
alter table public.skills enable row level security;
alter table public.student_skills enable row level security;
alter table public.career_roadmaps enable row level security;
alter table public.roadmap_milestones enable row level security;
alter table public.learning_resources enable row level security;
alter table public.learning_progress enable row level security;
alter table public.projects enable row level security;
alter table public.project_skills enable row level security;
alter table public.achievements enable row level security;
alter table public.opportunities enable row level security;
alter table public.opportunity_matches enable row level security;
alter table public.resumes enable row level security;
alter table public.job_listings enable row level security;
alter table public.job_applications enable row level security;
alter table public.interview_sessions enable row level security;
alter table public.ai_conversations enable row level security;
alter table public.ai_actions enable row level security;
alter table public.career_progress enable row level security;

-- Catalog tables readable by all authenticated users
create policy "Catalog career_paths readable" on public.career_paths for select using (true);
create policy "Catalog skills readable" on public.skills for select using (true);
create policy "Catalog learning_resources readable" on public.learning_resources for select using (true);
create policy "Catalog opportunities readable" on public.opportunities for select using (true);
create policy "Catalog job_listings readable" on public.job_listings for select using (true);

-- User-owned tables strictly scoped to auth.uid()
create policy "Users manage own user row" on public.users for all using (auth.uid() = id) with check (auth.uid() = id);
create policy "Users manage own profile" on public.student_profiles for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own career_goals" on public.career_goals for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own student_skills" on public.student_skills for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own roadmaps" on public.career_roadmaps for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own milestones" on public.roadmap_milestones for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own learning_progress" on public.learning_progress for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own projects" on public.projects for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own project_skills" on public.project_skills for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own achievements" on public.achievements for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own opportunity_matches" on public.opportunity_matches for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own resumes" on public.resumes for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own job_applications" on public.job_applications for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own interview_sessions" on public.interview_sessions for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own ai_conversations" on public.ai_conversations for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own ai_actions" on public.ai_actions for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own career_progress" on public.career_progress for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
