"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Cpu,
  Lock,
  Mail,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SurfacePanel, StatusPill } from "@/components/careeros/ui-primitives";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export default function AuthPage() {
  const router = useRouter();
  const [tab, setTab] = useState("signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setErrorMsg("Supabase client configuration is missing in environment variables.");
      return;
    }

    setLoading(true);
    try {
      await fetch("/api/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "exit" }),
      });

      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setErrorMsg(error.message);
        return;
      }

      router.push("/");
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to sign in.");
    } finally {
      setLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setErrorMsg("Supabase client configuration is missing in environment variables.");
      return;
    }

    if (password.length < 6) {
      setErrorMsg("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);
    try {
      await fetch("/api/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "exit" }),
      });

      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: fullName.trim() || email.split("@")[0],
          },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (error) {
        setErrorMsg(error.message);
        return;
      }

      if (data.session) {
        router.push("/discover");
        router.refresh();
        return;
      }

      setInfoMsg(
        "Account created! Check your email inbox and click the confirmation link, then sign in."
      );
      setTab("signin");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Sign up failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleEnterDemoMode = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await fetch("/api/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "enter" }),
      });
      if (!res.ok) throw new Error("Could not enter Demo Mode");
      router.push("/");
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Demo activation failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] flex flex-col items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-violet-600 shadow-lg">
            <Cpu className="h-5 w-5 text-white" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
            CAREEROS
          </h1>
          <p className="text-xs text-slate-400 max-w-sm">
            Sign in with your real student account backed by Supabase Auth & PostgreSQL RLS, or
            explicitly launch isolated Demo Mode.
          </p>
        </div>

        <SurfacePanel innerClassName="space-y-5">
          {errorMsg ? (
            <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 flex items-start gap-2.5 text-xs text-rose-200">
              <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          ) : null}

          {infoMsg ? (
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 flex items-start gap-2.5 text-xs text-emerald-200">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{infoMsg}</span>
            </div>
          ) : null}

          <Tabs value={tab} onValueChange={setTab} className="space-y-4">
            <TabsList className="grid w-full grid-cols-2 bg-[#070B16] border border-white/[0.08] p-1 rounded-xl">
              <TabsTrigger value="signin" className="rounded-lg text-xs">
                Sign In
              </TabsTrigger>
              <TabsTrigger value="signup" className="rounded-lg text-xs">
                Create Account
              </TabsTrigger>
            </TabsList>

            <TabsContent value="signin">
              <form onSubmit={handleSignIn} className="space-y-3.5">
                <div className="space-y-1.5">
                  <label htmlFor="signin-email" className="text-xs text-slate-300">
                    Email
                  </label>
                  <div className="relative">
                    <Mail className="h-3.5 w-3.5 text-slate-500 absolute left-3 top-3" />
                    <Input
                      id="signin-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="student@university.edu"
                      className="pl-9 bg-[#0B1120] border-white/10 text-xs"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="signin-password" className="text-xs text-slate-300">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="h-3.5 w-3.5 text-slate-500 absolute left-3 top-3" />
                    <Input
                      id="signin-password"
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="pl-9 bg-[#0B1120] border-white/10 text-xs"
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-full bg-blue-600 hover:bg-blue-500 text-white text-xs"
                >
                  {loading ? "Signing in..." : "Sign In to CareerOS"}
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="signup">
              <form onSubmit={handleSignUp} className="space-y-3.5">
                <div className="space-y-1.5">
                  <label htmlFor="signup-name" className="text-xs text-slate-300">
                    Full Name
                  </label>
                  <Input
                    id="signup-name"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your full name"
                    className="bg-[#0B1120] border-white/10 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="signup-email" className="text-xs text-slate-300">
                    Email
                  </label>
                  <Input
                    id="signup-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@university.edu"
                    className="bg-[#0B1120] border-white/10 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="signup-password" className="text-xs text-slate-300">
                    Password (min 6 characters)
                  </label>
                  <Input
                    id="signup-password"
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Create a secure password"
                    className="bg-[#0B1120] border-white/10 text-xs"
                  />
                </div>

                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-full bg-blue-600 hover:bg-blue-500 text-white text-xs"
                >
                  <UserPlus className="mr-1.5 h-3.5 w-3.5" />
                  {loading ? "Creating account..." : "Create Student Account"}
                </Button>
              </form>
            </TabsContent>
          </Tabs>

          {/* Isolated Demo Mode Card */}
          <div className="border-t border-white/[0.08] pt-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <StatusPill
                tone="amber"
                icon={<Sparkles className="h-3 w-3" />}
                label="Isolated Demo Mode"
              />
              <span className="text-[10px] font-mono text-slate-500">SAMPLE DATA</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Want to preview CareerOS immediately without creating an account? Launch isolated
              Demo Mode using fictional sample student data (never saved to real student accounts).
            </p>
            <Button
              type="button"
              variant="outline"
              disabled={loading}
              onClick={handleEnterDemoMode}
              className="w-full rounded-full border-amber-500/30 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20 text-xs"
            >
              Launch Isolated Demo Mode (Sample Student: Alex)
            </Button>
          </div>
        </SurfacePanel>
      </div>
    </div>
  );
}
