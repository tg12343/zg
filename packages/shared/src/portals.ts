/**
 * Portal origins — each frontend is its own Vercel project / local port.
 * Backend is separate (VPS) via NEXT_PUBLIC_API_URL.
 *
 * IMPORTANT: Next only inlines NEXT_PUBLIC_* with static property access
 * (`process.env.NEXT_PUBLIC_APP_URL`). Dynamic `process.env[key]` stays
 * empty in the browser and used to fall back to localhost after login.
 */

export type PortalId = "www" | "app" | "agent" | "admin";

function stripSlash(url: string) {
  return url.replace(/\/$/, "");
}

function envUrl(raw: string | undefined) {
  return raw ? stripSlash(raw) : "";
}

/** Absolute API origin. Empty → same-origin `/api` (avoid in split deploy). */
export function apiOrigin(): string {
  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    if (host !== "localhost" && host !== "127.0.0.1") {
      return window.location.origin.replace(/\/$/, "");
    }
  }
  const fromEnv = envUrl(process.env.NEXT_PUBLIC_API_URL);
  if (fromEnv) return fromEnv;
  // Dev fallback when a shared package didn't get NEXT_PUBLIC_* inlined
  if (process.env.NODE_ENV !== "production") return "http://localhost:3020";
  return "";
}

export function portalOrigin(portal: PortalId): string {
  const map: Record<PortalId, string> = {
    www:
      envUrl(process.env.NEXT_PUBLIC_WWW_URL) ||
      envUrl(process.env.NEXT_PUBLIC_APP_URL) ||
      "http://localhost:3010",
    app: envUrl(process.env.NEXT_PUBLIC_APP_URL) || "http://localhost:3010",
    agent: envUrl(process.env.NEXT_PUBLIC_AGENT_URL) || "http://localhost:3012",
    admin: envUrl(process.env.NEXT_PUBLIC_ADMIN_URL) || "http://localhost:3013",
  };
  return map[portal];
}

export function normalizePortalPath(path: string) {
  if (!path || path === "/") return "/";
  return path.startsWith("/") ? path : `/${path}`;
}

/** Absolute or relative href for a portal path. */
export function portalHref(
  portal: Exclude<PortalId, "www">,
  path: string = "/",
  opts?: { absolute?: boolean },
): string {
  const clean = normalizePortalPath(path);
  if (typeof window !== "undefined" && !opts?.absolute) {
    const here = window.location.origin.replace(/\/$/, "");
    const target = portalOrigin(portal);
    if (here === target) return clean;
  }
  const origin = portalOrigin(portal);
  return clean === "/" ? `${origin}/` : `${origin}${clean}`;
}

export function wwwHref(path: string = "/") {
  const clean = normalizePortalPath(path);
  if (typeof window !== "undefined") {
    const here = window.location.origin.replace(/\/$/, "");
    const target = portalOrigin("www");
    if (here === target || here === portalOrigin("app")) return clean;
  }
  const origin = portalOrigin("www");
  return clean === "/" ? `${origin}/` : `${origin}${clean}`;
}

export function roleHomeOrigin(role: string): string {
  if (role === "superadmin") return portalOrigin("admin");
  if (role === "agent") return portalOrigin("agent");
  if (role === "user") return portalOrigin("app");
  return portalOrigin("www");
}

/** After login, land on portal home. Users share origin with marketing → /home. */
export function roleHomePath(role: string): string {
  if (role === "user") return "/home";
  return "/";
}

export function matchPortalPath(
  pathname: string,
  _portal: Exclude<PortalId, "www">,
  publicPath: string,
) {
  const pub = normalizePortalPath(publicPath);
  if (pub === "/") return pathname === "/" || pathname === "";
  return pathname === pub || pathname.startsWith(`${pub}/`);
}

function normalizeHost(hostHeader: string) {
  return hostHeader.trim().toLowerCase().replace(/\.$/, "");
}

function hostOf(url: string): string | null {
  if (!url) return null;
  try {
    return normalizeHost(new URL(url).host);
  } catch {
    return null;
  }
}

/** Infer which portal a Host header belongs to. */
export function portalFromHost(hostHeader: string | null | undefined): PortalId {
  const host = normalizeHost(hostHeader || "");
  if (!host) return "www";

  const pairs: Array<[PortalId, string]> = [
    ["app", portalOrigin("app")],
    ["agent", portalOrigin("agent")],
    ["admin", portalOrigin("admin")],
    ["www", portalOrigin("www")],
  ];
  for (const [id, origin] of pairs) {
    const h = hostOf(origin);
    if (h && h === host) return id;
  }

  const name = host.split(":")[0];
  if (name.startsWith("app.")) return "app";
  if (name.startsWith("agent.")) return "agent";
  if (name.startsWith("admin.")) return "admin";
  if (name.startsWith("api.")) return "www";
  return "www";
}

/** @deprecated path-prefix mode removed — always split origins. */
export function portalsUseSubdomains(): boolean {
  return true;
}

export const portalsAreSplit = portalsUseSubdomains;
