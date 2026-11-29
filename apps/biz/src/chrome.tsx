import { brand, LOCALES, type Locale } from "@trazim/shared";
import { Image } from "expo-image";
import { useNavigation } from "expo-router";
import { useLayoutEffect } from "react";
import { Pressable, View } from "react-native";
import { haptic } from "@/haptics";
import { useI18n } from "@/i18n";
import { colors } from "@/theme";
import { T } from "@/ui";

const localeLabel: Record<Locale, string> = {
  "sr-Latn-ME": "ME",
  en: "EN",
  ru: "RU",
};

export function useNavTitle(title?: string) {
  const navigation = useNavigation();
  useLayoutEffect(() => {
    navigation.setOptions({ title: title ?? "" });
  }, [navigation, title]);
}

export function LocaleSwitch() {
  const { locale, setLocale } = useI18n();
  return (
    <View style={{ flexDirection: "row", gap: 4, marginRight: 4 }}>
      {LOCALES.map((item) => {
        const on = item === locale;
        return (
          <Pressable
            key={item}
            onPress={() => {
              if (!on) haptic("select");
              setLocale(item);
            }}
            accessibilityRole="button"
            accessibilityLabel={localeLabel[item]}
            accessibilityState={{ selected: on }}
            hitSlop={4}
            style={{
              minWidth: 32,
              minHeight: 28,
              paddingHorizontal: 7,
              borderRadius: 999,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: on ? colors.primary : colors.chip,
            }}
          >
            <T
              style={{
                color: on ? colors.onPrimary : colors.primary,
                fontSize: 12,
              }}
            >
              {localeLabel[item]}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

export function BrandLockup() {
  const { t } = useI18n();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <Image
        source={require("../assets/images/icon.png")}
        style={{ width: 28, height: 28, borderRadius: 8 }}
        contentFit="cover"
        accessibilityIgnoresInvertColors
      />
      <T weight="extra" style={{ color: colors.primary, fontSize: 18 }}>
        {t("brand")}
      </T>
    </View>
  );
}

/** Same mark as the native splash, shown until fonts and the session resolve. */
export function BootSplash() {
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: brand.primaryDark,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Image
        source={require("../assets/images/splash-icon.png")}
        style={{ width: 300, height: 300 }}
        contentFit="contain"
        accessibilityLabel="Tražim Biz"
      />
    </View>
  );
}
