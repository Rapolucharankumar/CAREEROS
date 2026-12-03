import { cookies } from "next/headers";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { DEMO_USER_ID } from "@/lib/db/seed";

export const DEMO_MODE_COOKIE = "careeros_demo_mode";

export type RequestAccessContext =
  | {
      mode: "live";
      userId: string;
      email: string;
      fullName: string;
      authUser: User;
      supabase: SupabaseClient;
    }
  | {
      mode: "demo";
      userId: string;
    }
  | {
      mode: "unauthenticated";
    };

export async function getRequestAccessContext(): Promise<RequestAccessContext> {
  const cookieStore = await cookies();
  const isDemoCookie = cookieStore.get(DEMO_MODE_COOKIE)?.value === "1";

  const supabase = await createSupabaseServerClient();
  if (supabase) {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user && !isDemoCookie) {
        const metaName =
          (typeof user.user_metadata?.full_name === "string" && user.user_metadata.full_name) ||
          (typeof user.user_metadata?.name === "string" && user.user_metadata.name) ||
          user.email?.split("@")[0] ||
          "Student";

        return {
          mode: "live",
          userId: user.id,
          email: user.email ?? "",
          fullName: metaName,
          authUser: user,
          supabase,
        };
      }
    } catch {
      // Fall through to demo/unauthenticated check
    }
  }

  if (isDemoCookie) {
    return {
      mode: "demo",
      userId: DEMO_USER_ID,
    };
  }

  return { mode: "unauthenticated" };
}
