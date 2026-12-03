import { NextResponse } from "next/server";
import { z } from "zod";
import { DEMO_MODE_COOKIE } from "@/lib/auth/session";
import { parseJsonBody } from "@/lib/api/route-helpers";
import { careerOSRepository } from "@/lib/db/repository";

const DemoModeSchema = z.object({
  mode: z.enum(["enter", "exit"]),
});

export async function POST(request: Request) {
  const parsed = await parseJsonBody(request, DemoModeSchema);
  if (!parsed.ok) return parsed.response;

  const response = NextResponse.json({
    ok: true,
    demoMode: parsed.data.mode === "enter",
  });

  if (parsed.data.mode === "enter") {
    await careerOSRepository.resetDemoDatabase("active_demo");
    response.cookies.set(DEMO_MODE_COOKIE, "1", {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 6,
    });
  } else {
    response.cookies.set(DEMO_MODE_COOKIE, "", {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });
  }

  return response;
}
