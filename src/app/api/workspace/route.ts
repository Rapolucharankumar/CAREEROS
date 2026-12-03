import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, parseJsonBody, requireApiAccess } from "@/lib/api/route-helpers";
import { getWorkspaceSnapshot, resetDemoState } from "@/lib/services/career-intelligence";

const ResetSchema = z.object({
  mode: z.enum(["active_demo", "fresh_onboarding"]),
});

export async function GET() {
  const auth = await requireApiAccess();
  if (!auth.ok) return auth.response;

  try {
    const snapshot = await getWorkspaceSnapshot();
    if (!snapshot) return apiError(401, "UNAUTHORIZED", "Session unavailable");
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
  const auth = await requireApiAccess();
  if (!auth.ok) return auth.response;
  if (auth.ctx.mode !== "demo") {
    return apiError(403, "FORBIDDEN", "Demo reset is restricted to Demo Mode");
  }

  const parsed = await parseJsonBody(request, ResetSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const result = await resetDemoState(parsed.data.mode);
    return NextResponse.json(result);
  } catch (err) {
    return apiError(
      500,
      "WORKSPACE_RESET_ERROR",
      err instanceof Error ? err.message : "Failed to reset demo workspace"
    );
  }
}
