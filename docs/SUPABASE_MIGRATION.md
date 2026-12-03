# Supabase Database & Auth Migration Guide

CareerOS ships with a 22-table normalized PostgreSQL schema and Row Level Security (RLS) policy migration ready for Supabase.

## 1. Schema Coverage
`supabase/migrations/001_initial_schema.sql` provisions:
- `users`, `student_profiles`, `career_goals`, `career_paths`
- `skills`, `student_skills`
- `career_roadmaps`, `roadmap_milestones`
- `learning_resources`, `learning_progress`
- `projects`, `project_skills`, `achievements`
- `opportunities`, `opportunity_matches`
- `resumes`, `job_listings`, `job_applications`, `interview_sessions`
- `ai_conversations`, `ai_actions`, `career_progress`

All user-owned tables enforce `auth.uid() = user_id` (or `auth.uid() = id` on `users`), foreign-key cascades, check constraints, query indexes, and automatic `updated_at` triggers.

## 2. Switching from Local Demonstration Store to Supabase
When Supabase credentials are absent, `src/lib/db/repository.ts` automatically runs the persistent local JSON store (`data/careeros-db.json`, with `/tmp` fallback on read-only serverless environments).

To enable live Supabase PostgreSQL:
1. Create a Supabase project and run `supabase/migrations/001_initial_schema.sql` in the SQL Editor (or via `supabase db push`).
2. Populate `.env.local` from `.env.example`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `CAREEROS_PERSISTENCE_MODE=supabase`
3. Seed catalog tables (`career_paths`, `skills`, `learning_resources`, `opportunities`, `job_listings`) from `src/lib/db/seed.ts`.
4. Restart the Next.js server (`npm run dev` or redeploy on Vercel). Verify live status under `/settings` (`Persistence: Supabase PostgreSQL + RLS`).
