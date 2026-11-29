import "react-native-gesture-handler";
import {
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
  useFonts,
} from "@expo-google-fonts/manrope";
import * as Linking from "expo-linking";
import { Stack, usePathname, useRouter } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, type ReactNode } from "react";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { oauthSessionActive, readAuthLink } from "@/auth-link";
import { AuthProvider, useAuth } from "@/auth";
import { BootSplash, LocaleSwitch } from "@/chrome";
import { rememberLocale } from "@/data";
import { I18nProvider, useI18n } from "@/i18n";
import { PushSetup } from "@/push";
import { colors, font } from "@/theme";

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
    [font.google]: require("../../assets/fonts/GoogleSans-Medium.ttf"),
  });

  return (
    <SafeAreaProvider>
      <I18nProvider>
        <AuthProvider>
          <Boot fontsReady={loaded || Boolean(error)}>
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
                <Stack
                  screenOptions={{
                    headerStyle: { backgroundColor: colors.card },
                    headerTintColor: colors.primary,
                    headerTitleStyle: {
                      fontFamily: font.bold,
                      fontSize: 17,
                      color: colors.text,
                    },
                    headerShadowVisible: false,
                    headerRight: () => <LocaleSwitch />,
                    animation: "slide_from_right",
                    contentStyle: { backgroundColor: colors.bg },
                  }}
                >
                  <Stack.Screen
                    name="(tabs)"
                    options={{ headerShown: false }}
                  />
                  <Stack.Screen
                    name="auth/callback"
                    options={{ headerBackVisible: false }}
                  />
                  <Stack.Screen name="login" options={{ headerShown: false }} />
                </Stack>
                <PushSetup />
              </View>
            </View>
          </Boot>
        </AuthProvider>
      </I18nProvider>
    </SafeAreaProvider>
  );
}

function Boot({
  fontsReady,
  children,
}: {
  fontsReady: boolean;
  children: ReactNode;
}) {
  const { ready } = useAuth();
  const open = fontsReady && ready;
  useEffect(() => {
    if (open) SplashScreen.hideAsync().catch(() => {});
  }, [open]);
  if (!open) return <BootSplash />;
  return children;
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
      if (
        !active ||
        !url ||
        pathname === "/auth/callback" ||
        oauthSessionActive()
      )
        return;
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
