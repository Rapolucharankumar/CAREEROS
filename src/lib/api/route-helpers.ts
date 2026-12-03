import { NextResponse } from "next/server";
import { z } from "zod";
import { getRequestAccessContext, type RequestAccessContext } from "@/lib/auth/session";

export function apiError(
  status: number,
  code: string,
  message: string,
  details?: unknown
) {
  return NextResponse.json(
    {
      error: {
        code,
        message,
        ...(details !== undefined ? { details } : {}),
      },
    },
    { status }
  );
}

export async function requireApiAccess(): Promise<
  | { ok: true; ctx: Extract<RequestAccessContext, { mode: "live" | "demo" }> }
  | { ok: false; response: NextResponse }
> {
  const ctx = await getRequestAccessContext();
  if (ctx.mode === "unauthenticated") {
    return {
      ok: false,
      response: apiError(
        401,
        "UNAUTHORIZED",
        "Sign in with Supabase Auth or explicitly activate Demo Mode to continue."
      ),
    };
  }
  return { ok: true, ctx };
}

export async function parseJsonBody<T>(
  request: Request,
  schema: z.ZodType<T>
): Promise<{ ok: true; data: T } | { ok: false; response: NextResponse }> {
  try {
    const raw = await request.json();
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      return {
        ok: false,
        response: apiError(
          422,
          "VALIDATION_ERROR",
          "Invalid request payload",
          parsed.error.flatten()
        ),
      };
    }
    return { ok: true, data: parsed.data };
  } catch {
    return {
      ok: false,
      response: apiError(400, "INVALID_JSON", "Malformed JSON request body"),
    };
  }
}
