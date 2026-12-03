import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, parseJsonBody, requireApiAccess } from "@/lib/api/route-helpers";
import {
  addAndTrackCustomJob,
  analyzeCustomJobFit,
  createInterviewPrepSession,
  deleteJobApplication,
  trackJobApplication,
} from "@/lib/services/career-intelligence";

const JobsActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("add_custom_job"),
    title: z.string().min(2).max(120),
    company: z.string().min(1).max(100),
    listingType: z.enum(["internship", "full_time", "fellowship"]),
    location: z.string().min(1).max(80),
    workMode: z.string().min(1).max(40),
    externalUrl: z.string().optional(),
    description: z.string().min(10).max(4000),
    requiredSkills: z.array(z.string()).default([]),
    status: z.enum(["saved", "tailoring", "applied", "interviewing", "offer", "archived"]).default("saved"),
  }),
  z.object({
    action: z.literal("track_application"),
    jobListingId: z.string().min(1),
    status: z.enum(["saved", "tailoring", "applied", "interviewing", "offer", "archived"]),
    notes: z.string().optional(),
  }),
  z.object({
    action: z.literal("delete_application"),
    jobListingId: z.string().min(1),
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
  const auth = await requireApiAccess();
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request, JobsActionSchema);
  if (!parsed.ok) return parsed.response;

  try {
    if (parsed.data.action === "add_custom_job") {
      return NextResponse.json(await addAndTrackCustomJob(parsed.data));
    }
    if (parsed.data.action === "track_application") {
      return NextResponse.json(
        await trackJobApplication(
          parsed.data.jobListingId,
          parsed.data.status,
          parsed.data.notes
        )
      );
    }
    if (parsed.data.action === "delete_application") {
      return NextResponse.json(await deleteJobApplication(parsed.data.jobListingId));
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
