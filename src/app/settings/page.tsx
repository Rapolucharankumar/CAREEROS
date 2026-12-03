"use client";

import React, { useState } from "react";
import {
  Database,
  RotateCcw,
  Save,
  Settings,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useWorkspace } from "@/components/careeros/workspace-provider";
import {
  ModuleHeader,
  StatusPill,
  SurfacePanel,
} from "@/components/careeros/ui-primitives";

export default function SettingsPage() {
  const { snapshot, runAction, isMutating } = useWorkspace();
  const { profile, runtimeStatus } = snapshot;

  const [displayName, setDisplayName] = useState(profile.displayName);
  const [degreeProgram, setDegreeProgram] = useState(profile.degreeProgram);
  const [institution, setInstitution] = useState(profile.institution);
  const [graduationYear, setGraduationYear] = useState(String(profile.graduationYear));
  const [location, setLocation] = useState(profile.location);
  const [workMode, setWorkMode] = useState<"remote" | "hybrid" | "onsite">(
    profile.employmentPreferences.workMode
  );
  const [availability, setAvailability] = useState(
    profile.employmentPreferences.availability
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await runAction(
      "/api/settings",
      {
        displayName: displayName.trim(),
        degreeProgram: degreeProgram.trim(),
        institution: institution.trim(),
        graduationYear: Number(graduationYear) || 2027,
        location: location.trim(),
        workMode,
        availability: availability.trim(),
      },
      "PATCH"
    );
  };

  return (
    <div className="space-y-6">
      <ModuleHeader
        eyebrow="System · Settings"
        title="Profile Preferences, Persistence & Demo Controls"
        description="Manage unified student profile metadata, employment preferences, database persistence telemetry, and demonstration reset modes."
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Profile & Preferences Form */}
        <SurfacePanel className="lg:col-span-7" innerClassName="space-y-5">
          <div className="flex items-center gap-2">
            <Settings className="h-4 w-4 text-blue-400" />
            <h2 className="text-base font-semibold text-slate-50">
              Student Identity & Employment Preferences
            </h2>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="s-name" className="text-xs text-slate-300">
                  Full / Display Name
                </label>
                <Input
                  id="s-name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="bg-[#0B1120] border-white/10"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="s-degree" className="text-xs text-slate-300">
                  Degree Program
                </label>
                <Input
                  id="s-degree"
                  value={degreeProgram}
                  onChange={(e) => setDegreeProgram(e.target.value)}
                  className="bg-[#0B1120] border-white/10"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="s-inst" className="text-xs text-slate-300">
                  Institution
                </label>
                <Input
                  id="s-inst"
                  value={institution}
                  onChange={(e) => setInstitution(e.target.value)}
                  className="bg-[#0B1120] border-white/10"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="s-grad" className="text-xs text-slate-300">
                  Graduation Year
                </label>
                <Input
                  id="s-grad"
                  type="number"
                  value={graduationYear}
                  onChange={(e) => setGraduationYear(e.target.value)}
                  className="bg-[#0B1120] border-white/10"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="s-loc" className="text-xs text-slate-300">
                  Location
                </label>
                <Input
                  id="s-loc"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="bg-[#0B1120] border-white/10"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="s-avail" className="text-xs text-slate-300">
                  Availability Window
                </label>
                <Input
                  id="s-avail"
                  value={availability}
                  onChange={(e) => setAvailability(e.target.value)}
                  className="bg-[#0B1120] border-white/10"
                />
              </div>
              <div className="space-y-1.5">
                <span className="text-xs text-slate-300 block">Preferred Work Mode</span>
                <Select
                  value={workMode}
                  onValueChange={(v) => setWorkMode(v as "remote" | "hybrid" | "onsite")}
                >
                  <SelectTrigger className="bg-[#0B1120] border-white/10">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#0E1425] border-white/10 text-slate-100">
                    <SelectItem value="hybrid">Hybrid</SelectItem>
                    <SelectItem value="remote">Remote</SelectItem>
                    <SelectItem value="onsite">On-site</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <Button
                type="submit"
                disabled={isMutating}
                className="rounded-full bg-blue-600 hover:bg-blue-500 text-white px-5"
              >
                <Save className="mr-1.5 h-3.5 w-3.5" />
                Save Preferences
              </Button>
            </div>
          </form>
        </SurfacePanel>

        {/* Runtime Infrastructure & Demo Reset */}
        <div className="lg:col-span-5 space-y-5">
          <SurfacePanel innerClassName="space-y-4">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-emerald-400" />
              <h2 className="text-base font-semibold text-slate-50">
                Runtime Infrastructure Status
              </h2>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="rounded-xl border border-white/[0.06] bg-[#0B1120] p-3 flex items-center justify-between">
                <span className="text-slate-300">Database Persistence</span>
                <StatusPill
                  tone={runtimeStatus.persistenceMode === "supabase" ? "emerald" : "blue"}
                  icon={<ShieldCheck className="h-3 w-3" />}
                  label={
                    runtimeStatus.persistenceMode === "supabase"
                      ? "Supabase PostgreSQL + RLS"
                      : "Persistent Local JSON Store"
                  }
                />
              </div>

              <div className="rounded-xl border border-white/[0.06] bg-[#0B1120] p-3 flex items-center justify-between">
                <span className="text-slate-300">AI Orchestration Engine</span>
                <StatusPill
                  tone={runtimeStatus.aiMode === "gemini" ? "violet" : "amber"}
                  icon={<Sparkles className="h-3 w-3" />}
                  label={
                    runtimeStatus.aiMode === "gemini"
                      ? "Google Gemini API Active"
                      : "Deterministic Fallback Active"
                  }
                />
              </div>
            </div>

            <p className="text-[11px] text-slate-400 leading-relaxed">
              Schema migrations live in{" "}
              <code className="font-mono text-slate-300">
                supabase/migrations/001_initial_schema.sql
              </code>{" "}
              across all 22 normalized entities with Row Level Security policies. Supply{" "}
              <code className="font-mono text-slate-300">NEXT_PUBLIC_SUPABASE_URL</code>,{" "}
              <code className="font-mono text-slate-300">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>,{" "}
              <code className="font-mono text-slate-300">SUPABASE_SERVICE_ROLE_KEY</code>, and{" "}
              <code className="font-mono text-slate-300">GEMINI_API_KEY</code> in{" "}
              <code className="font-mono text-slate-300">.env.local</code> to switch to live
              cloud mode seamlessly.
            </p>
          </SurfacePanel>

          <SurfacePanel innerClassName="space-y-4">
            <h2 className="text-base font-semibold text-slate-50">
              Demonstration State Controls
            </h2>
            <p className="text-xs text-slate-400">
              Switch between Alex&apos;s active mid-journey workspace (ready to demonstrate the
              final milestone cascade) or a clean pre-onboarding slate.
            </p>

            <div className="flex flex-col gap-2.5">
              <Button
                variant="outline"
                disabled={isMutating}
                onClick={() => runAction("/api/workspace", { mode: "active_demo" })}
                className="justify-start border-white/10 bg-[#0B1120] hover:bg-white/[0.06] text-xs"
              >
                <RotateCcw className="mr-2 h-3.5 w-3.5 text-blue-400" />
                Reset to Alex Active Demo State (B.Tech CS → AI Engineer)
              </Button>
              <Button
                variant="outline"
                disabled={isMutating}
                onClick={() => runAction("/api/workspace", { mode: "fresh_onboarding" })}
                className="justify-start border-white/10 bg-[#0B1120] hover:bg-white/[0.06] text-xs"
              >
                <UserPlus className="mr-2 h-3.5 w-3.5 text-violet-400" />
                Reset to Fresh Pre-Onboarding Student Slate
              </Button>
            </div>
          </SurfacePanel>
        </div>
      </div>
    </div>
  );
}
