import * as Linking from "expo-linking";
import { Platform } from "react-native";

/**
 * Supabase appends `&token_hash=&type=` to this URL, the same way it does for
 * the website, so the value has to already contain `?`.
 */
export function emailRedirectTo() {
  const url = Linking.createURL("/auth/callback", {
    queryParams: { app: "1" },
    scheme: Platform.OS === "web" ? undefined : "trazim",
  });
  return url.includes("?") ? url : `${url}?app=1`;
}

export function readAuthLink(url: string | null) {
  if (!url) return {};
  const hash = url.split("#")[1] ?? "";
  return {
    tokenHash: param(url, "token_hash"),
    type: param(url, "type"),
    code: param(url, "code"),
    accessToken: param(hash, "access_token"),
    refreshToken: param(hash, "refresh_token"),
  };
}

function param(url: string, key: string) {
  const match = url.match(new RegExp(`(?:^|[?&#])${key}=([^&#]*)`));
  if (!match?.[1]) return undefined;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}
