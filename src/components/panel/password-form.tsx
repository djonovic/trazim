"use client";

import { Loader2 } from "lucide-react";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/client";

export function PasswordForm() {
  const t = useTranslations("Panel");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaved(false);
    if (password.length < 8) {
      setError(t("passwordShort"));
      return;
    }
    if (password !== confirm) {
      setError(t("passwordMismatch"));
      return;
    }
    setPending(true);
    setError(null);
    const { error: authError } = await createClient().auth.updateUser({
      password,
    });
    setPending(false);
    if (authError) {
      setError(t("passwordError"));
      return;
    }
    setPassword("");
    setConfirm("");
    setSaved(true);
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <label className="block space-y-1.5">
        <span className="text-sm font-medium">{t("passwordNew")}</span>
        <input
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="h-12 w-full rounded-xl border bg-white px-4 outline-none focus:border-primary"
        />
      </label>
      <label className="block space-y-1.5">
        <span className="text-sm font-medium">{t("passwordConfirm")}</span>
        <input
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          className="h-12 w-full rounded-xl border bg-white px-4 outline-none focus:border-primary"
        />
      </label>
      <p className="text-sm text-muted-foreground">{t("passwordHint")}</p>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {saved && (
        <p role="status" className="text-sm font-medium text-primary">
          {t("passwordSaved")}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-11 items-center gap-2 rounded-full bg-primary px-5 font-semibold text-primary-foreground disabled:opacity-60"
      >
        {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
        {t("passwordSave")}
      </button>
    </form>
  );
}
