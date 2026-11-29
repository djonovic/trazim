import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/auth";
import { BrandLockup, LocaleSwitch } from "@/chrome";
import { listConversations } from "@/data";
import { haptic } from "@/haptics";
import { useI18n } from "@/i18n";
import { supabase } from "@/supabase";
import { colors, font } from "@/theme";

function useUnread() {
  const { userId } = useAuth();
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!userId || !supabase) return;
    const client = supabase;
    let active = true;
    const load = () => {
      listConversations("user")
        .then((rows) => {
          if (!active) return;
          setCount(
            rows.reduce(
              (sum, row) => sum + (row.last_message_at ? row.unread : 0),
              0,
            ),
          );
        })
        .catch(() => {});
    };
    load();
    const app = AppState.addEventListener("change", (state) => {
      if (state === "active") load();
    });
    const channel = client
      .channel(`inbox-user-${userId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "conversations" },
        load,
      )
      .subscribe();
    return () => {
      active = false;
      app.remove();
      client.removeChannel(channel);
    };
  }, [userId]);
  if (count <= 0) return undefined;
  return count > 9 ? "9+" : String(count);
}

export default function TabLayout() {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const unread = useUnread();
  return (
    <Tabs
      screenListeners={{
        tabPress: () => haptic("select"),
      }}
      screenOptions={{
        headerStyle: { backgroundColor: colors.card },
        headerTintColor: colors.primary,
        headerShadowVisible: false,
        headerTitleStyle: {
          fontFamily: font.bold,
          fontSize: 17,
          color: colors.text,
        },
        headerRight: () => <LocaleSwitch />,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.line,
          height: 60 + insets.bottom,
          paddingTop: 6,
          paddingBottom: insets.bottom,
        },
        tabBarLabelStyle: {
          fontFamily: font.semibold,
          fontSize: 11,
          lineHeight: 14,
        },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t("tabHome"),
          headerTitle: () => <BrandLockup />,
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name="search"
              size={size}
              color={typeof color === "string" ? color : colors.muted}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="inquiries"
        options={{
          title: t("tabInquiries"),
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name="chatbubbles-outline"
              size={size}
              color={typeof color === "string" ? color : colors.muted}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="messages"
        options={{
          title: t("tabMessages"),
          tabBarBadge: unread,
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name="chatbubble-ellipses-outline"
              size={size}
              color={typeof color === "string" ? color : colors.muted}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: t("tabAccount"),
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name="person-circle-outline"
              size={size}
              color={typeof color === "string" ? color : colors.muted}
            />
          ),
        }}
      />
    </Tabs>
  );
}
