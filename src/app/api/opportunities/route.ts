import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, parseJsonBody, requireApiAccess } from "@/lib/api/route-helpers";
import { bookmarkOpportunity, refreshOpportunities } from "@/lib/services/career-intelligence";

const OpportunitiesActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("refresh") }),
  z.object({
    action: z.literal("bookmark"),
    opportunityId: z.string().min(1),
    bookmarkStatus: z.enum(["recommended", "saved", "applied"]),
  }),
]);

export async function POST(request: Request) {
  const auth = await requireApiAccess();
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request, OpportunitiesActionSchema);
  if (!parsed.ok) return parsed.response;

  try {
    if (parsed.data.action === "refresh") {
      return NextResponse.json(await refreshOpportunities());
    }
    return NextResponse.json(
      await bookmarkOpportunity(parsed.data.opportunityId, parsed.data.bookmarkStatus)
    );
  } catch (err) {
    return apiError(
      500,
      "OPPORTUNITIES_ACTION_ERROR",
      err instanceof Error ? err.message : "Opportunities operation failed"
    );
  }
}
