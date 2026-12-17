import { portalFromHost, type PortalId } from "../portals";
import type { Role } from "../types";

/** Roles allowed to use each portal origin. */
export function rolesForPortal(portal: PortalId): Role[] | null {
  if (portal === "agent") return ["agent", "superadmin"];
  if (portal === "admin") return ["superadmin"];
  if (portal === "app") return ["user"];
  return null; // www — marketing / auth hop
}

export function roleAllowedOnHost(
  host: string | null | undefined,
  role: Role,
): boolean {
  const portal = portalFromHost(host);
  const allowed = rolesForPortal(portal);
  if (!allowed) return true;
  return allowed.includes(role);
}
