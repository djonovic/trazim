import { useRouter } from "expo-router";
import { type ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type TextProps,
} from "react-native";
import { LOCALES, type Locale } from "@trazim/shared";
import { useI18n, type MessageKey } from "@/i18n";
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
          onPress={() => supabase?.auth.signOut()}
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
      onPress={onPress}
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

export function Body({ children }: { children: ReactNode }) {
  return (
    <ScrollView
      contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 32 }}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

export function Loading() {
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
      <ActivityIndicator color={colors.primary} />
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
