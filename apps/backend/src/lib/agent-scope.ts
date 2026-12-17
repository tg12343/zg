import type { User } from "@/lib/types";

/** Users owned by this agent (plus the agent record itself when needed). */
export function usersForAgent(users: User[], agentId: string | undefined) {
  if (!agentId) return [];
  return users.filter(
    (u) => u.role === "user" && u.agentId === agentId,
  );
}

export function userIdSetForAgent(users: User[], agentId: string | undefined) {
  return new Set(usersForAgent(users, agentId).map((u) => u.id));
}
