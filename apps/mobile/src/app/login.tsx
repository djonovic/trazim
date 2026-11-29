import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Linking from "expo-linking";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useI18n } from "@/i18n";
import { supabase } from "@/supabase";
import { colors } from "@/theme";
import { Button, Field, Header, Notice, T } from "@/ui";

const NEXT_KEY = "trazim.auth.next";

export default function LoginScreen() {
  const { reason } = useLocalSearchParams<{ reason?: string }>();
  const { t } = useI18n();
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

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
    setPending(true);
    setError(null);
    const redirect = Linking.createURL("/auth/callback");
    const { error: authError } = await supabase.auth.signInWithOtp({
      email: value,
      options: { emailRedirectTo: redirect, shouldCreateUser: true },
    });
    setPending(false);
    if (authError) {
      setError(authError.status === 429 ? t("rateLimited") : t("authError"));
      return;
    }
    if (!(await AsyncStorage.getItem(NEXT_KEY))) {
      await AsyncStorage.setItem(NEXT_KEY, "/inquiries");
    }
    setSentTo(value);
  }

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <Header back title={t("loginTitle")} />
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
            <Button label={t("sendLink")} onPress={send} pending={pending} />
            <T style={{ color: colors.muted, fontSize: 12, lineHeight: 18 }}>
              {t("terms")}
            </T>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
