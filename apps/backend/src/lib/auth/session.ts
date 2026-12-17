import "server-only";

import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import type { Role } from "@/lib/types";
import { getSessionSecret } from "@/lib/supabase/env";

export const SESSION_COOKIE = "zingpay_session";

export type SessionPayload = {
  sub: string;
  phone: string;
  role: Role;
};

function secretKey() {
  return new TextEncoder().encode(getSessionSecret());
}

export async function signSession(payload: SessionPayload): Promise<string> {
  return new SignJWT({
    phone: payload.phone,
    role: payload.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secretKey());
}

export async function verifySessionToken(
  token: string,
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey());
    const sub = payload.sub;
    const phone = payload.phone;
    const role = payload.role;
    if (
      typeof sub !== "string" ||
      (typeof phone !== "string" && phone !== undefined) ||
      (role !== "user" && role !== "agent" && role !== "superadmin")
    ) {
      return null;
    }
    return { sub, phone: typeof phone === "string" ? phone : "", role };
  } catch {
    return null;
  }
}

function cookieOptions(maxAge: number) {
  const domain = process.env.COOKIE_DOMAIN?.trim() || undefined;
  // Cross-site API (Vercel frontends → VPS) needs None+Secure in production.
  const crossSite = Boolean(domain) || process.env.COOKIE_SAMESITE === "none";
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production" || crossSite,
    sameSite: (crossSite ? "none" : "lax") as "none" | "lax",
    path: "/",
    maxAge,
    ...(domain ? { domain } : {}),
  };
}

export async function setSessionCookie(payload: SessionPayload) {
  const token = await signSession(payload);
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, cookieOptions(60 * 60 * 24 * 7));
  return token;
}

/** Set cookie from an already-signed JWT (e.g. after cross-subdomain hop). */
export async function setSessionCookieFromToken(token: string) {
  const session = await verifySessionToken(token);
  if (!session) return null;
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, cookieOptions(60 * 60 * 24 * 7));
  return session;
}

export async function clearSessionCookie() {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, "", cookieOptions(0));
}

export async function getSession(): Promise<SessionPayload | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

/**
 * Resolve session for API routes.
 * Prefer Bearer when present (client stash after cross-port hop), and keep the
 * httpOnly cookie in sync — stale cookies caused agent APIs to see a user JWT.
 */
export async function getSessionFromRequest(
  req: Request,
): Promise<SessionPayload | null> {
  const auth = req.headers.get("authorization") || "";
  const bearer = auth.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
  if (bearer) {
    const fromBearer = await verifySessionToken(bearer);
    if (fromBearer) {
      const fromCookie = await getSession();
      if (
        !fromCookie ||
        fromCookie.sub !== fromBearer.sub ||
        fromCookie.role !== fromBearer.role
      ) {
        await setSessionCookieFromToken(bearer);
      }
      return fromBearer;
    }
  }

  return getSession();
}

export function requireRole(
  session: SessionPayload | null,
  roles: Role[],
): session is SessionPayload {
  return Boolean(session && roles.includes(session.role));
}
