import { resolveSupabasePublicConfig, type Locale } from "@trazim/shared";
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

const PREFIX: Record<Locale, string> = {
  "sr-Latn-ME": "",
  en: "/en",
  ru: "/ru",
};

/** A page on trazim.me in the app's language. */
export function sitePath(locale: Locale, path: string) {
  const origin = appConfig().siteUrl.replace(/\/$/, "");
  return `${origin}${PREFIX[locale]}${path}`;
}

export function panelPath(locale: Locale) {
  return sitePath(locale, "/panel");
}

export function newBusinessPath(locale: Locale) {
  const path =
    locale === "en"
      ? "/panel/new"
      : locale === "ru"
        ? "/panel/novyy"
        : "/panel/novi";
  return sitePath(locale, path);
}

export function paymentTermsPath(locale: Locale) {
  const path =
    locale === "en"
      ? "/payment-terms"
      : locale === "ru"
        ? "/usloviya-oplaty"
        : "/uslovi-placanja";
  return sitePath(locale, path);
}
