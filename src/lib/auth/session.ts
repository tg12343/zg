import "server-only";

import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import type { Role } from "@/lib/types";
import { getSessionSecret } from "@/lib/supabase/env";

export const SESSION_COOKIE = "doingpay_session";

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
      (role !== "user" && role !== "admin" && role !== "superadmin")
    ) {
      return null;
    }
    return { sub, phone: typeof phone === "string" ? phone : "", role };
  } catch {
    return null;
  }
}

export async function setSessionCookie(payload: SessionPayload) {
  const token = await signSession(payload);
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearSessionCookie() {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function getSession(): Promise<SessionPayload | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export function requireRole(
  session: SessionPayload | null,
  roles: Role[],
): session is SessionPayload {
  return Boolean(session && roles.includes(session.role));
}
