"use client";

import React, { useState } from "react";
import {
  Bot,
  CheckCircle2,
  Cpu,
  Play,
  Send,
  Sparkles,
  User,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useWorkspace } from "@/components/careeros/workspace-provider";
import {
  ModuleHeader,
  StatusPill,
  SurfacePanel,
} from "@/components/careeros/ui-primitives";
import type { CareerOSWorkspaceSnapshot, AIProposedAction } from "@/lib/types/careeros";

const QUICK_PROMPTS = [
  "I want to become an AI Engineer. What are my gaps and roadmap?",
  "I completed my machine learning project milestone.",
  "How competitive is my resume for AI Engineering internships?",
  "Which hackathon or job role should I target next?",
];

interface AgentMessageResponse {
  snapshot: CareerOSWorkspaceSnapshot;
  proposedActions: AIProposedAction[];
}

export default function AgentPage() {
  const { snapshot, runAction, setSnapshotDirect, isMutating } = useWorkspace();
  const { conversation, aiActions, profile, activeGoal, progress, skills, projects } =
    snapshot;

  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending || isMutating) return;
    setSending(true);
    setInput("");
    try {
      const res = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "send_message", message: trimmed }),
      });
      if (res.ok) {
        const json = (await res.json()) as AgentMessageResponse;
        setSnapshotDirect(json.snapshot);
      }
    } finally {
      setSending(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const topGaps = skills.filter((s) => s.gap > 0).sort((a, b) => b.gap - a.gap).slice(0, 4);
  const activeProject = projects.find((p) => p.status === "in_progress") ?? projects[0];

  return (
    <div className="space-y-6">
      <ModuleHeader
        eyebrow="Module 08 · AI Career Agent"
        title="Contextual Career Intelligence Command Agent"
        description="Grounded in your live student profile, skills, roadmap, projects, and matches. Ask career questions or approve one-click cross-module actions."
        actions={
          <StatusPill
            tone="violet"
            icon={<Cpu className="h-3 w-3" />}
            label={
              snapshot.runtimeStatus.aiMode === "gemini"
                ? "Google Gemini Connected"
                : "Deterministic Intelligence Fallback"
            }
          />
        }
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Conversation & Executable Actions Pane */}
        <SurfacePanel className="lg:col-span-8" innerClassName="flex flex-col gap-4 h-[680px]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-3">
            <div className="flex items-center gap-2">
              <Bot className="h-4 w-4 text-violet-400" />
              <span className="text-sm font-semibold text-slate-100">
                {conversation.title}
              </span>
            </div>
            <span className="font-mono text-[11px] text-slate-400">
              {conversation.messages.length} messages · Context-Synced
            </span>
          </div>

          {/* Quick Prompt Chips */}
          <div className="flex flex-wrap gap-2">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={sending || isMutating}
                onClick={() => void sendMessage(q)}
                className="rounded-full border border-white/10 bg-[#0B1120] px-3 py-1 text-[11px] text-slate-300 hover:border-violet-500/40 hover:text-white transition-colors cursor-pointer text-left"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Message Feed */}
          <div className="flex-1 overflow-y-auto space-y-4 pr-1">
            {conversation.messages.map((msg) => {
              const isUser = msg.role === "user";
              return (
                <div
                  key={msg.id}
                  className={`flex gap-3 ${isUser ? "justify-end" : "justify-start"}`}
                >
                  {!isUser ? (
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-violet-500/20 border border-violet-500/30 text-violet-300 mt-0.5">
                      <Bot className="h-3.5 w-3.5" />
                    </div>
                  ) : null}

                  <div
                    className={`max-w-[88%] rounded-2xl p-4 space-y-3 text-xs leading-relaxed ${
                      isUser
                        ? "bg-blue-600/20 border border-blue-500/30 text-slate-100"
                        : "bg-[#0B1120] border border-white/[0.08] text-slate-200"
                    }`}
                  >
                    <div className="whitespace-pre-wrap">{msg.content}</div>

                    {msg.suggestedActions && msg.suggestedActions.length > 0 ? (
                      <div className="space-y-2 pt-2 border-t border-white/[0.07]">
                        <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-violet-300">
                          <Zap className="h-3 w-3" />
                          Approved Action Triggers
                        </div>
                        <div className="space-y-2">
                          {msg.suggestedActions.map((act) => {
                            const executed = msg.executedActionIds?.includes(act.id);
                            return (
                              <div
                                key={act.id}
                                className="rounded-xl border border-white/[0.08] bg-[#070B16] p-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
                              >
                                <div className="space-y-0.5">
                                  <div className="font-semibold text-slate-100">
                                    {act.label}
                                  </div>
                                  <p className="text-[11px] text-slate-400">
                                    {act.description}
                                  </p>
                                </div>
                                <Button
                                  size="sm"
                                  disabled={isMutating || executed}
                                  onClick={() =>
                                    runAction("/api/agent", {
                                      action: "execute_action",
                                      actionId: act.id,
                                      directAction: {
                                        actionType: act.actionType,
                                        payload: act.payload,
                                        label: act.label,
                                      },
                                    })
                                  }
                                  className={
                                    executed
                                      ? "rounded-full bg-emerald-600/25 border border-emerald-500/40 text-emerald-300 shrink-0 text-xs"
                                      : "rounded-full bg-violet-600 hover:bg-violet-500 text-white shrink-0 text-xs"
                                  }
                                >
                                  {executed ? (
                                    <>
                                      <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                                      Executed
                                    </>
                                  ) : (
                                    <>
                                      <Play className="mr-1.5 h-3 w-3" />
                                      Approve & Execute
                                    </>
                                  )}
                                </Button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ) : null}
                  </div>

                  {isUser ? (
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-500/20 border border-blue-500/30 text-blue-300 mt-0.5">
                      <User className="h-3.5 w-3.5" />
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>

          {/* Input Bar */}
          <form onSubmit={handleFormSubmit} className="flex items-center gap-2 pt-2 border-t border-white/[0.07]">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder='Ask CareerOS Agent (e.g. "I completed my machine learning project milestone")...'
              aria-label="Message AI Career Agent"
              disabled={sending}
              className="bg-[#0B1120] border-white/10 text-xs h-10 rounded-full px-4"
            />
            <Button
              type="submit"
              disabled={sending || !input.trim()}
              className="rounded-full bg-blue-600 hover:bg-blue-500 text-white h-10 px-5 shrink-0"
            >
              <Send className="h-3.5 w-3.5 mr-1.5" />
              {sending ? "Thinking..." : "Send"}
            </Button>
          </form>
        </SurfacePanel>

        {/* Live Context Inspector & Executed Action Log */}
        <div className="lg:col-span-4 space-y-5">
          <SurfacePanel innerClassName="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-blue-400" />
                <h2 className="text-sm font-semibold text-slate-100">
                  Live Context Window
                </h2>
              </div>
              <span className="font-mono text-xs text-blue-400">
                {progress.overallReadinessScore}% ready
              </span>
            </div>

            <div className="rounded-xl border border-white/[0.06] bg-[#0B1120] p-3 space-y-1.5 text-xs">
              <div className="text-slate-100 font-medium">
                {profile.displayName} · {profile.degreeProgram}
              </div>
              <div className="text-slate-400">
                Goal: <strong className="text-blue-300">{activeGoal?.targetRole ?? "Unset"}</strong>
              </div>
              <div className="text-slate-400">
                Active Build: <strong className="text-slate-200">{activeProject?.title ?? "None"}</strong>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-mono uppercase text-slate-400">
                Gaps Exposed to Agent
              </div>
              {topGaps.map((g) => (
                <div
                  key={g.id}
                  className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-[#0B1120] px-3 py-2 text-xs"
                >
                  <span className="text-slate-200">{g.name}</span>
                  <span className="font-mono text-amber-300">
                    {g.proficiency}/{g.targetProficiency} (-{g.gap})
                  </span>
                </div>
              ))}
            </div>
          </SurfacePanel>

          <SurfacePanel innerClassName="space-y-3">
            <h2 className="text-sm font-semibold text-slate-100">
              Executed Agent Actions ({aiActions.filter((a) => a.status === "executed").length})
            </h2>
            <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
              {aiActions.filter((a) => a.status === "executed").length > 0 ? (
                aiActions
                  .filter((a) => a.status === "executed")
                  .map((act) => (
                    <div
                      key={act.id}
                      className="rounded-xl border border-emerald-500/20 bg-[#0B1120] p-3 space-y-1 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-emerald-300 truncate">
                          {act.actionLabel}
                        </span>
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                      </div>
                      <p className="text-[11px] text-slate-300">{act.executionSummary}</p>
                    </div>
                  ))
              ) : (
                <p className="text-xs text-slate-400">
                  Approve an action inside the conversation to verify cross-module execution.
                </p>
              )}
            </div>
          </SurfacePanel>
        </div>
      </div>
    </div>
  );
}
