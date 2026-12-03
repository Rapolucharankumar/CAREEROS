import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, parseJsonBody, requireApiAccess } from "@/lib/api/route-helpers";
import { executeAgentAction, sendAgentMessage } from "@/lib/services/career-intelligence";

const AgentActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("send_message"),
    message: z.string().min(1).max(2000),
  }),
  z.object({
    action: z.literal("execute_action"),
    actionId: z.string().min(1),
    directAction: z
      .object({
        actionType: z.string().min(1),
        payload: z.record(z.string(), z.unknown()),
        label: z.string().optional(),
      })
      .optional(),
  }),
]);

export async function POST(request: Request) {
  const auth = await requireApiAccess();
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request, AgentActionSchema);
  if (!parsed.ok) return parsed.response;

  try {
    if (parsed.data.action === "send_message") {
      return NextResponse.json(await sendAgentMessage(parsed.data.message));
    }
    return NextResponse.json(
      await executeAgentAction(parsed.data.actionId, parsed.data.directAction)
    );
  } catch (err) {
    return apiError(
      500,
      "AGENT_ACTION_ERROR",
      err instanceof Error ? err.message : "AI Career Agent operation failed"
    );
  }
}
