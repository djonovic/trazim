import { Image } from "expo-image";
import { Link, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Linking,
  Pressable,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type TextProps,
} from "react-native";
import { LOCALES, type Locale } from "@trazim/shared";
import { useAuth } from "@/auth";
import { revealContact, type Channels } from "@/data";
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

export function Header({ title, back }: { title?: string; back?: boolean }) {
  const router = useRouter();
  const { t, locale, setLocale } = useI18n();
  const { userId } = useAuth();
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
        <Link href="/" asChild>
          <Pressable accessibilityRole="link">
            <T weight="extra" style={{ color: colors.primary, fontSize: 22 }}>
              {t("brand")}
            </T>
          </Pressable>
        </Link>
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
      <Link href={userId ? "/inquiries" : "/login"} asChild>
        <Pressable accessibilityRole="link" hitSlop={6}>
          <T weight="bold" style={{ color: colors.primary, fontSize: 14 }}>
            {userId ? t("myInquiries") : t("login")}
          </T>
        </Pressable>
      </Link>
    </View>
  );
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

export function Field(props: TextInputProps & { label: string }) {
  const { label, style, ...input } = props;
  return (
    <View style={{ gap: 6 }}>
      <T style={{ fontSize: 14 }}>{label}</T>
      <TextInput
        {...input}
        placeholderTextColor={colors.muted}
        style={[
          {
            minHeight: 48,
            borderWidth: 1,
            borderColor: colors.line,
            borderRadius: 14,
            paddingHorizontal: 14,
            backgroundColor: colors.card,
            fontFamily: font.semibold,
            fontSize: 16,
            color: colors.text,
          },
          style,
        ]}
      />
    </View>
  );
}

export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  const full = Math.round(value);
  return (
    <T style={{ color: colors.warmText, fontSize: size, letterSpacing: 1 }}>
      {"★".repeat(full)}
      <T style={{ color: colors.line, fontSize: size }}>
        {"★".repeat(5 - full)}
      </T>
    </T>
  );
}

export function Badge({
  label,
  tone = "chip",
}: {
  label: string;
  tone?: "chip" | "warm" | "ok";
}) {
  const background =
    tone === "warm" ? colors.warm : tone === "ok" ? "#e5f6ee" : colors.chip;
  const color =
    tone === "warm"
      ? colors.warmText
      : tone === "ok"
        ? "#146c43"
        : colors.primary;
  return (
    <View
      style={{
        backgroundColor: background,
        borderRadius: 999,
        paddingHorizontal: 8,
        paddingVertical: 3,
      }}
    >
      <T style={{ color, fontSize: 12 }}>{label}</T>
    </View>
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

export function Notice({
  text,
  tone = "danger",
}: {
  text: string;
  tone?: "danger" | "ok";
}) {
  return (
    <T
      accessibilityRole="alert"
      style={{ color: tone === "ok" ? "#146c43" : colors.danger, fontSize: 14 }}
    >
      {text}
    </T>
  );
}

export function Cover({ uri, letter }: { uri: string | null; letter: string }) {
  if (!uri) {
    return (
      <View
        style={{
          width: 88,
          height: 88,
          borderRadius: 14,
          backgroundColor: colors.chip,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <T weight="extra" style={{ color: colors.primary, fontSize: 28 }}>
          {letter.slice(0, 1)}
        </T>
      </View>
    );
  }
  return (
    <Image
      source={{ uri }}
      style={{
        width: 88,
        height: 88,
        borderRadius: 14,
        backgroundColor: colors.chip,
      }}
      contentFit="cover"
      cachePolicy="memory-disk"
      recyclingKey={uri}
      transition={120}
    />
  );
}

const digits = (value: string) => value.replace(/[^\d+]/g, "");

function linkFor(
  kind: "phone" | "viber" | "whatsapp" | "email",
  value: string,
) {
  if (kind === "phone") return `tel:${digits(value)}`;
  if (kind === "viber")
    return `viber://chat?number=${encodeURIComponent(digits(value))}`;
  if (kind === "whatsapp")
    return `https://wa.me/${digits(value).replace(/^\+/, "")}`;
  return `mailto:${value}`;
}

export function ContactActions({
  businessId,
  channels,
  website,
  instagram,
}: {
  businessId: string;
  channels: Channels;
  website?: string | null;
  instagram?: string | null;
}) {
  const { t } = useI18n();
  const [revealed, setRevealed] = useState<Partial<Record<string, string>>>({});
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function open(kind: "phone" | "viber" | "whatsapp" | "email") {
    const known = revealed[kind];
    if (known) {
      if (kind !== "phone") await Linking.openURL(linkFor(kind, known));
      return;
    }
    setPending(kind);
    const result = await revealContact(businessId, kind).catch(() => ({
      ok: false as const,
      error: "generic",
    }));
    setPending(null);
    if (!result.ok) {
      setError(
        result.error === "limit" ? t("contactLimit") : t("contactError"),
      );
      return;
    }
    setError(null);
    setRevealed((prev) => ({ ...prev, [kind]: result.value }));
    if (kind !== "phone") await Linking.openURL(linkFor(kind, result.value));
  }

  const kinds = (
    [
      ["phone", t("call")],
      ["viber", t("viber")],
      ["whatsapp", t("whatsapp")],
      ["email", t("email")],
    ] as const
  ).filter(([kind]) => channels[kind]);

  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {kinds.map(([kind, label]) => (
          <Pressable
            key={kind}
            onPress={() => open(kind)}
            accessibilityRole="button"
            style={{
              minHeight: 44,
              borderRadius: 12,
              paddingHorizontal: 14,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: kind === "phone" ? colors.primary : colors.card,
              borderWidth: kind === "phone" ? 0 : 1,
              borderColor: colors.line,
            }}
          >
            <T
              weight="bold"
              style={{
                color: kind === "phone" ? colors.onPrimary : colors.text,
              }}
            >
              {pending === kind
                ? "…"
                : kind === "phone" && revealed.phone
                  ? revealed.phone
                  : label}
            </T>
          </Pressable>
        ))}
        {website ? (
          <Pressable
            onPress={() => Linking.openURL(website)}
            accessibilityRole="link"
            style={outline}
          >
            <T weight="bold">{t("website")}</T>
          </Pressable>
        ) : null}
        {instagram ? (
          <Pressable
            onPress={() =>
              Linking.openURL(
                instagram.startsWith("http")
                  ? instagram
                  : `https://instagram.com/${instagram.replace(/^@/, "")}`,
              )
            }
            accessibilityRole="link"
            style={outline}
          >
            <T weight="bold">{t("instagram")}</T>
          </Pressable>
        ) : null}
      </View>
      {error ? <Notice text={error} /> : null}
    </View>
  );
}

const outline = {
  minHeight: 44,
  borderRadius: 12,
  paddingHorizontal: 14,
  alignItems: "center" as const,
  justifyContent: "center" as const,
  backgroundColor: colors.card,
  borderWidth: 1,
  borderColor: colors.line,
};

export async function signOut() {
  await forgetPushToken().catch(() => {});
  await supabase?.auth.signOut();
}

export function unitKey(unit: string): MessageKey {
  switch (unit) {
    case "hour":
      return "uHour";
    case "m2":
      return "uM2";
    case "piece":
      return "uPiece";
    case "job":
      return "uJob";
    case "session":
      return "uSession";
    case "day":
      return "uDay";
    default:
      return "uMonth";
  }
}

export function responseKey(
  bucket: "minutes" | "hour" | "hours" | "day" | null,
): MessageKey | null {
  if (bucket === "minutes") return "rMinutes";
  if (bucket === "hour") return "rHour";
  if (bucket === "hours") return "rHours";
  if (bucket === "day") return "rDay";
  return null;
}
