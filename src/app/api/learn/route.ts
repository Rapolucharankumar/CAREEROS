import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, parseJsonBody, requireApiAccess } from "@/lib/api/route-helpers";
import {
  completeLearningMission,
  generateLearningMissionsForGaps,
} from "@/lib/services/career-intelligence";

const LearnActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("generate_missions") }),
  z.object({ action: z.literal("complete_mission"), missionId: z.string().min(1) }),
]);

export async function POST(request: Request) {
  const auth = await requireApiAccess();
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request, LearnActionSchema);
  if (!parsed.ok) return parsed.response;

  try {
    if (parsed.data.action === "generate_missions") {
      return NextResponse.json(await generateLearningMissionsForGaps());
    }
    return NextResponse.json(await completeLearningMission(parsed.data.missionId));
  } catch (err) {
    return apiError(
      500,
      "LEARN_ACTION_ERROR",
      err instanceof Error ? err.message : "Learning operation failed"
    );
  }
}
