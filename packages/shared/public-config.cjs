/**
 * Public production Supabase project and the trazim.me mark colors.
 * The key is the publishable client key shipped in the website bundle
 * (the public anon role). A service_role key must never be added here.
 *
 * Plain CommonJS so Expo's app.config loader can require it. The TypeScript
 * modules in src/ re-export these values.
 */
const PUBLIC_SUPABASE_URL = "https://bedebhielbevperpxddp.supabase.co";
const PUBLIC_SUPABASE_ANON_KEY =
  "sb_publishable_K76MvYVsOwA53kifRxnVrA_EMVfpVUI";

const brand = {
  primary: "#1f4b9e",
  primaryDark: "#173a7c",
  warm: "#f2b53f",
  ink: "#101828",
};

/** Env values win. Empty strings fall through to the public project. */
function resolveSupabasePublicConfig(env) {
  return {
    supabaseUrl: env.expoUrl || env.nextUrl || PUBLIC_SUPABASE_URL,
    supabaseAnonKey: env.expoKey || env.nextKey || PUBLIC_SUPABASE_ANON_KEY,
  };
}

module.exports = {
  PUBLIC_SUPABASE_URL,
  PUBLIC_SUPABASE_ANON_KEY,
  brand,
  resolveSupabasePublicConfig,
};
