import { jsonOk } from "@/lib/api/http";
import { clearSessionCookie } from "@/lib/auth/session";


export async function POST() {
  await clearSessionCookie();
  return jsonOk({ loggedOut: true });
}
