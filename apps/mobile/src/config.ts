import Constants from "expo-constants";

type Extra = {
  supabaseUrl: string;
  supabaseAnonKey: string;
  siteUrl: string;
};

export function appConfig(): Extra {
  const extra = (Constants.expoConfig?.extra ?? {}) as Partial<Extra>;
  return {
    supabaseUrl: extra.supabaseUrl ?? "",
    supabaseAnonKey: extra.supabaseAnonKey ?? "",
    siteUrl: extra.siteUrl || "https://trazim.me",
  };
}
