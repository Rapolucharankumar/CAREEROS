import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, parseJsonBody, requireApiAccess } from "@/lib/api/route-helpers";
import { regenerateResume } from "@/lib/services/career-intelligence";

const IdentityActionSchema = z.object({
  action: z.literal("generate_resume"),
  targetRole: z.string().optional(),
});

export async function POST(request: Request) {
  const auth = await requireApiAccess();
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request, IdentityActionSchema);
  if (!parsed.ok) return parsed.response;

  try {
    return NextResponse.json(await regenerateResume(parsed.data.targetRole));
  } catch (err) {
    return apiError(
      500,
      "IDENTITY_ACTION_ERROR",
      err instanceof Error ? err.message : "Identity operation failed"
    );
  }
}
