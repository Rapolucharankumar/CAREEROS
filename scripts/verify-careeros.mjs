import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";

const BASE_URL = process.env.CAREEROS_BASE_URL || "http://127.0.0.1:3000";

function loadLocalEnv() {
  const envPath = path.join(process.cwd(), ".env.local");
  const env = {};
  if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m) env[m[1]] = m[2].trim();
    }
  }
  return env;
}

async function api(route, options = {}, cookieHeader = "") {
  const headers = {
    "Content-Type": "application/json",
    ...(cookieHeader ? { Cookie: cookieHeader } : {}),
    ...(options.headers || {}),
  };
  const res = await fetch(`${BASE_URL}${route}`, { ...options, headers, redirect: "manual" });
  const text = await res.text();
  let body = null;
  try {
    body = JSON.parse(text);
  } catch {
    body = text;
  }
  return { status: res.status, headers: res.headers, body };
}

function buildCookieHeaderFromSetCookies(setCookies) {
  return setCookies
    .map((c) => c.split(";")[0])
    .filter(Boolean)
    .join("; ");
}

async function run() {
  const env = loadLocalEnv();
  assert.ok(env.NEXT_PUBLIC_SUPABASE_URL, "NEXT_PUBLIC_SUPABASE_URL must be set");
  assert.ok(env.NEXT_PUBLIC_SUPABASE_ANON_KEY, "NEXT_PUBLIC_SUPABASE_ANON_KEY must be set");
  assert.ok(env.SUPABASE_SERVICE_ROLE_KEY, "SUPABASE_SERVICE_ROLE_KEY must be set");

  const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  console.log("1. Verifying Route Protection (unauthenticated requests)...");
  const unauthPage = await fetch(`${BASE_URL}/`, { redirect: "manual" });
  assert.equal(unauthPage.status, 307, "Unauthenticated GET / should redirect to /auth");
  assert.ok(
    (unauthPage.headers.get("location") || "").includes("/auth"),
    "Redirect target should be /auth"
  );

  const authPage = await fetch(`${BASE_URL}/auth`);
  assert.equal(authPage.status, 200, "GET /auth should return 200");

  const unauthApi = await api("/api/workspace");
  assert.equal(unauthApi.status, 401, "Unauthenticated GET /api/workspace must return 401");

  const unauthDiscover = await api("/api/discover", {
    method: "POST",
    body: JSON.stringify({ action: "select_path", careerPathIdOrSlug: "ai-engineer" }),
  });
  assert.equal(unauthDiscover.status, 401, "Unauthenticated POST /api/discover must return 401");

  console.log("2. Testing Demo Mode Isolation (enter -> verify -> exit)...");
  const demoEnter = await api("/api/demo", {
    method: "POST",
    body: JSON.stringify({ mode: "enter" }),
  });
  assert.equal(demoEnter.status, 200);
  const demoCookies = demoEnter.headers.getSetCookie ? demoEnter.headers.getSetCookie() : [];
  const demoCookieHeader = buildCookieHeaderFromSetCookies(demoCookies);
  assert.ok(demoCookieHeader.includes("careeros_demo_mode=1"), "Demo cookie must be set");

  const demoSnapRes = await api("/api/workspace", {}, demoCookieHeader);
  assert.equal(demoSnapRes.status, 200);
  assert.equal(demoSnapRes.body.accessMode, "demo");
  assert.equal(demoSnapRes.body.runtimeStatus.persistenceMode, "demo_local");

  const demoExit = await api(
    "/api/demo",
    { method: "POST", body: JSON.stringify({ mode: "exit" }) },
    demoCookieHeader
  );
  assert.equal(demoExit.status, 200);

  console.log("3. Creating Real Supabase Auth User & Testing Clean Empty User Experience...");
  const testEmail = `careeros_e2e_${Date.now()}@example.com`;
  const testPassword = "VerifyPassword!2026";
  let createdUserId = null;

  try {
    const created = await admin.auth.admin.createUser({
      email: testEmail,
      password: testPassword,
      email_confirm: true,
      user_metadata: { full_name: "Priya Sharma" },
    });
    assert.equal(created.error, null, created.error?.message);
    createdUserId = created.data.user.id;

    // Sign in via @supabase/ssr server client to obtain real SSR cookies
    const capturedCookies = new Map();
    const ssrClient = createServerClient(
      env.NEXT_PUBLIC_SUPABASE_URL,
      env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      {
        cookies: {
          getAll() {
            return Array.from(capturedCookies.entries()).map(([name, value]) => ({ name, value }));
          },
          setAll(list) {
            for (const { name, value } of list) {
              if (!value) capturedCookies.delete(name);
              else capturedCookies.set(name, value);
            }
          },
        },
      }
    );
    const signIn = await ssrClient.auth.signInWithPassword({
      email: testEmail,
      password: testPassword,
    });
    assert.equal(signIn.error, null, signIn.error?.message);
    const liveCookieHeader = Array.from(capturedCookies.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
    assert.ok(liveCookieHeader.length > 20, "SSR Supabase session cookies must be captured");

    // Verify authenticated empty initial state (ZERO fake Alex data!)
    const initialLive = await api("/api/workspace", {}, liveCookieHeader);
    assert.equal(initialLive.status, 200);
    const s0 = initialLive.body;
    assert.equal(s0.accessMode, "live");
    assert.equal(s0.runtimeStatus.persistenceMode, "supabase");
    assert.equal(s0.user.id, createdUserId);
    assert.equal(s0.profile.displayName, "Priya Sharma");
    assert.equal(s0.profile.onboardingCompleted, false);
    assert.equal(s0.progress.overallReadinessScore, 0, "Initial readiness must be 0");
    assert.equal(s0.skills.length, 0, "Initial skills must be empty");
    assert.equal(s0.projects.length, 0, "Initial projects must be empty");
    assert.equal(s0.achievements.length, 0, "Initial achievements must be empty");
    assert.equal(s0.jobs.length, 0, "Initial jobs must be empty (no fabricated listings)");
    assert.ok(
      s0.opportunities.every((o) => o.sourceType === "verified_program" && o.applicationUrl.startsWith("https://")),
      "All live opportunities must be verified public programs with genuine HTTPS URLs"
    );

    console.log("4. Executing Real Onboarding + Live Gemini Assessment + Supabase Persistence...");
    const onboard = await api(
      "/api/discover",
      {
        method: "POST",
        body: JSON.stringify({
          action: "onboarding",
          displayName: "Priya Sharma",
          educationLevel: "Undergraduate",
          degreeProgram: "B.Tech Computer Science",
          institution: "IIT Hyderabad",
          graduationYear: 2027,
          currentSemester: "Semester 6",
          location: "Hyderabad, India",
          interests: ["Generative AI & Agents", "RAG Systems"],
          preferredGoalText: "AI Engineer",
          skillRatings: [
            { slug: "python", proficiency: 74 },
            { slug: "machine-learning", proficiency: 60 },
            { slug: "pytorch", proficiency: 50 },
            { slug: "llm-engineering", proficiency: 45 },
            { slug: "rag-architecture", proficiency: 40 },
            { slug: "evaluation-metrics", proficiency: 25 },
            { slug: "fastapi-apis", proficiency: 58 },
            { slug: "sql-data", proficiency: 62 },
            { slug: "docker-mlops", proficiency: 30 },
          ],
        }),
      },
      liveCookieHeader
    );
    assert.equal(onboard.status, 200, JSON.stringify(onboard.body));
    console.log("   Onboarding AI engine:", onboard.body.aiEngineUsed, onboard.body.aiFallbackReason || "");
    assert.equal(onboard.body.aiEngineUsed, "gemini", "Live Gemini API must succeed on onboarding");

    // Verify persisted rows in Supabase directly
    const dbProfile = await admin
      .from("student_profiles")
      .select("*")
      .eq("user_id", createdUserId)
      .single();
    assert.equal(dbProfile.data.onboarding_completed, true);
    assert.equal(dbProfile.data.institution, "IIT Hyderabad");

    const dbRoadmaps = await admin
      .from("career_roadmaps")
      .select("*")
      .eq("user_id", createdUserId)
      .eq("status", "active");
    assert.equal(dbRoadmaps.data.length, 1, "Active roadmap persisted in Supabase");

    console.log("5. Testing Learn Mission Completion & Build Project Create -> Complete -> Delete...");
    const sAfterOnboard = onboard.body.snapshot;
    const mission = sAfterOnboard.learningMissions[0];
    assert.ok(mission, "Gap learning mission generated");
    const learnRes = await api(
      "/api/learn",
      {
        method: "POST",
        body: JSON.stringify({ action: "complete_mission", missionId: mission.id }),
      },
      liveCookieHeader
    );
    assert.equal(learnRes.status, 200);

    const buildCreate = await api(
      "/api/build",
      {
        method: "POST",
        body: JSON.stringify({ action: "generate_project", difficulty: "intermediate" }),
      },
      liveCookieHeader
    );
    assert.equal(buildCreate.status, 200);
    console.log("   Project generation AI engine:", buildCreate.body.aiEngineUsed);
    assert.equal(buildCreate.body.aiEngineUsed, "gemini");

    const proj = buildCreate.body.snapshot.projects[0];
    assert.ok(proj, "Project persisted");
    // Complete all milestones on the project
    let latestBuildSnap = buildCreate.body.snapshot;
    for (const ms of proj.milestones) {
      const mRes = await api(
        "/api/build",
        {
          method: "POST",
          body: JSON.stringify({
            action: "toggle_milestone",
            projectId: proj.id,
            milestoneId: ms.id,
          }),
        },
        liveCookieHeader
      );
      assert.equal(mRes.status, 200);
      latestBuildSnap = mRes.body.snapshot;
    }
    const completedProj = latestBuildSnap.projects.find((p) => p.id === proj.id);
    assert.equal(completedProj.status, "showcased");
    assert.ok(latestBuildSnap.resume !== null, "Resume auto-synced on project completion");

    // Test DELETE project in Supabase
    const delProj = await api(
      "/api/build",
      {
        method: "POST",
        body: JSON.stringify({ action: "delete_project", projectId: proj.id }),
      },
      liveCookieHeader
    );
    assert.equal(delProj.status, 200);
    const dbProjCheck = await admin.from("projects").select("id").eq("id", proj.id);
    assert.equal(dbProjCheck.data.length, 0, "Deleted project must be removed from Supabase");

    console.log("6. Testing Opportunities, Custom Job Tracking + Delete, Interview Prep & Live AI Agent...");
    const oppRes = await api(
      "/api/opportunities",
      {
        method: "POST",
        body: JSON.stringify({
          action: "bookmark",
          opportunityId: sAfterOnboard.opportunities[0].id,
          bookmarkStatus: "saved",
        }),
      },
      liveCookieHeader
    );
    assert.equal(oppRes.status, 200);

    const addJob = await api(
      "/api/jobs",
      {
        method: "POST",
        body: JSON.stringify({
          action: "add_custom_job",
          title: "Applied AI Intern",
          company: "Google (External Posting)",
          listingType: "internship",
          location: "Bengaluru",
          workMode: "Hybrid",
          externalUrl: "https://www.google.com/about/careers/applications/students/",
          description: "Build LLM evaluation pipelines and RAG services in Python.",
          requiredSkills: ["Python", "LLM Engineering", "AI Evaluation & Evals"],
          status: "tailoring",
        }),
      },
      liveCookieHeader
    );
    assert.equal(addJob.status, 200);
    const trackedJobId = addJob.body.snapshot.jobs[0].id;

    const ivRes = await api(
      "/api/jobs",
      {
        method: "POST",
        body: JSON.stringify({ action: "generate_interview", jobListingId: trackedJobId }),
      },
      liveCookieHeader
    );
    assert.equal(ivRes.status, 200);
    console.log("   Interview Prep AI engine:", ivRes.body.aiEngineUsed, ivRes.body.aiFallbackReason || "");
    assert.equal(ivRes.body.aiEngineUsed, "gemini");

    const delApp = await api(
      "/api/jobs",
      {
        method: "POST",
        body: JSON.stringify({ action: "delete_application", jobListingId: trackedJobId }),
      },
      liveCookieHeader
    );
    assert.equal(delApp.status, 200);

    const agentAsk = await api(
      "/api/agent",
      {
        method: "POST",
        body: JSON.stringify({
          action: "send_message",
          message: "Analyze my current skills and recommend the next project or resume step.",
        }),
      },
      liveCookieHeader
    );
    assert.equal(agentAsk.status, 200);
    console.log("   Agent AI engine:", agentAsk.body.engineMode);
    assert.equal(agentAsk.body.engineMode, "gemini");

    if (agentAsk.body.proposedActions.length > 0) {
      const act = agentAsk.body.proposedActions[0];
      const execAct = await api(
        "/api/agent",
        {
          method: "POST",
          body: JSON.stringify({
            action: "execute_action",
            actionId: act.id,
            directAction: {
              actionType: act.actionType,
              payload: act.payload,
              label: act.label,
            },
          }),
        },
        liveCookieHeader
      );
      assert.equal(execAct.status, 200);
    }

    // Verify full reload persistence via fresh GET /api/workspace
    const reloadSnap = await api("/api/workspace", {}, liveCookieHeader);
    assert.equal(reloadSnap.status, 200);
    assert.equal(reloadSnap.body.profile.displayName, "Priya Sharma");
    assert.ok(reloadSnap.body.progress.overallReadinessScore > 0);
    assert.ok(reloadSnap.body.conversation.messages.length >= 2);
  } finally {
    if (createdUserId) {
      // Remove custom user-created job_listings, public.users row (cascades all user tables), and Auth user
      await admin.from("job_listings").delete().like("posted_label", `user:${createdUserId}|%`);
      await admin.from("users").delete().eq("id", createdUserId);
      await admin.auth.admin.deleteUser(createdUserId);
      console.log("7. Cleaned up temporary Supabase E2E user and test records.");
    }
  }

  console.log("ALL PRODUCTION AUDIT VERIFICATION CHECKS PASSED!");
}

run().catch((err) => {
  console.error("VERIFICATION FAILED:", err);
  process.exit(1);
});
