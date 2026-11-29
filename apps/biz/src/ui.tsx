import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useEffect, useRef, type ReactNode } from "react";
import {
  ActivityIndicator,
  Animated,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type TextProps,
} from "react-native";
import { LOCALES, type Locale } from "@trazim/shared";
import { haptic } from "@/haptics";
import { useI18n, type MessageKey } from "@/i18n";
import { forgetPushToken } from "@/push-token";
import { supabase } from "@/supabase";
import { colors, font } from "@/theme";

const localeLabel: Record<Locale, string> = {
  "sr-Latn-ME": "ME",
  en: "EN",
  ru: "RU",
};

export function T({
  weight = "semibold",
  style,
  ...props
}: TextProps & { weight?: "semibold" | "bold" | "extra" }) {
  const family =
    weight === "extra"
      ? font.extra
      : weight === "bold"
        ? font.bold
        : font.semibold;
  return (
    <Text
      {...props}
      style={[{ fontFamily: family, color: colors.text }, style]}
    />
  );
}

export function Header({
  title,
  back,
  account,
}: {
  title?: string;
  back?: boolean;
  account?: boolean;
}) {
  const router = useRouter();
  const { t, locale, setLocale } = useI18n();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingHorizontal: 16,
        paddingVertical: 10,
      }}
    >
      {back ? (
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          hitSlop={8}
        >
          <T weight="bold" style={{ color: colors.primary, fontSize: 16 }}>
            {t("back")}
          </T>
        </Pressable>
      ) : (
        <Pressable onPress={() => router.replace("/")} accessibilityRole="link">
          <T weight="extra" style={{ color: colors.primary, fontSize: 18 }}>
            {t("brand")}
          </T>
        </Pressable>
      )}
      <T weight="bold" numberOfLines={1} style={{ flex: 1, fontSize: 16 }}>
        {title}
      </T>
      <View style={{ flexDirection: "row", gap: 4 }}>
        {LOCALES.map((item) => (
          <Pressable
            key={item}
            onPress={() => setLocale(item)}
            accessibilityRole="button"
            accessibilityState={{ selected: item === locale }}
            style={{
              paddingHorizontal: 7,
              paddingVertical: 4,
              borderRadius: 999,
              backgroundColor: item === locale ? colors.primary : colors.chip,
            }}
          >
            <T
              style={{
                color: item === locale ? colors.onPrimary : colors.primary,
                fontSize: 12,
              }}
            >
              {localeLabel[item]}
            </T>
          </Pressable>
        ))}
      </View>
      {account ? (
        <Pressable
          onPress={() => signOut()}
          accessibilityRole="button"
          hitSlop={6}
        >
          <T weight="bold" style={{ color: colors.primary, fontSize: 14 }}>
            {t("logout")}
          </T>
        </Pressable>
      ) : null}
    </View>
  );
}

export async function signOut() {
  await forgetPushToken().catch(() => {});
  await supabase?.auth.signOut();
}

export function Button({
  label,
  onPress,
  disabled,
  pending,
  tone = "primary",
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  pending?: boolean;
  tone?: "primary" | "ghost";
}) {
  const primary = tone === "primary";
  return (
    <Pressable
      onPress={() => {
        if (primary) haptic("tap");
        onPress();
      }}
      disabled={disabled || pending}
      accessibilityRole="button"
      style={{
        minHeight: 48,
        borderRadius: 14,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 16,
        backgroundColor: primary ? colors.primary : colors.card,
        borderWidth: primary ? 0 : 1,
        borderColor: colors.line,
        opacity: disabled ? 0.5 : 1,
      }}
    >
      {pending ? (
        <ActivityIndicator
          color={primary ? colors.onPrimary : colors.primary}
        />
      ) : (
        <T
          weight="bold"
          style={{
            color: primary ? colors.onPrimary : colors.text,
            fontSize: 16,
          }}
        >
          {label}
        </T>
      )}
    </Pressable>
  );
}

const GOOGLE_G = require("../assets/images/google-g.svg");

/** Light "Continue with Google" button: white fill, #747775 stroke, color G. */
export function GoogleButton({
  label,
  onPress,
  disabled,
  pending,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  pending?: boolean;
}) {
  const off = disabled || pending;
  return (
    <Pressable
      onPress={() => {
        haptic("tap");
        onPress();
      }}
      disabled={off}
      accessibilityRole="button"
      accessibilityState={{ disabled: off, busy: pending }}
      style={({ pressed }) => ({
        minHeight: 40,
        borderRadius: 4,
        borderWidth: 1,
        borderColor: "#747775",
        backgroundColor: pressed ? "#f1f3f4" : "#ffffff",
        paddingHorizontal: 12,
        opacity: disabled && !pending ? 0.38 : 1,
        justifyContent: "center",
      })}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Image
          source={GOOGLE_G}
          style={{ width: 20, height: 20 }}
          contentFit="contain"
          accessibilityElementsHidden
          importantForAccessibility="no"
        />
        <Text
          numberOfLines={1}
          style={{
            flex: 1,
            textAlign: "center",
            fontFamily: font.google,
            fontSize: 14,
            lineHeight: 20,
            letterSpacing: 0.25,
            color: "#1f1f1f",
          }}
        >
          {label}
        </Text>
        {pending ? (
          <ActivityIndicator color="#1f1f1f" style={{ width: 20 }} />
        ) : (
          <View style={{ width: 20 }} />
        )}
      </View>
    </Pressable>
  );
}

export function OrDivider({ label }: { label: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <View style={{ flex: 1, height: 1, backgroundColor: colors.line }} />
      <T
        style={{
          color: colors.muted,
          fontSize: 12,
          letterSpacing: 0.4,
          textTransform: "uppercase",
        }}
      >
        {label}
      </T>
      <View style={{ flex: 1, height: 1, backgroundColor: colors.line }} />
    </View>
  );
}

export function Field(
  props: TextInputProps & { label: string; hint?: string; lines?: number },
) {
  const { label, hint, lines, style, ...input } = props;
  return (
    <View style={{ gap: 6 }}>
      <T style={{ fontSize: 14 }}>{label}</T>
      <TextInput
        {...input}
        multiline={Boolean(lines)}
        numberOfLines={lines}
        placeholderTextColor={colors.muted}
        style={[
          {
            minHeight: lines ? 96 : 48,
            borderWidth: 1,
            borderColor: colors.line,
            borderRadius: 14,
            paddingHorizontal: 14,
            paddingVertical: lines ? 12 : 0,
            backgroundColor: colors.card,
            fontFamily: font.semibold,
            fontSize: 16,
            color: colors.text,
            textAlignVertical: lines ? "top" : "center",
          },
          style,
        ]}
      />
      {hint ? (
        <T style={{ color: colors.muted, fontSize: 12, lineHeight: 18 }}>
          {hint}
        </T>
      ) : null}
    </View>
  );
}

export function Stars({ value }: { value: number }) {
  const full = Math.round(value);
  return (
    <T style={{ color: colors.warmText, fontSize: 14, letterSpacing: 1 }}>
      {"★".repeat(full)}
      <T style={{ color: colors.line, fontSize: 14 }}>
        {"★".repeat(Math.max(0, 5 - full))}
      </T>
    </T>
  );
}

export function Notice({
  text,
  tone = "danger",
}: {
  text: string;
  tone?: "danger" | "ok" | "muted";
}) {
  const color =
    tone === "ok" ? colors.ok : tone === "muted" ? colors.muted : colors.danger;
  return (
    <T
      accessibilityRole="alert"
      style={{ color, fontSize: 14, lineHeight: 20 }}
    >
      {text}
    </T>
  );
}

export function Card({ children }: { children: ReactNode }) {
  return (
    <View
      style={{
        backgroundColor: colors.card,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: colors.line,
        padding: 16,
        gap: 10,
      }}
    >
      {children}
    </View>
  );
}

export function Chip({
  label,
  on,
  onPress,
}: {
  label: string;
  on?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={{
        borderRadius: 999,
        paddingHorizontal: 12,
        paddingVertical: 8,
        backgroundColor: on ? colors.primary : colors.chip,
      }}
    >
      <T
        style={{ color: on ? colors.onPrimary : colors.primary, fontSize: 13 }}
      >
        {label}
      </T>
    </Pressable>
  );
}

export function Body({
  children,
  refreshing,
  onRefresh,
}: {
  children: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
}) {
  return (
    <ScrollView
      contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 32 }}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={Boolean(refreshing)}
            onRefresh={onRefresh}
          />
        ) : undefined
      }
    >
      {children}
    </ScrollView>
  );
}

export function Skeleton({
  height,
  width = "100%",
  radius = 12,
}: {
  height: number;
  width?: number | `${number}%`;
  radius?: number;
}) {
  const opacity = useRef(new Animated.Value(0.45)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 750,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.45,
          duration: 750,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);
  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        height,
        width,
        borderRadius: radius,
        backgroundColor: colors.line,
        opacity,
      }}
    />
  );
}

export function CardSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <View style={{ gap: 12 }}>
      {Array.from({ length: rows }, (_, index) => (
        <View
          key={index}
          style={{
            flexDirection: "row",
            gap: 12,
            padding: 12,
            borderRadius: 18,
            backgroundColor: colors.card,
            borderWidth: 1,
            borderColor: colors.line,
          }}
        >
          <Skeleton width={72} height={72} radius={14} />
          <View style={{ flex: 1, gap: 8, justifyContent: "center" }}>
            <Skeleton height={16} width="70%" />
            <Skeleton height={12} width="42%" />
            <Skeleton height={12} width="88%" />
          </View>
        </View>
      ))}
    </View>
  );
}

export function Loading() {
  return (
    <View style={{ flex: 1, padding: 16 }}>
      <CardSkeleton />
    </View>
  );
}

export function Stat({ label, value }: { label: string; value: number }) {
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors.chip,
        borderRadius: 14,
        padding: 12,
        gap: 4,
      }}
    >
      <T style={{ color: colors.muted, fontSize: 13 }}>{label}</T>
      <T weight="extra" style={{ fontSize: 28 }}>
        {value}
      </T>
    </View>
  );
}

export function Segment({
  items,
  value,
  onChange,
}: {
  items: { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}
    >
      {items.map((item) => (
        <Chip
          key={item.id}
          label={item.label}
          on={item.id === value}
          onPress={() => onChange(item.id)}
        />
      ))}
    </ScrollView>
  );
}

export function errorText(t: (key: MessageKey) => string, code: string | null) {
  if (!code) return null;
  if (code === "name") return t("errName");
  if (code === "phone") return t("errPhone");
  if (code === "email") return t("errEmail");
  if (code === "viber") return t("errViber");
  if (code === "whatsapp") return t("errWhatsapp");
  if (code === "services") return t("servicesNeed");
  if (code === "price") return t("priceInvalid");
  if (code === "body") return t("replyShort");
  if (code === "duplicate") return t("replyDuplicate");
  if (code === "limit") return t("revealLimit");
  return t("saveError");
}
