import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { connection } from "next/server";
import { Suspense } from "react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { getWorkspaceSnapshot } from "@/lib/services/career-intelligence";
import { WorkspaceProvider } from "@/components/careeros/workspace-provider";
import { AppShell } from "@/components/careeros/app-shell";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "CareerOS — AI-Powered Career Operating System",
  description:
    "Unified intelligent career operating system connecting discovery, roadmaps, upskilling, project showcases, opportunities, identity, jobs, and an executive AI Career Agent.",
};

function BootSkeleton() {
  return (
    <div className="min-h-[100dvh] bg-[#060913] text-slate-200 flex items-center justify-center p-6">
      <div className="w-full max-w-md careeros-bezel">
        <div className="careeros-bezel-core p-6 space-y-3">
          <div className="text-xs font-mono uppercase tracking-[0.2em] text-blue-400">
            CAREEROS // INITIALIZING WORKSPACE
          </div>
          <div className="h-2 w-full rounded-full bg-white/5 overflow-hidden">
            <div className="h-full w-2/3 bg-gradient-to-r from-blue-500 to-violet-500 animate-pulse rounded-full" />
          </div>
          <p className="text-xs text-slate-400">
            Verifying session and loading student workspace...
          </p>
        </div>
      </div>
    </div>
  );
}

async function WorkspaceHydrator({ children }: { children: React.ReactNode }) {
  await connection();
  const initialSnapshot = await getWorkspaceSnapshot();

  if (!initialSnapshot) {
    return <>{children}</>;
  }

  return (
    <WorkspaceProvider initialSnapshot={initialSnapshot}>
      <AppShell>{children}</AppShell>
    </WorkspaceProvider>
  );
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} dark h-full`}
    >
      <body className="min-h-[100dvh] flex flex-col font-sans selection:bg-blue-500/30 selection:text-blue-100">
        <TooltipProvider delayDuration={200}>
          <Suspense fallback={<BootSkeleton />}>
            <WorkspaceHydrator>{children}</WorkspaceHydrator>
          </Suspense>
        </TooltipProvider>
      </body>
    </html>
  );
}
