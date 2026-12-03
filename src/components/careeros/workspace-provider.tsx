"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, Sparkles, X, AlertCircle, Cpu } from "lucide-react";
import type {
  AIEngineMode,
  CareerOSWorkspaceSnapshot,
  IntelligenceCascadeResult,
} from "@/lib/types/careeros";

interface CascadeNotice {
  id: string;
  message: string;
  steps: string[];
  aiEngineUsed?: AIEngineMode;
  aiFallbackReason?: string;
}

interface WorkspaceContextValue {
  snapshot: CareerOSWorkspaceSnapshot;
  isMutating: boolean;
  errorMessage: string | null;
  lastCascade: CascadeNotice | null;
  clearCascade: () => void;
  clearError: () => void;
  refreshSnapshot: () => Promise<void>;
  runAction: <T = IntelligenceCascadeResult>(
    endpoint: string,
    payload: Record<string, unknown>,
    method?: "POST" | "PATCH"
  ) => Promise<T | null>;
  setSnapshotDirect: (next: CareerOSWorkspaceSnapshot) => void;
  recordCascade: (
    message: string,
    steps: string[],
    aiEngineUsed?: AIEngineMode,
    aiFallbackReason?: string
  ) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({
  initialSnapshot,
  children,
}: {
  initialSnapshot: CareerOSWorkspaceSnapshot;
  children: React.ReactNode;
}) {
  const [snapshot, setSnapshot] = useState<CareerOSWorkspaceSnapshot>(initialSnapshot);
  const [isMutating, setIsMutating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastCascade, setLastCascade] = useState<CascadeNotice | null>(null);

  const clearCascade = useCallback(() => setLastCascade(null), []);
  const clearError = useCallback(() => setErrorMessage(null), []);

  const recordCascade = useCallback(
    (
      message: string,
      steps: string[],
      aiEngineUsed?: AIEngineMode,
      aiFallbackReason?: string
    ) => {
      setLastCascade({
        id: `${Date.now()}`,
        message,
        steps,
        aiEngineUsed,
        aiFallbackReason,
      });
    },
    []
  );

  const refreshSnapshot = useCallback(async () => {
    try {
      const res = await fetch("/api/workspace", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to reload workspace");
      const data = (await res.json()) as CareerOSWorkspaceSnapshot;
      setSnapshot(data);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to refresh workspace");
    }
  }, []);

  const runAction = useCallback(
    async <T = IntelligenceCascadeResult>(
      endpoint: string,
      payload: Record<string, unknown>,
      method: "POST" | "PATCH" = "POST"
    ): Promise<T | null> => {
      setIsMutating(true);
      setErrorMessage(null);
      try {
        const res = await fetch(endpoint, {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json?.error?.message ?? "Request failed");
        }
        if (json && typeof json === "object" && "snapshot" in json) {
          const result = json as IntelligenceCascadeResult;
          setSnapshot(result.snapshot);
          if (result.message) {
            recordCascade(
              result.message,
              result.cascadeSteps ?? [],
              result.aiEngineUsed,
              result.aiFallbackReason
            );
          }
        }
        return json as T;
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : "Action failed");
        return null;
      } finally {
        setIsMutating(false);
      }
    },
    [recordCascade]
  );

  return (
    <WorkspaceContext.Provider
      value={{
        snapshot,
        isMutating,
        errorMessage,
        lastCascade,
        clearCascade,
        clearError,
        refreshSnapshot,
        runAction,
        setSnapshotDirect: setSnapshot,
        recordCascade,
      }}
    >
      {children}

      {/* Floating Cross-Module Intelligence Cascade Banner */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-md w-[calc(100vw-2rem)] pointer-events-none">
        <AnimatePresence>
          {errorMessage ? (
            <motion.div
              key="err-toast"
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              className="pointer-events-auto rounded-xl border border-rose-500/35 bg-[#160D14]/95 p-4 shadow-2xl backdrop-blur-xl"
            >
              <div className="flex items-start gap-3">
                <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
                <div className="flex-1 text-xs text-rose-100">{errorMessage}</div>
                <button
                  onClick={clearError}
                  aria-label="Dismiss error"
                  className="text-rose-300 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </motion.div>
          ) : null}

          {lastCascade ? (
            <motion.div
              key={lastCascade.id}
              initial={{ opacity: 0, y: 20, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="pointer-events-auto rounded-2xl border border-blue-500/30 bg-[#0A1120]/95 p-4 shadow-2xl backdrop-blur-xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-blue-300">
                  <Sparkles className="h-3.5 w-3.5 text-violet-400" />
                  <span>CareerOS Update</span>
                </div>
                <button
                  onClick={clearCascade}
                  aria-label="Close intelligence cascade alert"
                  className="rounded-md p-0.5 text-slate-400 hover:bg-white/5 hover:text-slate-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="mt-1.5 text-xs font-medium text-slate-100">
                {lastCascade.message}
              </p>
              {lastCascade.aiEngineUsed ? (
                <div className="mt-1.5 flex items-center gap-1.5 text-[10px] font-mono">
                  <Cpu className="h-3 w-3 text-violet-400" />
                  <span
                    className={
                      lastCascade.aiEngineUsed === "gemini"
                        ? "text-emerald-300"
                        : "text-amber-300"
                    }
                  >
                    {lastCascade.aiEngineUsed === "gemini"
                      ? "AI Engine: Live Google Gemini"
                      : `AI Fallback Used (${lastCascade.aiFallbackReason ?? "unavailable"})`}
                  </span>
                </div>
              ) : null}
              {lastCascade.steps.length > 0 ? (
                <ul className="mt-2.5 space-y-1 border-t border-white/[0.08] pt-2">
                  {lastCascade.steps.map((step, i) => (
                    <li key={i} className="flex items-start gap-2 text-[11px] text-slate-300">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error("useWorkspace must be used inside WorkspaceProvider");
  }
  return ctx;
}
