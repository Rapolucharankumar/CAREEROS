"use client";

import React from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Circle,
  ArrowRight,
  RotateCcw,
  Sparkles,
  UserPlus,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "./workspace-provider";

export function DemoJourneySheet({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const { snapshot, runAction, isMutating } = useWorkspace();
  const completedCount = snapshot.demoJourney.filter((s) => s.completed).length;
  const isDemo = snapshot.accessMode === "demo";

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-lg bg-[#080D1A] border-l border-white/[0.08] text-slate-100 overflow-y-auto"
      >
        <SheetHeader className="border-b border-white/[0.08] pb-4">
          <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.16em] text-blue-400">
            <Sparkles className="h-3.5 w-3.5 text-violet-400" />
            {isDemo ? "Isolated Demo Walkthrough" : "Live Student Journey Progress"}
          </div>
          <SheetTitle className="text-lg text-slate-50">
            {snapshot.profile.displayName} · Progress Checklist ({completedCount}/13)
          </SheetTitle>
          <SheetDescription className="text-xs text-slate-400">
            Live verification milestones computed directly from your persisted CareerOS workspace.
          </SheetDescription>
        </SheetHeader>

        <div className="p-4 space-y-4">
          {isDemo ? (
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={isMutating}
                onClick={() => runAction("/api/workspace", { mode: "active_demo" })}
                className="border-white/10 bg-white/[0.03] text-xs hover:bg-white/[0.08]"
              >
                <RotateCcw className="h-3.5 w-3.5 mr-1.5 text-blue-400" />
                Reset: Alex Demo
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={isMutating}
                onClick={() => runAction("/api/workspace", { mode: "fresh_onboarding" })}
                className="border-white/10 bg-white/[0.03] text-xs hover:bg-white/[0.08]"
              >
                <UserPlus className="h-3.5 w-3.5 mr-1.5 text-violet-400" />
                Reset: Fresh Demo
              </Button>
            </div>
          ) : null}

          <ol className="space-y-2">
            {snapshot.demoJourney.map((item) => (
              <li
                key={item.step}
                className="rounded-xl border border-white/[0.07] bg-[#0D1425] p-3 flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  {item.completed ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <Circle className="h-4 w-4 text-slate-500 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] text-slate-500">
                        {String(item.step).padStart(2, "0")}
                      </span>
                      <span className="text-xs font-medium text-slate-100 truncate">
                        {item.title}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5 truncate">{item.detail}</p>
                  </div>
                </div>

                <Link
                  href={item.href}
                  onClick={() => onOpenChange(false)}
                  className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] text-blue-300 hover:bg-blue-500/15"
                >
                  <span>{item.module}</span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </li>
            ))}
          </ol>
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function DemoJourneyTrigger() {
  const [open, setOpen] = React.useState(false);
  const { snapshot } = useWorkspace();
  const completedCount = snapshot.demoJourney.filter((s) => s.completed).length;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-3 py-1.5 text-xs font-medium text-violet-200 hover:bg-violet-500/20 transition-colors cursor-pointer"
      >
        <Sparkles className="h-3.5 w-3.5 text-violet-400" />
        <span className="hidden sm:inline">
          {snapshot.accessMode === "demo" ? "Demo Journey" : "Journey"}
        </span>
        <span className="font-mono text-[11px] text-violet-300 tabular-nums">
          {completedCount}/13
        </span>
      </button>
      <DemoJourneySheet open={open} onOpenChange={setOpen} />
    </>
  );
}
