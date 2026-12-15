import {
  PUBLIC_SUPABASE_ANON_KEY,
  PUBLIC_SUPABASE_URL,
} from "@trazim/shared";

// Env wins. Empty values fall through to the public production project.
// The key is the publishable anon key. Never put a service_role key here.
export const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL || PUBLIC_SUPABASE_URL;
export const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || PUBLIC_SUPABASE_ANON_KEY;
export const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

// GA4 measurement ID. Empty means the Google tag is not rendered.
export const gaId = process.env.NEXT_PUBLIC_GA_ID?.trim() ?? "";

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);
