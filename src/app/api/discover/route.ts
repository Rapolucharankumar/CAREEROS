import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, parseJsonBody, requireApiAccess } from "@/lib/api/route-helpers";
import { completeOnboarding, selectCareerPath } from "@/lib/services/career-intelligence";

const DiscoverActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("onboarding"),
    displayName: z.string().min(1).max(80),
    educationLevel: z.string().min(1).max(80),
    degreeProgram: z.string().min(1).max(120),
    institution: z.string().min(1).max(120),
    graduationYear: z.number().int().min(2024).max(2034),
    currentSemester: z.string().min(1).max(60),
    location: z.string().min(1).max(80),
    interests: z.array(z.string()).min(1),
    preferredGoalText: z.string().min(1).max(160),
    skillRatings: z
      .array(
        z.object({
          slug: z.string().min(1),
          proficiency: z.number().int().min(0).max(100),
        })
      )
      .min(1),
  }),
  z.object({
    action: z.literal("select_path"),
    careerPathIdOrSlug: z.string().min(1),
    timelineDays: z.union([z.literal(30), z.literal(60), z.literal(90)]).default(90),
  }),
]);

export async function POST(request: Request) {
  const auth = await requireApiAccess();
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request, DiscoverActionSchema);
  if (!parsed.ok) return parsed.response;

  try {
    if (parsed.data.action === "onboarding") {
      return NextResponse.json(await completeOnboarding(parsed.data));
    }
    return NextResponse.json(
      await selectCareerPath(parsed.data.careerPathIdOrSlug, parsed.data.timelineDays)
    );
  } catch (err) {
    return apiError(
      500,
      "DISCOVER_ACTION_ERROR",
      err instanceof Error ? err.message : "Discover operation failed"
    );
  }
}
