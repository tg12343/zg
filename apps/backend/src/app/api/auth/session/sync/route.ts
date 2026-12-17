import { jsonErr, jsonOk } from "@/lib/api/http";
import { roleAllowedOnHost } from "@/lib/auth/portal-roles";
import {
  setSessionCookieFromToken,
  verifySessionToken,
} from "@/lib/auth/session";

/**
 * After login on www, land on app/agent/admin — host-only cookies do not follow.
 * Client posts the JWT so we set the cookie on this host (role must match portal).
 */
export async function POST(req: Request) {
  let body: { token?: string };
  try {
    body = await req.json();
  } catch {
    return jsonErr("Invalid JSON body.");
  }

  const token = String(body.token || "").trim();
  if (!token) return jsonErr("Missing session token.", 400);

  const session = await verifySessionToken(token);
  if (!session) return jsonErr("Invalid or expired session.", 401);

  const host = req.headers.get("host");
  if (!roleAllowedOnHost(host, session.role)) {
    return jsonErr("Session role not valid on this portal.", 403);
  }

  await setSessionCookieFromToken(token);

  return jsonOk({
    id: session.sub,
    phone: session.phone,
    role: session.role,
  });
}
