"use client";

import React, { useState } from "react";
import {
  Bookmark,
  CheckCircle2,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
  Trophy,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/components/careeros/workspace-provider";
import {
  ModuleHeader,
  StatusPill,
  SurfacePanel,
} from "@/components/careeros/ui-primitives";

const CATEGORIES = ["all", "hackathon", "competition", "workshop", "event", "challenge"] as const;

export default function OpportunitiesPage() {
  const { snapshot, runAction, isMutating } = useWorkspace();
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("all");

  const filtered =
    category === "all"
      ? snapshot.opportunities
      : snapshot.opportunities.filter((o) => o.category === category);

  return (
    <div className="space-y-6">
      <ModuleHeader
        eyebrow="Module 05 · Opportunities"
        title="Hackathons, Competitions & Technical Events"
        description="Opportunities dynamically ranked by your verified skills and career goal. Public programs link to official portals; illustrative events are explicitly marked as Demo Samples."
        actions={
          <Button
            size="sm"
            disabled={isMutating}
            onClick={() => runAction("/api/opportunities", { action: "refresh" })}
            className="rounded-full bg-blue-600 hover:bg-blue-500 text-white"
          >
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            Recalculate Fit Scores
          </Button>
        }
      />

      {/* Category Filter */}
      <div className="flex flex-wrap items-center gap-2">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`rounded-full px-3.5 py-1.5 text-xs capitalize border transition-colors cursor-pointer ${
              category === cat
                ? "border-blue-500/45 bg-blue-500/20 text-blue-200"
                : "border-white/10 bg-[#0B1120] text-slate-400 hover:text-slate-200"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Opportunities Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {filtered.map((opp) => {
          const isVerified = opp.sourceType === "verified_program";
          const eligibilityTone =
            opp.match.eligibilityStatus === "eligible"
              ? "emerald"
              : opp.match.eligibilityStatus === "stretch"
              ? "amber"
              : "neutral";

          return (
            <SurfacePanel key={opp.id} innerClassName="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill
                      tone={isVerified ? "emerald" : "amber"}
                      icon={<ShieldCheck className="h-3 w-3" />}
                      label={isVerified ? "Verified Public Program" : "Sample Demo Record"}
                    />
                    <StatusPill tone="violet" label={opp.category} />
                    <StatusPill
                      tone={eligibilityTone}
                      label={opp.match.eligibilityStatus.replace("_", " ")}
                    />
                  </div>
                  <h2 className="text-base font-semibold text-slate-50">{opp.title}</h2>
                  <p className="text-xs text-slate-400">
                    {opp.organizer} · {opp.locationMode}
                  </p>
                </div>

                <div className="text-right shrink-0">
                  <div className="font-mono text-2xl font-semibold text-blue-400 tabular-nums">
                    {opp.match.matchScore}%
                  </div>
                  <div className="text-[10px] font-mono text-slate-400">FIT SCORE</div>
                </div>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">{opp.description}</p>

              <div className="rounded-xl border border-white/[0.06] bg-[#0B1120] p-3 space-y-1.5 text-xs">
                <div>
                  <span className="text-slate-400">Why it matches: </span>
                  <span className="text-slate-200">{opp.match.matchReason}</span>
                </div>
                <div>
                  <span className="text-slate-400">Eligibility: </span>
                  <span className="text-slate-200">{opp.eligibility}</span>
                </div>
                <div className="flex flex-wrap gap-4 pt-1 text-[11px] text-slate-400">
                  <span>Deadline: <strong className="text-slate-200">{opp.deadline}</strong></span>
                  <span>Benefit: <strong className="text-slate-200">{opp.prizeOrBenefit}</strong></span>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {opp.requiredSkills.map((sk) => (
                  <span
                    key={sk}
                    className="rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[11px] text-slate-300"
                  >
                    {sk}
                  </span>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={isMutating}
                    onClick={() =>
                      runAction("/api/opportunities", {
                        action: "bookmark",
                        opportunityId: opp.id,
                        bookmarkStatus:
                          opp.match.bookmarkStatus === "saved" ? "recommended" : "saved",
                      })
                    }
                    className="rounded-full border-white/10 text-xs"
                  >
                    <Bookmark className="mr-1.5 h-3.5 w-3.5 text-blue-400" />
                    {opp.match.bookmarkStatus === "saved" ? "Saved" : "Save"}
                  </Button>
                  <Button
                    size="sm"
                    disabled={isMutating}
                    onClick={() =>
                      runAction("/api/opportunities", {
                        action: "bookmark",
                        opportunityId: opp.id,
                        bookmarkStatus: "applied",
                      })
                    }
                    className={
                      opp.match.bookmarkStatus === "applied"
                        ? "rounded-full bg-emerald-600/80 hover:bg-emerald-600 text-white text-xs"
                        : "rounded-full bg-blue-600 hover:bg-blue-500 text-white text-xs"
                    }
                  >
                    <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                    {opp.match.bookmarkStatus === "applied" ? "Applied / Entered" : "Mark Applied"}
                  </Button>
                </div>

                {opp.applicationUrl ? (
                  <a
                    href={opp.applicationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300"
                  >
                    Official Portal <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                    <Trophy className="h-3 w-3" /> Demo Simulation Entry
                  </span>
                )}
              </div>
            </SurfacePanel>
          );
        })}
      </div>
    </div>
  );
}
