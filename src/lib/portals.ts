/**
 * Multi-portal hosts (subdomains), not path-only navigation.
 *
 * Local defaults:
 *   http://localhost:3010          → landing + auth (www)
 *   http://app.localhost:3010      → user
 *   http://admin.localhost:3010    → admin
 *   http://super.localhost:3010    → super admin
 */

export type PortalId = "www" | "app" | "admin" | "super";

export const PORTAL_PREFIX: Record<Exclude<PortalId, "www">, string> = {
  app: "/app",
  admin: "/admin",
  super: "/superadmin",
};

function stripPort(host: string) {
  return host.split(":")[0].toLowerCase();
}

function getPort(host: string) {
  const i = host.lastIndexOf(":");
  if (i === -1) return "";
  const maybe = host.slice(i + 1);
  return /^\d+$/.test(maybe) ? `:${maybe}` : "";
}

export function portalFromHost(hostHeader: string | null | undefined): PortalId {
  const host = stripPort(hostHeader || "");
  if (!host) return "www";

  const configured: Array<[PortalId, string | undefined]> = [
    ["app", process.env.NEXT_PUBLIC_APP_HOST],
    ["admin", process.env.NEXT_PUBLIC_ADMIN_HOST],
    ["super", process.env.NEXT_PUBLIC_SUPER_HOST],
    ["www", process.env.NEXT_PUBLIC_WWW_HOST],
  ];
  for (const [id, value] of configured) {
    if (value && stripPort(value) === host) return id;
  }

  if (host.startsWith("app.")) return "app";
  if (host.startsWith("admin.")) return "admin";
  if (host.startsWith("super.")) return "super";
  return "www";
}

function localOrigin(portal: PortalId, port: string, protocol = "http:") {
  if (portal === "www") return `${protocol}//localhost${port}`;
  const label = portal === "super" ? "super" : portal;
  return `${protocol}//${label}.localhost${port}`;
}

function prodOrigin(portal: PortalId, root: string, protocol = "https:") {
  const bare = root.replace(/^www\./, "");
  if (portal === "www") return `${protocol}//${bare}`;
  const label = portal === "super" ? "super" : portal;
  return `${protocol}//${label}.${bare}`;
}

function rootFromHostname(hostname: string) {
  if (hostname === "localhost" || hostname.endsWith(".localhost")) return "localhost";
  const parts = hostname.split(".");
  if (parts.length <= 2) return hostname;
  return parts.slice(-2).join(".");
}

/** Absolute origin for a portal. */
export function portalOrigin(portal: PortalId, fallbackHost?: string): string {
  const envKey =
    portal === "www"
      ? "NEXT_PUBLIC_WWW_URL"
      : portal === "app"
        ? "NEXT_PUBLIC_APP_URL"
        : portal === "admin"
          ? "NEXT_PUBLIC_ADMIN_URL"
          : "NEXT_PUBLIC_SUPER_URL";
  const fromEnv = process.env[envKey]?.replace(/\/$/, "");
  if (fromEnv) return fromEnv;

  if (typeof window !== "undefined") {
    const { protocol, hostname, port } = window.location;
    const p = port ? `:${port}` : "";
    if (hostname === "localhost" || hostname.endsWith(".localhost")) {
      return localOrigin(portal, p, protocol);
    }
    return prodOrigin(portal, rootFromHostname(hostname), protocol);
  }

  if (fallbackHost) {
    const hostname = stripPort(fallbackHost);
    const port = getPort(fallbackHost);
    const proto = process.env.NODE_ENV === "production" ? "https:" : "http:";
    if (hostname === "localhost" || hostname.endsWith(".localhost")) {
      return localOrigin(portal, port, proto);
    }
    return prodOrigin(portal, rootFromHostname(hostname), proto);
  }

  return localOrigin(portal, ":3010");
}

export function normalizePortalPath(path: string) {
  if (!path || path === "/") return "/";
  return path.startsWith("/") ? path : `/${path}`;
}

/**
 * Href for in-portal navigation.
 * On the matching subdomain → short path (`/deposits`).
 * Otherwise → absolute portal URL or prefixed path.
 */
export function portalHref(
  portal: Exclude<PortalId, "www">,
  path: string = "/",
  opts?: { host?: string | null; absolute?: boolean },
): string {
  const clean = normalizePortalPath(path);
  const host =
    opts?.host ??
    (typeof window !== "undefined" ? window.location.host : null);
  const onPortal = host ? portalFromHost(host) === portal : false;

  if (onPortal && !opts?.absolute) return clean;

  if (opts?.absolute || (host && portalFromHost(host) !== portal)) {
    const origin = portalOrigin(portal, host ?? undefined);
    return clean === "/" ? `${origin}/` : `${origin}${clean}`;
  }

  const prefix = PORTAL_PREFIX[portal];
  return clean === "/" ? prefix : `${prefix}${clean}`;
}

export function toInternalPath(portal: PortalId, pathname: string): string {
  if (portal === "www") return pathname || "/";
  const prefix = PORTAL_PREFIX[portal];
  if (!pathname || pathname === "/") return prefix;
  if (pathname === prefix || pathname.startsWith(`${prefix}/`)) return pathname;
  return `${prefix}${pathname.startsWith("/") ? pathname : `/${pathname}`}`;
}

export function toPublicPath(portal: PortalId, internalPath: string): string {
  if (portal === "www") return internalPath;
  const prefix = PORTAL_PREFIX[portal];
  if (internalPath === prefix) return "/";
  if (internalPath.startsWith(`${prefix}/`)) {
    return internalPath.slice(prefix.length) || "/";
  }
  return internalPath;
}

export function roleHomeOrigin(role: string): string {
  if (role === "superadmin") return portalOrigin("super");
  if (role === "admin") return portalOrigin("admin");
  return portalOrigin("app");
}

export function wwwHref(path: string = "/") {
  const clean = normalizePortalPath(path);
  if (typeof window !== "undefined" && portalFromHost(window.location.host) === "www") {
    return clean;
  }
  const origin = portalOrigin("www");
  return clean === "/" ? `${origin}/` : `${origin}${clean}`;
}

/** Active-nav helper: matches public or internal pathname forms. */
export function matchPortalPath(
  pathname: string,
  portal: Exclude<PortalId, "www">,
  publicPath: string,
) {
  const pub = normalizePortalPath(publicPath);
  const internal = toInternalPath(portal, pub);
  if (pub === "/") {
    return pathname === "/" || pathname === PORTAL_PREFIX[portal];
  }
  return (
    pathname === pub ||
    pathname === internal ||
    pathname.startsWith(`${pub}/`) ||
    pathname.startsWith(`${internal}/`)
  );
}
