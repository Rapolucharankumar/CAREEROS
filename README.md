# CareerOS — AI-Powered Career Operating System

CareerOS connects the entire student career lifecycle into one unified intelligence ecosystem across eight interconnected modules:

1. **Discover** (`/discover`) — Student onboarding, interest/skill assessment, AI path recommendations, and role comparison.
2. **My Roadmap** (`/roadmap`) — Adaptive 30/60/90-day roadmaps, milestones, weekly tasks, and dynamic unlocking.
3. **Learn & Upskill** (`/learn`) — Real-time skill gap matrix, daily missions, and curated resources.
4. **Build & Showcase** (`/build`) — AI project generator, milestone verification, skill demonstration, and achievements.
5. **Opportunities** (`/opportunities`) — Matched hackathons, competitions, workshops, and challenges (distinguishing verified public programs vs. sample demo records).
6. **Professional Identity** (`/identity`) — Auto-synced ATS resume builder, keyword diagnostics, LinkedIn playbook, and 30s/90s pitch generator.
7. **Internships & Jobs** (`/jobs`) — Explicitly labeled sample listings, match/eligibility scoring, application pipeline, JD analyzer, and AI interview preparation.
8. **AI Career Agent** (`/agent`) — Context-aware assistant grounded in the student's live workspace that proposes and executes validated cross-module actions.

## Cross-Module Intelligence Loop

`Student Activity → Profile Update → Skill Reassessment → Roadmap Adjustment → Opportunity & Job Recalibration → AI Next-Best-Action`

## Tech Stack

- **Framework:** Next.js 16 (App Router, Turbopack, Cache Components), React 19, TypeScript
- **UI & Visualization:** Tailwind CSS v4, shadcn/ui (Radix), Framer Motion, Lucide Icons, Recharts
- **Validation & AI:** Zod v4, `@google/genai` (with 12s timeout & deterministic context-aware fallback)
- **Database:** Supabase PostgreSQL + RLS (`supabase/migrations/001_initial_schema.sql`) with zero-config local persistence fallback (`data/careeros-db.json`)

## Local Development

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`. Use the **Alex Journey** drawer in the top bar or `/settings` to switch between Alex's active demonstration state and a fresh pre-onboarding slate.

## Verification

```bash
npx tsc --noEmit
npm run lint
npm run build
```
