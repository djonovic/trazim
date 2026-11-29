import AsyncStorage from "@react-native-async-storage/async-storage";
import type { EmailOtpType } from "@supabase/supabase-js";
import * as Linking from "expo-linking";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useState } from "react";
import { Platform, View } from "react-native";
import {
  authPopupHandedOff,
  finishOAuthRedirect,
  markAuthPopupHandedOff,
  readAuthLink,
} from "@/auth-link";
import { useNavTitle } from "@/chrome";
import { useI18n } from "@/i18n";
import { supabase } from "@/supabase";
import { colors } from "@/theme";
import { Button, Notice, T } from "@/ui";

const NEXT_KEY = "trazimbiz.auth.next";
let callbackStarted = false;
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
  useNavTitle(t("confirmTitle"));
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const parsed = readAuthLink(url);
  const tokenHash = first(params.token_hash) || parsed.tokenHash;
  const type =
    first(params.type) || parsed.type || (tokenHash ? "magiclink" : undefined);
  const code = first(params.code) || parsed.code;

  useEffect(() => {
    if (Platform.OS === "web") {
      const completed = WebBrowser.maybeCompleteAuthSession({
        skipRedirectCheck: true,
      });
      if (completed.type === "success") markAuthPopupHandedOff();
    }
    // Magic links stay on the button so a mail scanner can't spend the token.
    if (
      callbackStarted ||
      authPopupHandedOff() ||
      !code ||
      tokenHash ||
      !supabase
    )
      return;
    callbackStarted = true;
    let active = true;
    setPending(true);
    setError(null);
    finishOAuthRedirect(`?code=${encodeURIComponent(code)}`).then(
      async (ok) => {
        if (!active) return;
        setPending(false);
        if (!ok) {
          setError(t("callbackError"));
          return;
        }
        const next = (await AsyncStorage.getItem(NEXT_KEY)) || "/";
        await AsyncStorage.removeItem(NEXT_KEY);
        if (active) router.replace(next as "/");
      },
    );
    return () => {
      active = false;
      callbackStarted = false;
    };
  }, [code, tokenHash, router, t]);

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
      failed = !(await finishOAuthRedirect(
        `?code=${encodeURIComponent(code)}`,
      ));
    } else if (parsed.accessToken && parsed.refreshToken) {
      failed = !(await finishOAuthRedirect(
        `#access_token=${encodeURIComponent(parsed.accessToken)}&refresh_token=${encodeURIComponent(parsed.refreshToken)}`,
      ));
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
    <View style={{ flex: 1 }}>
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
    </View>
  );
}

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}
