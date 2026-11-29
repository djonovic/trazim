import AsyncStorage from "@react-native-async-storage/async-storage";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { useAuth } from "@/auth";
import { emailRedirectTo, signInWithGoogle } from "@/auth-link";
import { haptic } from "@/haptics";
import { useI18n } from "@/i18n";
import { supabase } from "@/supabase";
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

const NEXT_KEY = "trazim.auth.next";

export default function AccountScreen() {
  const { t } = useI18n();
  const { email, userId } = useAuth();
  const [address, setAddress] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"google" | "email" | null>(null);

  async function send() {
    const value = address.trim();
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
      await AsyncStorage.setItem(NEXT_KEY, "/inquiries");
    }
    haptic("success");
    setSentTo(value);
  }

  async function google() {
    if (!supabase) {
      setError(t("notConfigured"));
      return;
    }
    setBusy("google");
    setError(null);
    if (!(await AsyncStorage.getItem(NEXT_KEY))) {
      await AsyncStorage.setItem(NEXT_KEY, "/inquiries");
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
      <View style={{ flex: 1, padding: 20, gap: 16 }}>
        <T weight="extra" style={{ fontSize: 28 }}>
          {t("tabAccount")}
        </T>
        <T style={{ color: colors.muted, lineHeight: 22 }}>{email}</T>
        <Button label={t("logout")} tone="ghost" onPress={() => signOut()} />
      </View>
    );
  }

  return (
    <ScrollView
      contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: 28 }}
      keyboardShouldPersistTaps="handled"
    >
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
            value={address}
            placeholder={t("emailPh")}
            onChangeText={setAddress}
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
          <T style={{ color: colors.muted, fontSize: 12, lineHeight: 18 }}>
            {t("terms")}
          </T>
        </>
      )}
    </ScrollView>
  );
}
