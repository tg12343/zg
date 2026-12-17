import "server-only";

/**
 * Server-only env accessors.
 * Secret key must NEVER be imported from Client Components.
 */

function required(name: string): string {
  const v = process.env[name]?.trim();
  if (!v) {
    throw new Error(
      `Missing ${name}. Copy web/.env.example → web/.env.local and fill values.`,
    );
  }
  return v;
}

export function getSupabaseUrl(): string {
  return required("NEXT_PUBLIC_SUPABASE_URL");
}

export function getSupabaseSecretKey(): string {
  const key = required("SUPABASE_SECRET_KEY");
  if (key.startsWith("sb_publishable_")) {
    throw new Error("SUPABASE_SECRET_KEY must be sb_secret_… not publishable");
  }
  if (key.includes("xxxxxxxx") || key.length < 20) {
    throw new Error("SUPABASE_SECRET_KEY looks like a placeholder — paste the real secret");
  }
  return key;
}

export function getSessionSecret(): string {
  const s = required("SESSION_SECRET");
  if (s.length < 32) {
    throw new Error("SESSION_SECRET must be at least 32 characters (openssl rand -hex 32)");
  }
  return s;
}

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const secret = process.env.SUPABASE_SECRET_KEY?.trim();
  return Boolean(
    url &&
      secret &&
      !url.includes("YOUR_PROJECT") &&
      !secret.includes("xxxxxxxx") &&
      secret.startsWith("sb_secret_"),
  );
}
