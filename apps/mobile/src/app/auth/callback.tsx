import AsyncStorage from "@react-native-async-storage/async-storage";
import type { EmailOtpType } from "@supabase/supabase-js";
import * as Linking from "expo-linking";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useI18n } from "@/i18n";
import { supabase } from "@/supabase";
import { colors } from "@/theme";
import { Button, Header, Notice, T } from "@/ui";

const NEXT_KEY = "trazim.auth.next";
const TYPES = [
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
];

export default function CallbackScreen() {
  const params = useLocalSearchParams<{
    token_hash?: string;
    type?: string;
    code?: string;
  }>();
  const url = Linking.useURL();
  const { t } = useI18n();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const parsed = readLink(url);
  const tokenHash = params.token_hash || parsed.tokenHash;
  const type = params.type || parsed.type;
  const code = params.code || parsed.code;

  async function confirm() {
    if (!supabase) return;
    setPending(true);
    setError(null);
    let failed = false;
    if (tokenHash && type && TYPES.includes(type)) {
      const { error: otpError } = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type: type as EmailOtpType,
      });
      failed = Boolean(otpError);
    } else if (code) {
      const { error: codeError } =
        await supabase.auth.exchangeCodeForSession(code);
      failed = Boolean(codeError);
    } else if (parsed.accessToken && parsed.refreshToken) {
      const { error: sessionError } = await supabase.auth.setSession({
        access_token: parsed.accessToken,
        refresh_token: parsed.refreshToken,
      });
      failed = Boolean(sessionError);
    } else {
      failed = true;
    }
    setPending(false);
    if (failed) {
      setError(t("callbackError"));
      return;
    }
    const next = (await AsyncStorage.getItem(NEXT_KEY)) || "/";
    await AsyncStorage.removeItem(NEXT_KEY);
    router.replace(next as "/");
  }

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <Header title={t("confirmTitle")} />
      <View style={{ padding: 20, gap: 16 }}>
        <T weight="extra" style={{ fontSize: 28 }}>
          {t("confirmTitle")}
        </T>
        <T style={{ color: colors.muted, lineHeight: 22 }}>
          {t("confirmText")}
        </T>
        {error ? <Notice text={error} /> : null}
        <Button
          label={t("confirmButton")}
          onPress={confirm}
          pending={pending}
        />
      </View>
    </SafeAreaView>
  );
}

function readLink(url: string | null) {
  if (!url) return {};
  const normalized = url.replace(/^[a-z][a-z0-9+.-]*:\/\//i, "https://app/");
  try {
    const parsed = new URL(normalized);
    const hash = new URLSearchParams(parsed.hash.replace(/^#/, ""));
    return {
      tokenHash: parsed.searchParams.get("token_hash") ?? undefined,
      type: parsed.searchParams.get("type") ?? undefined,
      code: parsed.searchParams.get("code") ?? undefined,
      accessToken: hash.get("access_token") ?? undefined,
      refreshToken: hash.get("refresh_token") ?? undefined,
    };
  } catch {
    return {};
  }
}
