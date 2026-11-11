import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { createClient as createSupabaseJsClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import {
  SUPABASE_PUBLIC_KEY_ENV_NAMES,
  SUPABASE_SECRET_KEY_ENV_NAMES,
  SUPABASE_URL_ENV_NAMES,
  isPlaceholderKey,
  isPlaceholderSupabaseUrl,
  readFirstProcessEnv,
  resolveFirstServerEnv,
} from "@/lib/env/server";

function isConfigured(url: string | undefined, key: string | undefined): boolean {
  return Boolean(url && key && !isPlaceholderSupabaseUrl(url) && !isPlaceholderKey(key));
}

export const hasSupabaseConfig = () =>
  isConfigured(
    readFirstProcessEnv(SUPABASE_URL_ENV_NAMES),
    readFirstProcessEnv(SUPABASE_PUBLIC_KEY_ENV_NAMES),
  );

/** Async check that also reads Cloudflare Worker bindings. */
export async function hasSupabaseConfigAsync(): Promise<boolean> {
  if (hasSupabaseConfig()) return true;
  const url = await resolveFirstServerEnv(SUPABASE_URL_ENV_NAMES);
  const key = await resolveFirstServerEnv(SUPABASE_PUBLIC_KEY_ENV_NAMES);
  return isConfigured(url, key);
}

export async function createClient() {
  const url = await resolveFirstServerEnv(SUPABASE_URL_ENV_NAMES);
  const key = await resolveFirstServerEnv(SUPABASE_PUBLIC_KEY_ENV_NAMES);
  if (!isConfigured(url, key)) {
    throw new Error(
      "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY " +
        "(or the legacy NEXT_PUBLIC_SUPABASE_ANON_KEY) in Coolify env, Cloudflare Worker Runtime Variables, or .env.local.",
    );
  }
  const cookieStore = await cookies();
  return createServerClient(url!, key!, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (items: { name: string; value: string; options: CookieOptions }[]) => {
        try {
          items.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          /* ignore */
        }
      },
    },
  });
}

/** Bypasses RLS for trusted server-side admin routes. Never use the publishable/anon key here. */
export async function createServiceClient() {
  const url = await resolveFirstServerEnv(SUPABASE_URL_ENV_NAMES);
  const key = await resolveFirstServerEnv(SUPABASE_SECRET_KEY_ENV_NAMES);
  if (!url || isPlaceholderSupabaseUrl(url) || !key || isPlaceholderKey(key)) {
    throw new Error(
      "SUPABASE_SECRET_KEY is missing at runtime. Set it (or the legacy SUPABASE_SERVICE_ROLE_KEY) as a " +
        "server-only secret in Coolify, Cloudflare Worker Runtime Secrets, or .env.local. Never expose it as NEXT_PUBLIC_*.",
    );
  }
  return createSupabaseJsClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Admin/data APIs must use the secret key so inserts (e.g. first admin) bypass RLS.
 * Do not fall back to the publishable/anon client — that causes "violates row-level security policy".
 */
export async function createAdminDataClient() {
  return createServiceClient();
}
