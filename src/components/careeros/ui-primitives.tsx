"use client";

import React from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

export function SurfacePanel({
  children,
  className,
  innerClassName,
  bezel = true,
}: {
  children: React.ReactNode;
  className?: string;
  innerClassName?: string;
  bezel?: boolean;
}) {
  if (!bezel) {
    return (
      <div
        className={cn(
          "careeros-surface rounded-2xl border border-white/[0.08] p-5",
          className
        )}
      >
        {children}
      </div>
    );
  }

  return (
    <div className={cn("careeros-bezel", className)}>
      <div className={cn("careeros-bezel-core p-5", innerClassName)}>
        {children}
      </div>
    </div>
  );
}

export function ModuleHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string;
  title: string;
  description: string;
  actions?: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="flex flex-col gap-4 border-b border-white/[0.07] pb-6 sm:flex-row sm:items-end sm:justify-between"
    >
      <div className="space-y-2 max-w-2xl">
        <span className="inline-flex items-center gap-2 rounded-full border border-blue-500/25 bg-blue-500/10 px-3 py-1 font-mono text-[11px] uppercase tracking-[0.16em] text-blue-300">
          {eyebrow}
        </span>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-50 sm:text-3xl">
          {title}
        </h1>
        <p className="text-sm leading-relaxed text-slate-400">{description}</p>
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>
      ) : null}
    </motion.div>
  );
}

export function MetricTile({
  label,
  value,
  sublabel,
  accent = "blue",
  progress,
}: {
  label: string;
  value: string | number;
  sublabel: string;
  accent?: "blue" | "violet" | "emerald" | "amber";
  progress?: number;
}) {
  const accentMap = {
    blue: "from-blue-500 to-cyan-400 text-blue-400",
    violet: "from-violet-500 to-blue-400 text-violet-400",
    emerald: "from-emerald-500 to-teal-400 text-emerald-400",
    amber: "from-amber-500 to-orange-400 text-amber-400",
  };

  return (
    <div className="rounded-xl border border-white/[0.07] bg-[#0B1120] p-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-400">{label}</span>
        <span className={cn("font-mono text-xs font-semibold tabular-nums", accentMap[accent].split(" ")[2])}>
          {progress !== undefined ? `${progress}%` : "LIVE"}
        </span>
      </div>
      <div className="text-2xl font-semibold tracking-tight text-slate-50 tabular-nums">
        {value}
      </div>
      {progress !== undefined ? (
        <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
          <div
            className={cn("h-full rounded-full bg-gradient-to-r transition-all duration-500", accentMap[accent].split(" ").slice(0, 2).join(" "))}
            style={{ width: `${Math.max(4, Math.min(100, progress))}%` }}
          />
        </div>
      ) : null}
      <p className="text-xs text-slate-400 leading-snug">{sublabel}</p>
    </div>
  );
}

export function StatusPill({
  tone = "neutral",
  icon,
  label,
}: {
  tone?: "neutral" | "blue" | "violet" | "emerald" | "amber" | "rose";
  icon?: React.ReactNode;
  label: string;
}) {
  const toneClasses = {
    neutral: "border-white/10 bg-white/[0.04] text-slate-300",
    blue: "border-blue-500/25 bg-blue-500/10 text-blue-300",
    violet: "border-violet-500/25 bg-violet-500/10 text-violet-300",
    emerald: "border-emerald-500/25 bg-emerald-500/10 text-emerald-300",
    amber: "border-amber-500/25 bg-amber-500/10 text-amber-300",
    rose: "border-rose-500/25 bg-rose-500/10 text-rose-300",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap",
        toneClasses[tone]
      )}
    >
      {icon}
      {label}
    </span>
  );
}
