import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, parseJsonBody, requireApiAccess } from "@/lib/api/route-helpers";
import {
  deleteProject,
  generateAndAddProject,
  toggleProjectMilestone,
  updateProjectDetails,
} from "@/lib/services/career-intelligence";

const BuildActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("generate_project"),
    difficulty: z.enum(["beginner", "intermediate", "advanced"]).optional(),
    focusSkill: z.string().optional(),
  }),
  z.object({
    action: z.literal("toggle_milestone"),
    projectId: z.string().min(1),
    milestoneId: z.string().min(1),
  }),
  z.object({
    action: z.literal("update_project"),
    projectId: z.string().min(1),
    status: z.enum(["idea", "in_progress", "completed", "showcased"]).optional(),
    repoUrl: z.string().optional(),
    demoUrl: z.string().optional(),
  }),
  z.object({
    action: z.literal("delete_project"),
    projectId: z.string().min(1),
  }),
]);

export async function POST(request: Request) {
  const auth = await requireApiAccess();
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request, BuildActionSchema);
  if (!parsed.ok) return parsed.response;

  try {
    if (parsed.data.action === "generate_project") {
      return NextResponse.json(
        await generateAndAddProject({
          difficulty: parsed.data.difficulty,
          focusSkill: parsed.data.focusSkill,
        })
      );
    }
    if (parsed.data.action === "toggle_milestone") {
      return NextResponse.json(
        await toggleProjectMilestone(parsed.data.projectId, parsed.data.milestoneId)
      );
    }
    if (parsed.data.action === "delete_project") {
      return NextResponse.json(await deleteProject(parsed.data.projectId));
    }
    return NextResponse.json(
      await updateProjectDetails(parsed.data.projectId, {
        status: parsed.data.status,
        repoUrl: parsed.data.repoUrl,
        demoUrl: parsed.data.demoUrl,
      })
    );
  } catch (err) {
    return apiError(
      500,
      "BUILD_ACTION_ERROR",
      err instanceof Error ? err.message : "Project operation failed"
    );
  }
}
