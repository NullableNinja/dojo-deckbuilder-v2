// Whether this build can sign in (docs/supabase-setup.md). The Supabase project URL and its anon (publishable) key are
// public by design: row-level security protects the data, not the key. They come from build-time variables
// (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, and optionally VITE_SUPABASE_REDIRECT_URL) and are absent by default.
// Without them the sign-in never appears, nothing is downloaded for it and no request leaves the device.
// The secret (service_role) key is never read here and must never be put in the site or the repository.

export type CloudConfig = { url: string; anonKey: string; host: string; redirectUrl: string | null };
type Env = Record<string, string | boolean | undefined>;

/** Anon keys are JWTs or `sb_publishable_...` keys: letters, digits, dots, dashes and underscores. */
const KEY_PATTERN = /^[A-Za-z0-9._-]{20,2048}$/;
/** A secret key must never ship: refuse to start rather than send one from a browser. */
const SECRET_PATTERN = /^sb_secret_|service_role/;

/** The cloud settings, or null when they are missing or not safe to use. */
export function readCloudConfig(env: Env): CloudConfig | null {
  const rawUrl = typeof env.VITE_SUPABASE_URL === "string" ? env.VITE_SUPABASE_URL.trim() : "";
  const anonKey = typeof env.VITE_SUPABASE_ANON_KEY === "string" ? env.VITE_SUPABASE_ANON_KEY.trim() : "";
  if (!rawUrl || !KEY_PATTERN.test(anonKey) || SECRET_PATTERN.test(anonKey) || keyClaimsServiceRole(anonKey)) return null;
  let url: URL;
  try { url = new URL(rawUrl); } catch { return null; }
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) return null;
  const redirect = typeof env.VITE_SUPABASE_REDIRECT_URL === "string" ? env.VITE_SUPABASE_REDIRECT_URL.trim() : "";
  return { url: url.origin, anonKey, host: url.host, redirectUrl: redirect || null };
}

/** A legacy JWT key names its role in the payload; the service role bypasses row-level security. */
function keyClaimsServiceRole(key: string) {
  const [, payload] = key.split(".");
  if (!payload) return false;
  try {
    const json = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/"))) as { role?: unknown };
    return json.role === "service_role";
  } catch {
    return false;
  }
}

// Vite writes the values in at build time; under Node (the tests) `import.meta.env` is undefined.
const viteEnv = (import.meta.env ?? {}) as Env;
/** This build's cloud settings (null: sign-in is off). */
export const cloudConfig = readCloudConfig(viteEnv);
export const cloudEnabled = cloudConfig !== null;
