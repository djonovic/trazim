import "react-native-gesture-handler";
import {
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
  useFonts,
} from "@expo-google-fonts/manrope";
import * as Linking from "expo-linking";
import { Stack, usePathname, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { readAuthLink } from "@/auth-link";
import { AuthProvider, useAuth } from "@/auth";
import { rememberLocale } from "@/data";
import { I18nProvider, useI18n } from "@/i18n";
import { colors } from "@/theme";

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
  });
  if (!loaded && !error) return null;

  return (
    <SafeAreaProvider>
      <I18nProvider>
        <AuthProvider>
          <LocaleMemory />
          <IncomingMagicLink />
          <StatusBar style="dark" />
          <View
            style={{
              flex: 1,
              backgroundColor: "#e7ebf4",
              alignItems: "center",
            }}
          >
            <View
              style={{
                flex: 1,
                width: "100%",
                maxWidth: 480,
                backgroundColor: colors.bg,
              }}
            >
              <Stack screenOptions={{ headerShown: false }} />
            </View>
          </View>
        </AuthProvider>
      </I18nProvider>
    </SafeAreaProvider>
  );
}

function LocaleMemory() {
  const { userId } = useAuth();
  const { locale } = useI18n();
  useEffect(() => {
    if (!userId) return;
    rememberLocale(userId, locale).catch(() => {});
  }, [userId, locale]);
  return null;
}

function IncomingMagicLink() {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    let active = true;
    const open = (url: string | null) => {
      if (!active || !url || pathname === "/auth/callback") return;
      const link = readAuthLink(url);
      if (!link.tokenHash && !link.code && !link.accessToken) return;
      router.push({
        pathname: "/auth/callback",
        params: {
          ...(link.tokenHash ? { token_hash: link.tokenHash } : {}),
          ...(link.type ? { type: link.type } : {}),
          ...(link.code ? { code: link.code } : {}),
        },
      });
    };
    Linking.getInitialURL().then(open);
    const subscription = Linking.addEventListener("url", ({ url }) =>
      open(url),
    );
    return () => {
      active = false;
      subscription.remove();
    };
  }, [pathname, router]);

  return null;
}
