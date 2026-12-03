# CareerOS — AI-Powered Career Operating System

> **Transforming career confusion into career clarity through one unified intelligence ecosystem.**

CareerOS is an interconnected **Career Operating System** backed by **Supabase Authentication**, **Supabase PostgreSQL with Row Level Security (RLS)**, and **Google Gemini structured AI orchestration**. Every student action—completing onboarding, closing a learning mission, shipping a project milestone, or approving an AI Career Agent action—updates the student's real database state, recalculates skill gaps, adapts their 30/60/90-day roadmap, refreshes their ATS resume, and updates opportunity/job alignment.

---

## Security, Auth & Demo Mode Isolation

- **Authentication ([`/auth`](src/app/auth/page.tsx), [`/auth/callback`](src/app/auth/callback/route.ts), [`src/proxy.ts`](src/proxy.ts)):** Real Supabase Auth (`signInWithPassword`, `signUp` with email confirmation callback, `signOut`). Unauthenticated requests to app routes redirect to `/auth`, and unauthenticated API calls return HTTP `401`.
- **Clean New-User Defaults:** Newly authenticated users start with an honest empty workspace (`0%` readiness, zero fabricated skills, projects, achievements, or job history) until they complete onboarding in `/discover`.
- **Isolated Demo Mode ([`/api/demo`](src/app/api/demo/route.ts)):** Sample student data (*Alex*) is strictly isolated behind an explicit Demo Mode opt-in with a persistent banner and never mixes with real student accounts.

---

## Core Architecture: The Career Intelligence Loop

```mermaid
flowchart LR
    A[Authenticated Student Activity] --> B[Supabase RLS CRUD Update]
    B --> C[Real Skill Gap Reassessment]
    C --> D[30/60/90-Day Roadmap Adaptation]
    D --> E[Resume & ATS Recalibration]
    E --> F[Verified Programs & Tracked Job Fit]
    F --> G[AI Next-Best-Action & Event Log]
    G --> A
```

Every UI action, API endpoint, and AI Career Agent approval executes through [`career-intelligence.ts`](src/lib/services/career-intelligence.ts) and [`supabase-store.ts`](src/lib/db/supabase-store.ts).

---

## Eight Interconnected Modules

| # | Module | Route | Core Capabilities |
|---|---|---|---|
| 1 | **Discover** | `/discover` | Student onboarding, honest skill self-assessment, live Gemini career assessment, 4-role comparison |
| 2 | **My Roadmap** | `/roadmap` | Adaptive 30/60/90-day milestones, weekly tasks, AI adaptation rationale, automatic phase unlocking |
| 3 | **Learn & Upskill** | `/learn` | Skill gap matrix, learning verification tags, AI gap missions (`+8%` skill lift), official documentation links |
| 4 | **Build & Showcase** | `/build` | AI project generator, milestone verification, skill demonstration, repository links, project deletion |
| 5 | **Opportunities** | `/opportunities` | Verifiable public programs (Kaggle, GSoC, MLH, Devpost, ICPC, Hugging Face) with official portal links |
| 6 | **Professional Identity** | `/identity` | Live ATS resume builder, Markdown export, keyword diagnostics, LinkedIn playbook, 30s/90s pitches |
| 7 | **Internships & Jobs** | `/jobs` | Verified external career portals, user-added real job application tracker, custom JD fit analyzer, AI interview prep |
| 8 | **AI Career Agent** | `/agent` | Context-grounded assistant with per-message AI engine telemetry and 1-click **Approve & Execute** actions |

Plus **Executive Overview** (`/`) and **Settings** (`/settings`).

---

## Modular AI Orchestration

All 10 structured AI functions in [`src/lib/ai/gemini-service.ts`](src/lib/ai/gemini-service.ts) enforce Zod validation ([`src/lib/ai/schemas.ts`](src/lib/ai/schemas.ts)), timeout protection, transient model failover (`gemini-2.5-flash` → `gemini-3.5-flash-lite` → `gemini-3.5-flash`), and transparent fallback disclosure whenever deterministic fallback is used.

---

## Database Persistence (22 Normalized Tables)

[`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql) provisions all **22 tables** (`users`, `student_profiles`, `career_goals`, `skills`, `student_skills`, `career_paths`, `career_roadmaps`, `roadmap_milestones`, `learning_resources`, `learning_progress`, `projects`, `project_skills`, `achievements`, `opportunities`, `opportunity_matches`, `resumes`, `job_listings`, `job_applications`, `interview_sessions`, `ai_conversations`, `ai_actions`, `career_progress`) with foreign keys, constraints, indexes, triggers, and per-user RLS policies (`auth.uid() = user_id`).

In Live Mode, [`src/lib/db/supabase-store.ts`](src/lib/db/supabase-store.ts) executes real relational `SELECT`, `INSERT`, `UPDATE`, `UPSERT`, and `DELETE` operations via the authenticated user's RLS client. See [`docs/SUPABASE_MIGRATION.md`](docs/SUPABASE_MIGRATION.md).

---

## Getting Started

```bash
npm install
cp .env.example .env.local
# Add GEMINI_API_KEY, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
# Run supabase/migrations/001_initial_schema.sql in Supabase SQL Editor
npm run dev
```

Open `http://localhost:3000` — unauthenticated visits route to `/auth` to sign up, sign in, or launch isolated Demo Mode.

---

## Verification

```bash
npx tsc --noEmit
npm run lint
npm run build
npm run start -- -p 3000
node scripts/verify-careeros.mjs
```
