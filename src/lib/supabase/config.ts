import { PersistenceMode } from "@/lib/types/careeros";

export interface SupabaseEnvConfig {
  url: string | null;
  anonKey: string | null;
  serviceRoleKey: string | null;
  configured: boolean;
  persistenceMode: PersistenceMode;
}

export function getSupabaseConfig(): SupabaseEnvConfig {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || null;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || null;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || null;
  const override = process.env.CAREEROS_PERSISTENCE_MODE?.trim().toLowerCase();

  const configured = Boolean(url && anonKey);
  let persistenceMode: PersistenceMode = "demo_local";

  if (override === "supabase" && configured) {
    persistenceMode = "supabase";
  } else if (override !== "local" && configured && serviceRoleKey) {
    persistenceMode = "supabase";
  }

  return {
    url,
    anonKey,
    serviceRoleKey,
    configured,
    persistenceMode,
  };
}
