"use client";

import type { User } from "@supabase/supabase-js";
import { useTranslations } from "next-intl";
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";

type LoginOptions = {
  /** Contextual title, e.g. "Tvoja recenzija je spremna". */
  title?: string;
  description?: string;
  /** Path to return to after signing in (defaults to the current page). */
  next?: string;
};

const AuthContext = createContext<{
  user: User | null;
  ready: boolean;
  openLogin: (options?: LoginOptions) => void;
}>({ user: null, ready: false, openLogin: () => {} });

export const useAuth = () => use(AuthContext);

/** Supabase stores the session in a cookie named sb-<ref>-auth-token. */
function hasAuthCookie() {
  return document.cookie.split(";").some((part) => {
    const name = part.trim().split("=")[0] ?? "";
    return name.includes("-auth-token");
  });
}

/**
 * Session state lives in the browser so public pages stay static; the server
 * only reads the session on /panel and other private routes. The Supabase
 * client loads only when a session cookie is already present or the visitor
 * opens the sign-in dialog.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const t = useTranslations("Auth");
  const [user, setUser] = useState<User | null>(null);
  // Anonymous visitors are ready immediately. A session cookie is resolved
  // below; until then `user` stays null and the signed-out UI is correct.
  const [ready, setReady] = useState(true);
  const [login, setLogin] = useState<(LoginOptions & { next: string }) | null>(
    null,
  );
  const [LoginForm, setLoginForm] = useState<ComponentType<{
    next: string;
  }> | null>(null);

  useEffect(() => {
    if (!hasAuthCookie()) return;
    let cancelled = false;
    let unsubscribe = () => {};
    void import("@/lib/supabase/client").then(async ({ createClient }) => {
      if (cancelled) return;
      const supabase = createClient();
      const { data } = await supabase.auth.getUser();
      if (cancelled) return;
      setUser(data.user);
      setReady(true);
      const { data: sub } = supabase.auth.onAuthStateChange(
        (_event, session) => {
          setUser(session?.user ?? null);
          setReady(true);
        },
      );
      unsubscribe = () => sub.subscription.unsubscribe();
    });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  const openLogin = useCallback((options: LoginOptions = {}) => {
    setLogin({
      ...options,
      next: options.next ?? window.location.pathname + window.location.search,
    });
    void import("./login-form").then((mod) => {
      setLoginForm(() => mod.LoginForm);
    });
  }, []);

  return (
    <AuthContext value={{ user, ready, openLogin }}>
      {children}
      <Dialog
        open={login != null}
        onOpenChange={(open) => !open && setLogin(null)}
      >
        <DialogContent className="max-w-md gap-5 rounded-2xl p-6">
          <div className="space-y-1.5 pr-6">
            <DialogTitle className="text-xl font-bold">
              {login?.title ?? t("title")}
            </DialogTitle>
            <DialogDescription>
              {login?.description ?? t("subtitle")}
            </DialogDescription>
          </div>
          {login && LoginForm && <LoginForm next={login.next} />}
        </DialogContent>
      </Dialog>
    </AuthContext>
  );
}
