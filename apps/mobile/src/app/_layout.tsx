import "react-native-gesture-handler";
import {
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
  useFonts,
} from "@expo-google-fonts/manrope";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider } from "@/auth";
import { I18nProvider } from "@/i18n";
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
