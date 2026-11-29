import * as Linking from "expo-linking";
import { Platform } from "react-native";

export { readAuthLink } from "@trazim/shared";

/**
 * Supabase appends `&token_hash=&type=` to this URL, the same way it does for
 * the website, so the value has to already contain `?`.
 */
export function emailRedirectTo() {
  const url = Linking.createURL("/auth/callback", {
    queryParams: { app: "1" },
    scheme: Platform.OS === "web" ? undefined : "trazimbiz",
  });
  return url.includes("?") ? url : `${url}?app=1`;
}
