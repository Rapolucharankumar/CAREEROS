import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, parseJsonBody, requireApiAccess } from "@/lib/api/route-helpers";
import {
  completeRoadmapMilestone,
  regenerateRoadmap,
  toggleRoadmapTask,
} from "@/lib/services/career-intelligence";

const RoadmapActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("regenerate"),
    horizonDays: z.union([z.literal(30), z.literal(60), z.literal(90)]).default(90),
  }),
  z.object({
    action: z.literal("toggle_task"),
    milestoneId: z.string().min(1),
    taskId: z.string().min(1),
  }),
  z.object({
    action: z.literal("complete_milestone"),
    milestoneId: z.string().min(1),
  }),
]);

export async function POST(request: Request) {
  const auth = await requireApiAccess();
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request, RoadmapActionSchema);
  if (!parsed.ok) return parsed.response;

  try {
    if (parsed.data.action === "regenerate") {
      return NextResponse.json(await regenerateRoadmap(parsed.data.horizonDays));
    }
    if (parsed.data.action === "toggle_task") {
      return NextResponse.json(
        await toggleRoadmapTask(parsed.data.milestoneId, parsed.data.taskId)
      );
    }
    return NextResponse.json(await completeRoadmapMilestone(parsed.data.milestoneId));
  } catch (err) {
    return apiError(
      500,
      "ROADMAP_ACTION_ERROR",
      err instanceof Error ? err.message : "Roadmap operation failed"
    );
  }
}
