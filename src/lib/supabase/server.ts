import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getPublicSupabaseEnv } from "./env";

// For route handlers / server actions, where refreshed cookies can be written.
// Add the Supabase session-refresh proxy before authenticated server components.
export async function createClient() {
  const cookieStore = await cookies();
  const { url, key } = getPublicSupabaseEnv();
  return createServerClient(url, key, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (entries) => {
        entries.forEach(({ name, value, options }) => {
          cookieStore.set(name, value, options);
        });
      },
    },
  });
}
