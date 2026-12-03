import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, parseJsonBody, requireApiAccess } from "@/lib/api/route-helpers";
import { updateStudentSettings } from "@/lib/services/career-intelligence";

const SettingsUpdateSchema = z.object({
  displayName: z.string().min(1).max(80).optional(),
  degreeProgram: z.string().max(120).optional(),
  institution: z.string().max(120).optional(),
  graduationYear: z.number().int().min(2024).max(2034).optional(),
  location: z.string().max(80).optional(),
  workMode: z.enum(["remote", "hybrid", "onsite"]).optional(),
  availability: z.string().max(80).optional(),
});

export async function PATCH(request: Request) {
  const auth = await requireApiAccess();
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request, SettingsUpdateSchema);
  if (!parsed.ok) return parsed.response;

  try {
    return NextResponse.json(await updateStudentSettings(parsed.data));
  } catch (err) {
    return apiError(
      500,
      "SETTINGS_UPDATE_ERROR",
      err instanceof Error ? err.message : "Settings update failed"
    );
  }
}
