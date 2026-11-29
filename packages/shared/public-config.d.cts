export const PUBLIC_SUPABASE_URL: string;
export const PUBLIC_SUPABASE_ANON_KEY: string;
export const brand: {
  readonly primary: "#1f4b9e";
  readonly primaryDark: "#173a7c";
  readonly warm: "#f2b53f";
  readonly ink: "#101828";
};
export function resolveSupabasePublicConfig(env: {
  expoUrl?: string;
  expoKey?: string;
  nextUrl?: string;
  nextKey?: string;
}): { supabaseUrl: string; supabaseAnonKey: string };
