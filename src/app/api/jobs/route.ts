import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, parseJsonBody } from "@/lib/api/route-helpers";
import {
  analyzeCustomJobFit,
  createInterviewPrepSession,
  trackJobApplication,
} from "@/lib/services/career-intelligence";

const JobsActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("track_application"),
    jobListingId: z.string().min(1),
    status: z.enum(["saved", "tailoring", "applied", "interviewing", "offer", "archived"]),
    notes: z.string().optional(),
  }),
  z.object({
    action: z.literal("analyze_jd"),
    jobListingId: z.string().optional(),
    customText: z.string().optional(),
  }),
  z.object({
    action: z.literal("generate_interview"),
    jobListingId: z.string().optional(),
    targetRole: z.string().optional(),
  }),
]);

export async function POST(request: Request) {
  const parsed = await parseJsonBody(request, JobsActionSchema);
  if (!parsed.ok) return parsed.response;

  try {
    if (parsed.data.action === "track_application") {
      return NextResponse.json(
        await trackJobApplication(
          parsed.data.jobListingId,
          parsed.data.status,
          parsed.data.notes
        )
      );
    }
    if (parsed.data.action === "analyze_jd") {
      return NextResponse.json(
        await analyzeCustomJobFit({
          jobListingId: parsed.data.jobListingId,
          customText: parsed.data.customText,
        })
      );
    }
    return NextResponse.json(
      await createInterviewPrepSession({
        jobListingId: parsed.data.jobListingId,
        targetRole: parsed.data.targetRole,
      })
    );
  } catch (err) {
    return apiError(
      500,
      "JOBS_ACTION_ERROR",
      err instanceof Error ? err.message : "Jobs operation failed"
    );
  }
}
