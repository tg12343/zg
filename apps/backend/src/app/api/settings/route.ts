import { jsonErr, jsonOk } from "@/lib/api/http";
import { getPlatformSettings } from "@/lib/platform-settings";
import { isSupabaseConfigured } from "@/lib/supabase/env";

/** Public platform rates / deposit mins for all portals. */
export async function GET() {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }
  const settings = await getPlatformSettings();
  return jsonOk({ settings });
}
