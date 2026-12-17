import { jsonErr, jsonOk } from "@/lib/api/http";
import { isSession, requireAgent } from "@/lib/auth/require-agent";
import { getPlatformSettings } from "@/lib/platform-settings";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export async function GET(req: Request) {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }
  const session = await requireAgent(req);
  if (!isSession(session)) return session;
  const settings = await getPlatformSettings();
  return jsonOk({ settings });
}

export async function PATCH() {
  return jsonErr(
    "Platform rate and wallets are managed by super admin only.",
    403,
    "ADMIN_ONLY",
  );
}
