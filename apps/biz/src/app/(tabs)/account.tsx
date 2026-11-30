import AsyncStorage from "@react-native-async-storage/async-storage";
import { accountLabel, passwordLoginEmail } from "@trazim/shared";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { emailRedirectTo, signInWithGoogle } from "@/auth-link";
import { useAuth } from "@/auth";
import { haptic } from "@/haptics";
import { useI18n } from "@/i18n";
import { isConfigured, supabase } from "@/supabase";
import { colors } from "@/theme";
import {
  Button,
  Field,
  GoogleButton,
  Notice,
  OrDivider,
  T,
  signOut,
} from "@/ui";

const NEXT_KEY = "trazimbiz.auth.next";

export default function AccountScreen() {
  const { t } = useI18n();
  const { email: signedIn, userId } = useAuth();
  const [email, setEmail] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [nextPassword, setNextPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"google" | "email" | "password" | null>(
    null,
  );

  async function send() {
    const value = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setError(t("invalidEmail"));
      return;
    }
    if (!supabase) {
      setError(t("notConfigured"));
      return;
    }
    setBusy("email");
    setError(null);
    const { error: authError } = await supabase.auth.signInWithOtp({
      email: value,
      options: { emailRedirectTo: emailRedirectTo(), shouldCreateUser: true },
    });
    setBusy(null);
    if (authError) {
      setError(authError.status === 429 ? t("rateLimited") : t("authError"));
      return;
    }
    if (!(await AsyncStorage.getItem(NEXT_KEY))) {
      await AsyncStorage.setItem(NEXT_KEY, "/");
    }
    haptic("success");
    setSentTo(value);
  }

  async function passwordSignIn() {
    const loginEmail = passwordLoginEmail(identifier);
    if (!loginEmail || !password) {
      setError(
        identifier.includes("@") ? t("invalidEmail") : t("wrongPassword"),
      );
      return;
    }
    if (!supabase) {
      setError(t("notConfigured"));
      return;
    }
    setBusy("password");
    setError(null);
    const { error: authError } = await supabase.auth.signInWithPassword({
      email: loginEmail,
      password,
    });
    setBusy(null);
    if (authError) {
      setError(
        authError.status === 429 ? t("rateLimited") : t("wrongPassword"),
      );
      return;
    }
    haptic("success");
  }

  async function changePassword() {
    if (nextPassword.length < 8) {
      setError(t("passwordShort"));
      return;
    }
    if (nextPassword !== confirmPassword) {
      setError(t("passwordMismatch"));
      return;
    }
    if (!supabase) {
      setError(t("notConfigured"));
      return;
    }
    setBusy("password");
    setError(null);
    setNotice(null);
    const { error: authError } = await supabase.auth.updateUser({
      password: nextPassword,
    });
    setBusy(null);
    if (authError) {
      setError(t("authError"));
      return;
    }
    setNextPassword("");
    setConfirmPassword("");
    setNotice(t("passwordChanged"));
    haptic("success");
  }

  async function google() {
    if (!supabase) {
      setError(t("notConfigured"));
      return;
    }
    setBusy("google");
    setError(null);
    if (!(await AsyncStorage.getItem(NEXT_KEY))) {
      await AsyncStorage.setItem(NEXT_KEY, "/");
    }
    const result = await signInWithGoogle();
    if (result === "redirect") return;
    setBusy(null);
    if (result === "error") {
      setError(t("authError"));
      return;
    }
    if (result === "ok") haptic("success");
  }

  if (userId) {
    return (
      <ScrollView
        contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: 28 }}
        keyboardShouldPersistTaps="handled"
      >
        <T weight="extra" style={{ fontSize: 28 }}>
          {t("tabAccount")}
        </T>
        <T style={{ color: colors.muted, lineHeight: 22 }}>
          {accountLabel(signedIn)}
        </T>
        <Field
          label={t("newPassword")}
          value={nextPassword}
          onChangeText={setNextPassword}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="new-password"
        />
        <Field
          label={t("confirmPassword")}
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="new-password"
        />
        {notice ? <Notice text={notice} tone="ok" /> : null}
        {error ? <Notice text={error} /> : null}
        <Button
          label={t("changePassword")}
          onPress={changePassword}
          disabled={busy != null}
          pending={busy === "password"}
        />
        <Button label={t("logout")} tone="ghost" onPress={() => signOut()} />
      </ScrollView>
    );
  }

  return (
    <ScrollView
      contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: 28 }}
      keyboardShouldPersistTaps="handled"
    >
      {!isConfigured ? <Notice text={t("notConfigured")} /> : null}
      {sentTo ? (
        <View style={{ gap: 8 }}>
          <T weight="extra" style={{ fontSize: 28 }}>
            {t("checkEmail")}
          </T>
          <T style={{ color: colors.muted, lineHeight: 22 }}>
            {t("checkEmailText", { email: sentTo })}
          </T>
          <Button
            label={t("otherEmail")}
            tone="ghost"
            onPress={() => setSentTo(null)}
          />
        </View>
      ) : (
        <>
          <T weight="extra" style={{ fontSize: 28 }}>
            {t("loginTitle")}
          </T>
          <T style={{ color: colors.muted, lineHeight: 22 }}>
            {t("loginText")}
          </T>
          <GoogleButton
            label={t("google")}
            onPress={google}
            disabled={busy != null}
            pending={busy === "google"}
          />
          <OrDivider label={t("or")} />
          <Field
            label={t("emailLabel")}
            value={email}
            placeholder={t("emailPh")}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
          />
          {error ? <Notice text={error} /> : null}
          <Button
            label={t("sendLink")}
            onPress={send}
            disabled={busy != null}
            pending={busy === "email"}
          />
          <OrDivider label={t("or")} />
          <Field
            label={t("identifierLabel")}
            value={identifier}
            placeholder={t("identifierPh")}
            onChangeText={setIdentifier}
            autoCapitalize="none"
            autoComplete="username"
          />
          <Field
            label={t("passwordLabel")}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="current-password"
          />
          <Button
            label={t("signInPassword")}
            onPress={passwordSignIn}
            disabled={busy != null}
            pending={busy === "password"}
          />
          <T style={{ color: colors.muted, fontSize: 12, lineHeight: 18 }}>
            {t("terms")}
          </T>
        </>
      )}
    </ScrollView>
  );
}
