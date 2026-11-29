import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { Platform } from "react-native";
import { readAuthLink } from "@trazim/shared";
import { supabase } from "@/supabase";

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

/**
 * Where Google sends the browser back. Expo Go keeps `exp://`, a standalone
 * build uses `trazimbiz://`, and web uses this page's origin.
 */
export function oauthRedirectTo() {
  return Linking.createURL("/auth/callback", {
    scheme: Platform.OS === "web" ? undefined : "trazimbiz",
  });
}

const exchanges = new Map<string, Promise<boolean>>();
let oauthFlowId: string | null = null;
let oauthSession = false;
let oauthSessionTimer: ReturnType<typeof setTimeout> | null = null;
let popupHandedOff = false;

/** True while the in-app browser is finishing Google sign-in. */
export function oauthSessionActive() {
  return oauthSession;
}

/** The auth popup already gave the opener the redirect URL. */
export function authPopupHandedOff() {
  return popupHandedOff;
}

export function markAuthPopupHandedOff() {
  popupHandedOff = true;
}

/** PKCE code exchange, or a session from hash tokens. One code is exchanged once. */
export function finishOAuthRedirect(url: string | null): Promise<boolean> {
  if (!supabase || !url) return Promise.resolve(false);
  const link = readAuthLink(url);
  if (link.code) return exchangeOnce(link.code);
  if (link.accessToken && link.refreshToken) {
    return supabase.auth
      .setSession({
        access_token: link.accessToken,
        refresh_token: link.refreshToken,
      })
      .then(({ error }) => !error);
  }
  return Promise.resolve(false);
}

function exchangeOnce(code: string) {
  const client = supabase;
  if (!client) return Promise.resolve(false);
  const existing = exchanges.get(code);
  if (existing) return existing;
  const flowId = oauthFlowId;
  const promise = client.auth
    .exchangeCodeForSession(code, flowId ? { flowId } : undefined)
    .then(({ error }) => {
      if (error) exchanges.delete(code);
      return !error;
    });
  exchanges.set(code, promise);
  return promise;
}

export type GoogleSignInResult = "ok" | "cancel" | "error" | "redirect";

export async function signInWithGoogle(): Promise<GoogleSignInResult> {
  if (!supabase) return "error";
  const redirectTo = oauthRedirectTo();
  if (!redirectTo) return "error";
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error || !data.url) return "error";
  oauthFlowId = data.flowId ?? null;
  oauthSession = true;
  if (oauthSessionTimer) clearTimeout(oauthSessionTimer);
  try {
    const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    if (result.type !== "success") return "cancel";
    return (await finishOAuthRedirect(result.url)) ? "ok" : "error";
  } catch {
    const location = (
      globalThis as { location?: { assign: (url: string) => void } }
    ).location;
    if (Platform.OS === "web" && location) {
      location.assign(data.url);
      return "redirect";
    }
    return "error";
  } finally {
    oauthSessionTimer = setTimeout(() => {
      oauthSession = false;
    }, 1500);
  }
}
