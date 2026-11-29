import AsyncStorage from "@react-native-async-storage/async-storage";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { emailRedirectTo, signInWithGoogle } from "@/auth-link";
import { useNavTitle } from "@/chrome";
import { useI18n } from "@/i18n";
import { supabase } from "@/supabase";
import { colors } from "@/theme";
import { Button, Field, GoogleButton, Notice, OrDivider, T } from "@/ui";

const NEXT_KEY = "trazim.auth.next";

export default function LoginScreen() {
  const { reason } = useLocalSearchParams<{ reason?: string }>();
  const { t } = useI18n();
  const router = useRouter();
  useNavTitle(t("loginTitle"));
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"google" | "email" | null>(null);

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
      await AsyncStorage.setItem(NEXT_KEY, "/inquiries");
    }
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
    if (result !== "ok") return;
    const next = (await AsyncStorage.getItem(NEXT_KEY)) || "/inquiries";
    await AsyncStorage.removeItem(NEXT_KEY);
    router.replace(next as "/");
  }

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={{ padding: 20, gap: 16 }}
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
              {reason === "inquiry"
                ? t("readyTitle")
                : reason === "review"
                  ? t("reviewReadyTitle")
                  : t("loginTitle")}
            </T>
            <T style={{ color: colors.muted, lineHeight: 22 }}>
              {reason === "inquiry"
                ? t("readyText")
                : reason === "review"
                  ? t("reviewReadyText")
                  : t("loginText")}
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
            <T style={{ color: colors.muted, fontSize: 12, lineHeight: 18 }}>
              {t("terms")}
            </T>
          </>
        )}
      </ScrollView>
    </View>
  );
}
