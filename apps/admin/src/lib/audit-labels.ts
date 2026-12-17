/** Human labels for audit `action` codes stored in Supabase. */
const LABELS: Record<string, string> = {
  "deposit:submit": "Deposit submitted",
  "deposit:approved": "Deposit approved",
  "deposit:rejected": "Deposit rejected",
  "deposit:pending": "Deposit pending",
  "deposit:completed": "Deposit completed",
  "sell:open": "Sell order opened",
  "sell:paid": "Sell marked paid",
  "sell:completed": "Sell completed",
  "sell:cancelled": "Sell cancelled",
  "sell:disputed": "Sell disputed",
  "ad:create": "Ad created",
  "ad:update": "Ad updated",
  "ad:active": "Ad published",
  "ad:paused": "Ad paused",
  "ad:deleted": "Ad deleted",
  "agent:create": "Agent created",
  "agent:lock": "Agent locked",
  "agent:unlock": "Agent unlocked",
  "agent:reset_password": "Agent password reset",
  "agent:user:update": "Member updated by agent",
  "settings:update": "Platform settings updated",
  "user:lock": "Member locked",
  "user:unlock": "Member unlocked",
  register: "Member registered",
  profile_setup: "Profile setup",
  password_reset: "Password reset",
  "login:user": "Member signed in",
  "login:agent": "Agent signed in",
  "login:superadmin": "Admin signed in",
};

export function auditLabel(action: string) {
  const key = String(action || "").trim();
  if (LABELS[key]) return LABELS[key];
  const [scope, rest] = key.split(":");
  if (rest) {
    const scopeLabel =
      scope === "sell"
        ? "Sell"
        : scope === "ad"
          ? "Ad"
          : scope === "deposit"
            ? "Deposit"
            : scope === "agent"
              ? "Agent"
              : scope === "user"
                ? "Member"
                : scope === "login"
                  ? "Sign-in"
                  : scope.charAt(0).toUpperCase() + scope.slice(1);
    return `${scopeLabel} · ${rest.replace(/_/g, " ")}`;
  }
  return key.replace(/_/g, " ") || "Event";
}

export function auditTone(
  action: string,
): "default" | "accent" | "warning" | "danger" | "success" {
  const a = String(action || "");
  if (/rejected|cancelled|lock|deleted|disputed/i.test(a)) return "danger";
  if (/approved|completed|active|unlock/i.test(a)) return "success";
  if (/paid|pending|paused|open|submit/i.test(a)) return "warning";
  if (/create|update|settings/i.test(a)) return "accent";
  return "default";
}

export type AuditFilter = "ops" | "auth" | "all";

export function isAuthAudit(action: string) {
  const a = String(action || "");
  return (
    a.startsWith("login:") ||
    a.startsWith("auth:") ||
    a === "register" ||
    a === "password_reset" ||
    a === "profile_setup"
  );
}

export function matchesAuditFilter(action: string, filter: AuditFilter) {
  if (filter === "all") return true;
  if (filter === "auth") return isAuthAudit(action);
  return !isAuthAudit(action);
}
