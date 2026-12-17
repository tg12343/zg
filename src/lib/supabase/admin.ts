import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseSecretKey, getSupabaseUrl } from "./env";

/**
 * Privileged Supabase client — SERVER ONLY.
 * Bypasses RLS. Use only after our own auth checks in API routes.
 */
let admin: SupabaseClient | null = null;

export function getAdminDb(): SupabaseClient {
  if (admin) return admin;
  admin = createClient(getSupabaseUrl(), getSupabaseSecretKey(), {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: {
        "X-Client-Info": "doingpay-api",
      },
    },
  });
  return admin;
}
