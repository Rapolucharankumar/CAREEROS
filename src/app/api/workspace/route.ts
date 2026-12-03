import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, parseJsonBody } from "@/lib/api/route-helpers";
import { getWorkspaceSnapshot, resetDemoState } from "@/lib/services/career-intelligence";

const ResetSchema = z.object({
  mode: z.enum(["active_demo", "fresh_onboarding"]),
});

export async function GET() {
  try {
    const snapshot = await getWorkspaceSnapshot();
    return NextResponse.json(snapshot);
  } catch (err) {
    return apiError(
      500,
      "WORKSPACE_LOAD_ERROR",
      err instanceof Error ? err.message : "Failed to load workspace"
    );
  }
}

export async function POST(request: Request) {
  const parsed = await parseJsonBody(request, ResetSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const result = await resetDemoState(parsed.data.mode);
    return NextResponse.json(result);
  } catch (err) {
    return apiError(
      500,
      "WORKSPACE_RESET_ERROR",
      err instanceof Error ? err.message : "Failed to reset workspace"
    );
  }
}
