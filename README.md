# CareerOS — AI-Powered Career Operating System

> **Transforming career confusion into career clarity through one unified intelligence ecosystem.**

CareerOS is not a collection of disconnected career checklists or a generic chatbot. It is an interconnected **Career Operating System** where every student action—completing onboarding, closing a learning mission, shipping a project milestone, or approving an AI Career Agent recommendation—dynamically updates the student's unified profile, reassesses skill gaps, adapts their 90-day roadmap, refreshes their ATS resume, and re-scores opportunity and internship matches in real time.

---

## Core Architecture: The Career Intelligence Loop

```mermaid
flowchart LR
    A[Student Activity] --> B[Unified Profile & Skill Update]
    B --> C[Skill Gap Reassessment]
    C --> D[30/60/90-Day Roadmap Adaptation]
    D --> E[Resume & ATS Recalibration]
    E --> F[Opportunity & Job Match Scoring]
    F --> G[AI Next-Best-Action & Event Log]
    G --> A
```

Every UI action, API endpoint, and AI Career Agent approval executes through one centralized application service ([`career-intelligence.ts`](src/lib/services/career-intelligence.ts)), guaranteeing consistent cross-module state across all eight modules.

---

## Eight Interconnected Modules

| # | Module | Route | Core Capabilities | Cross-Module Impact |
|---|---|---|---|---|
| 1 | **Discover** | `/discover` | Student onboarding, interest & skill calibration, AI suitability scoring, 4-role comparison | Locks active goal, initializes skill targets, generates roadmap & baseline resume |
| 2 | **My Roadmap** | `/roadmap` | Adaptive 30/60/90-day milestones, weekly tasks, AI adaptation rationale | Completing tasks/milestones boosts target skills and unlocks subsequent phases |
| 3 | **Learn & Upskill** | `/learn` | Live skill gap matrix, verification confidence badges, daily XP missions, curated docs | Completing missions lifts skill proficiency `+8%` and re-ranks jobs/opportunities |
| 4 | **Build & Showcase** | `/build` | Gap-targeted AI project generator, tech stacks, interactive milestones, achievements | Shipping final milestone verifies skills, syncs roadmap & resume, unlocks badges |
| 5 | **Opportunities** | `/opportunities` | Hackathons, competitions, workshops, events with explicit `Verified` vs `Sample Demo` labels | Dynamic eligibility & fit scoring; tracks saved and entered competitions |
| 6 | **Professional Identity** | `/identity` | Auto-synced ATS resume builder, Markdown export, keyword diagnostics, LinkedIn playbook, 30s/90s pitches | Automatically incorporates newly completed projects and verified skills |
| 7 | **Internships & Jobs** | `/jobs` | Demonstration listings (`Sample Demo Listing`), match & eligibility fit, pipeline tracker, JD analyzer, AI interview prep | Scores readiness per role, highlights missing skills, generates tailored mock questions |
| 8 | **AI Career Agent** | `/agent` | Context-aware assistant connected to live workspace with 1-click **Approve & Execute** actions | Executes validated mutations directly across Build, Learn, Roadmap, Identity, and Jobs |

Plus **Executive Overview** (`/`) for readiness telemetry & next-best-action, and **Settings** (`/settings`) for profile preferences, runtime status inspection, and demo state controls.

---

## End-to-End Hackathon Demonstration (`Alex · AI Engineer`)

CareerOS includes a live **Alex Journey (`0–13`)** tracker in the top header and [`scripts/verify-careeros.mjs`](scripts/verify-careeros.mjs) demonstrating the full loop:

1. **Onboarding & Assessment:** `Alex` (`B.Tech Computer Science`, Semester 6) calibrates baseline skills and interests.
2. **Path Discovery & Selection:** `Discover` recommends `AI Engineer` and locks a 90-day execution target.
3. **Adaptive Roadmap & Skill Gaps:** `My Roadmap` builds phased 30/60/90 milestones; `Learn & Upskill` isolates steep gaps (`AI Evaluation & Evals`, `Docker & MLOps`).
4. **Practical Build & Opportunities:** `Build & Showcase` tracks `ContextGuard — Grounded RAG & Eval Engine`; `Opportunities` & `Internships & Jobs` score eligibility.
5. **Identity & AI Career Agent Cascade:** Completing `ContextGuard` Milestone 3—either from `/build`, `/`, or by telling the **AI Career Agent** *"I completed my machine learning project milestone"* and clicking **Approve & Execute**—triggers an immediate cascade:
   - Project status transitions to `showcased`
   - Linked skills (`RAG & Vector Retrieval`, `AI Evaluation & Evals`, `LLM Engineering`, `FastAPI & Backend APIs`) are verified and boosted
   - `My Roadmap` checks off the linked build task and adapts
   - `Professional Identity` recalculates resume bullets and ATS score
   - `Opportunities`, `Internships & Jobs`, `Readiness Score`, and `Next-Best-Action` update automatically

---

## Modular AI Orchestration

All 10 structured AI functions live in [`src/lib/ai/gemini-service.ts`](src/lib/ai/gemini-service.ts) with strict Zod schemas in [`src/lib/ai/schemas.ts`](src/lib/ai/schemas.ts), a 12-second timeout guard, and deterministic context-aware fallback when `GEMINI_API_KEY` is absent:

- `career_assessment()`
- `generate_career_roadmap()`
- `analyze_skill_gaps()`
- `generate_learning_missions()`
- `generate_project_ideas()`
- `analyze_resume()`
- `match_opportunities()`
- `analyze_job_description()`
- `generate_interview_questions()`
- `career_agent()`

---

## Database & Persistence

- **Supabase PostgreSQL + RLS:** [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql) provisions all **22 normalized tables** (`users`, `student_profiles`, `career_goals`, `skills`, `student_skills`, `career_paths`, `career_roadmaps`, `roadmap_milestones`, `learning_resources`, `learning_progress`, `projects`, `project_skills`, `achievements`, `opportunities`, `opportunity_matches`, `resumes`, `job_listings`, `job_applications`, `interview_sessions`, `ai_conversations`, `ai_actions`, `career_progress`) with foreign keys, constraints, indexes, triggers, and per-user RLS policies.
- **Zero-Config Local Persistence Fallback:** When Supabase credentials are not set, [`src/lib/db/repository.ts`](src/lib/db/repository.ts) automatically persists state to `data/careeros-db.json` (with `/tmp` fallback on read-only serverless environments). See [`docs/SUPABASE_MIGRATION.md`](docs/SUPABASE_MIGRATION.md) for cloud cutover instructions.

---

## Tech Stack

- **Framework:** Next.js `16.5.0` (App Router, Turbopack, Cache Components), React `19.3.1`, TypeScript
- **Styling & Motion:** Tailwind CSS v4, shadcn/ui (Radix), Framer Motion, Lucide Icons, Recharts
- **Validation & Backend:** Zod v4, Next.js Route Handlers
- **AI & Data:** Google GenAI SDK (`@google/genai`), Supabase (`@supabase/supabase-js`, `@supabase/ssr`)

---

## Getting Started

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment (Optional)

CareerOS boots cleanly without external credentials using persistent local storage and deterministic AI fallback. To connect Google Gemini and/or Supabase:

```bash
cp .env.example .env.local
```

Populate `.env.local` (ignored by `.gitignore`):

```env
GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.5-flash

NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

CAREEROS_PERSISTENCE_MODE=auto
```

If using Supabase, run [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql) in the Supabase SQL Editor before enabling `supabase` mode.

### 3. Run Development Server

```bash
npm run dev
```

Open `http://localhost:3000`. Use the **Alex Journey** drawer in the header or `/settings` to switch between **Alex Active Demo** and **Fresh Pre-Onboarding**.

---

## Verification & Quality Checks

```bash
# Static typecheck, ESLint, and production Next.js 16 build
npx tsc --noEmit
npm run lint
npm run build

# End-to-end API, Zod validation & 13-step Alex cascade test (against running server on :3000)
npm run start -- -p 3000
node scripts/verify-careeros.mjs
```

---

## Project Structure

```text
src/
├── app/
│   ├── api/                 # Validated Route Handlers for all modules & workspace
│   ├── agent/               # Module 8: AI Career Agent
│   ├── build/               # Module 4: Build & Showcase
│   ├── discover/            # Module 1: Discover & Onboarding
│   ├── identity/            # Module 6: Professional Identity & ATS Resume
│   ├── jobs/                # Module 7: Internships, Jobs & Interview Prep
│   ├── learn/               # Module 3: Learn & Upskill
│   ├── opportunities/       # Module 5: Hackathons & Competitions
│   ├── roadmap/             # Module 2: 30/60/90-Day Roadmap
│   ├── settings/            # Profile Preferences & Runtime Controls
│   └── page.tsx             # Executive Overview Dashboard
├── components/
│   ├── careeros/            # Shell, WorkspaceProvider, Demo Journey, Overview
│   └── ui/                  # shadcn/ui Radix primitives
└── lib/
    ├── ai/                  # Zod schemas & Gemini orchestration + fallback
    ├── api/                 # Shared Route Handler validation helpers
    ├── db/                  # Unified repository & Alex/catalog seed
    ├── services/            # Career Intelligence Engine & metrics cascade
    ├── supabase/            # Env config, browser/server/admin Supabase clients
    └── types/               # End-to-end TypeScript domain contracts
supabase/migrations/         # 22-table PostgreSQL schema + RLS policies
docs/                        # Supabase migration guide
scripts/                     # End-to-end API & Alex demonstration verifier
```
