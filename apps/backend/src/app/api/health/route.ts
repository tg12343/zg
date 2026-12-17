import { jsonOk } from "@/lib/api/http";
import { isSupabaseConfigured } from "@/lib/supabase/env";


export async function GET() {
  return jsonOk({
    app: "zingpay",
    supabaseConfigured: isSupabaseConfigured(),
    mode: isSupabaseConfigured() ? "api+supabase" : "local-demo-store",
    time: new Date().toISOString(),
  });
}
