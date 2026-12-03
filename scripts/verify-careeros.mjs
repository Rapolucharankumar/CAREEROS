import assert from "node:assert/strict";

const BASE_URL = process.env.CAREEROS_BASE_URL || "http://127.0.0.1:3000";

async function api(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const body = await res.json();
  return { status: res.status, body };
}

async function run() {
  console.log("1. Checking GET /api/workspace and page routes...");
  const pages = [
    "/",
    "/discover",
    "/roadmap",
    "/learn",
    "/build",
    "/opportunities",
    "/identity",
    "/jobs",
    "/agent",
    "/settings",
  ];
  for (const route of pages) {
    const res = await fetch(`${BASE_URL}${route}`);
    assert.equal(res.status, 200, `Expected 200 for ${route}, got ${res.status}`);
  }

  console.log("2. Verifying Zod validation error handling (422)...");
  const badDiscover = await api("/api/discover", {
    method: "POST",
    body: JSON.stringify({ action: "onboarding", displayName: "" }),
  });
  assert.equal(badDiscover.status, 422, "Invalid onboarding payload should return 422");
  assert.equal(badDiscover.body.error.code, "VALIDATION_ERROR");

  console.log("3. Resetting to fresh pre-onboarding state (Alex Journey Step 1)...");
  const resetFresh = await api("/api/workspace", {
    method: "POST",
    body: JSON.stringify({ mode: "fresh_onboarding" }),
  });
  assert.equal(resetFresh.status, 200);
  assert.equal(resetFresh.body.snapshot.profile.onboardingCompleted, false);

  console.log("4. Executing Alex onboarding & career assessment (Steps 1-4)...");
  const onboard = await api("/api/discover", {
    method: "POST",
    body: JSON.stringify({
      action: "onboarding",
      displayName: "Alex",
      educationLevel: "Undergraduate",
      degreeProgram: "B.Tech Computer Science",
      institution: "National Institute of Technology",
      graduationYear: 2027,
      currentSemester: "Semester 6",
      location: "Bengaluru, India",
      interests: ["Generative AI & Agents", "RAG Systems", "Model Evaluation"],
      preferredGoalText: "AI Engineer",
      skillRatings: [
        { slug: "python", proficiency: 76 },
        { slug: "machine-learning", proficiency: 65 },
        { slug: "pytorch", proficiency: 56 },
        { slug: "llm-engineering", proficiency: 55 },
        { slug: "rag-architecture", proficiency: 50 },
        { slug: "evaluation-metrics", proficiency: 38 },
        { slug: "fastapi-apis", proficiency: 62 },
        { slug: "sql-data", proficiency: 60 },
        { slug: "docker-mlops", proficiency: 36 },
      ],
    }),
  });
  assert.equal(onboard.status, 200);
  const s1 = onboard.body.snapshot;
  assert.equal(s1.profile.onboardingCompleted, true);
  assert.equal(s1.activeGoal.targetRole, "AI Engineer");
  assert.ok(s1.milestones.length >= 3, "90-day roadmap milestones generated");
  assert.ok(s1.learningMissions.length >= 1, "Skill gap missions generated");
  assert.ok(s1.projects.length >= 1, "Starter project generated");
  assert.ok(s1.resume !== null, "Initial resume generated");

  console.log("5. Testing Learn & Upskill mission completion (Step 6)...");
  const pendingMission = s1.learningMissions.find((m) => m.status !== "completed");
  assert.ok(pendingMission, "Should have a pending learning mission");
  const missionDone = await api("/api/learn", {
    method: "POST",
    body: JSON.stringify({ action: "complete_mission", missionId: pendingMission.id }),
  });
  assert.equal(missionDone.status, 200);
  const completedSkillBefore = s1.skills.find((sk) => sk.skillId === pendingMission.skillId)?.proficiency ?? 0;
  const completedSkillAfter = missionDone.body.snapshot.skills.find((sk) => sk.skillId === pendingMission.skillId)?.proficiency ?? 0;
  assert.ok(completedSkillAfter > completedSkillBefore, "Mission completion should lift skill proficiency");

  console.log("6. Testing Opportunities, Identity, Jobs, and Settings...");
  const oppRes = await api("/api/opportunities", {
    method: "POST",
    body: JSON.stringify({
      action: "bookmark",
      opportunityId: s1.opportunities[0].id,
      bookmarkStatus: "saved",
    }),
  });
  assert.equal(oppRes.status, 200);

  const resumeRes = await api("/api/identity", {
    method: "POST",
    body: JSON.stringify({ action: "generate_resume", targetRole: "AI Engineer" }),
  });
  assert.equal(resumeRes.status, 200);
  assert.ok(resumeRes.body.snapshot.resume.atsScore >= 60);

  const jobTrack = await api("/api/jobs", {
    method: "POST",
    body: JSON.stringify({
      action: "track_application",
      jobListingId: s1.jobs[0].id,
      status: "tailoring",
    }),
  });
  assert.equal(jobTrack.status, 200);

  const interviewRes = await api("/api/jobs", {
    method: "POST",
    body: JSON.stringify({
      action: "generate_interview",
      jobListingId: s1.jobs[0].id,
    }),
  });
  assert.equal(interviewRes.status, 200);
  assert.ok(interviewRes.body.snapshot.interviewSessions.length >= 1);

  console.log("7. Resetting to Active Alex Demo & testing AI Career Agent + Cross-Module Cascade (Steps 11-13)...");
  const resetActive = await api("/api/workspace", {
    method: "POST",
    body: JSON.stringify({ mode: "active_demo" }),
  });
  assert.equal(resetActive.status, 200);
  const beforeSnap = resetActive.body.snapshot;
  const beforeReadiness = beforeSnap.progress.overallReadinessScore;
  const beforeEvalSkill = beforeSnap.skills.find((s) => s.slug === "evaluation-metrics").proficiency;
  const beforeAts = beforeSnap.resume.atsScore;

  const agentAsk = await api("/api/agent", {
    method: "POST",
    body: JSON.stringify({
      action: "send_message",
      message: "I completed my machine learning project milestone.",
    }),
  });
  assert.equal(agentAsk.status, 200);
  assert.ok(agentAsk.body.proposedActions.length >= 1, "Agent should propose executable actions");

  const milestoneAction = agentAsk.body.proposedActions.find(
    (a) => a.actionType === "complete_project_milestone"
  );
  assert.ok(milestoneAction, "Agent should propose completing active project milestone");

  const agentExec = await api("/api/agent", {
    method: "POST",
    body: JSON.stringify({
      action: "execute_action",
      actionId: milestoneAction.id,
      directAction: {
        actionType: milestoneAction.actionType,
        payload: milestoneAction.payload,
        label: milestoneAction.label,
      },
    }),
  });
  assert.equal(agentExec.status, 200);
  const afterSnap = agentExec.body.snapshot;

  const afterEvalSkill = afterSnap.skills.find((s) => s.slug === "evaluation-metrics").proficiency;
  const contextGuard = afterSnap.projects.find((p) => p.id === "proj_contextguard");
  assert.equal(contextGuard.status, "showcased", "ContextGuard should transition to showcased");
  assert.ok(afterEvalSkill > beforeEvalSkill, "AI Evaluation skill should increase after project completion");
  assert.ok(
    afterSnap.progress.overallReadinessScore > beforeReadiness,
    `Overall readiness should increase (${beforeReadiness} -> ${afterSnap.progress.overallReadinessScore})`
  );
  assert.ok(afterSnap.resume.atsScore >= beforeAts, "ATS score should reflect shipped project");
  assert.ok(
    afterSnap.demoJourney.every((step) => step.completed),
    "All 13 Alex Demo Journey steps should now be marked completed!"
  );

  console.log("8. Restoring clean active_demo seed for interactive browser testing...");
  await api("/api/workspace", {
    method: "POST",
    body: JSON.stringify({ mode: "active_demo" }),
  });

  console.log("ALL CAREEROS END-TO-END VERIFICATION CHECKS PASSED!");
}

run().catch((err) => {
  console.error("VERIFICATION FAILED:", err);
  process.exit(1);
});
