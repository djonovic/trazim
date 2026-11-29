import { resolveSupabasePublicConfig } from "@trazim/shared";
import Constants from "expo-constants";

type Extra = {
  supabaseUrl: string;
  supabaseAnonKey: string;
  siteUrl: string;
};

export function appConfig(): Extra {
  const extra = (Constants.expoConfig?.extra ?? {}) as Partial<Extra>;
  const resolved = resolveSupabasePublicConfig({
    expoUrl: extra.supabaseUrl,
    expoKey: extra.supabaseAnonKey,
  });
  return {
    supabaseUrl: resolved.supabaseUrl,
    supabaseAnonKey: resolved.supabaseAnonKey,
    siteUrl: extra.siteUrl || "https://trazim.me",
  };
}
