import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, Pressable, RefreshControl, View } from "react-native";
import { useRequireUser } from "@/auth";
import {
  listConversations,
  loadMessagePref,
  loadPushMessagePref,
  saveMessagePref,
  savePushMessagePref,
  type ConversationRow,
} from "@/data";
import { useI18n } from "@/i18n";
import { colors } from "@/theme";
import { Button, CardSkeleton, Loading, Notice, T } from "@/ui";

export default function InboxScreen() {
  const auth = useRequireUser();
  const { t, locale } = useI18n();
  const router = useRouter();
  const [rows, setRows] = useState<ConversationRow[] | null>(null);
  const [emails, setEmails] = useState(true);
  const [pushes, setPushes] = useState(true);
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!auth.userId) return;
    try {
      const [list, pref, push] = await Promise.all([
        listConversations("business"),
        loadMessagePref(auth.userId),
        loadPushMessagePref(auth.userId),
      ]);
      setRows(list.filter((row) => row.last_message_at));
      setEmails(pref);
      setPushes(push);
      setError(false);
    } catch {
      setError(true);
    } finally {
      setRefreshing(false);
    }
  }, [auth.userId]);

  useFocusEffect(
    useCallback(() => {
      if (auth.userId) load();
    }, [auth.userId, load]),
  );

  if (!auth.ready || (rows === null && !error)) {
    return (
      <View style={{ flex: 1 }}>
        {error ? (
          <View style={{ padding: 20, gap: 12 }}>
            <Notice text={t("loadError")} />
            <Button label={t("retry")} onPress={load} />
          </View>
        ) : (
          <Loading />
        )}
      </View>
    );
  }

  return (
    <FlatList
      data={rows ?? []}
      keyExtractor={(row) => row.id}
      contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 28 }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            load();
          }}
        />
      }
      ListHeaderComponent={
        <View style={{ gap: 12, marginBottom: 4 }}>
          <T weight="extra" style={{ fontSize: 28 }}>
            {t("inboxTitle")}
          </T>
          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: emails }}
            onPress={async () => {
              if (!auth.userId) return;
              const next = !emails;
              setEmails(next);
              const ok = await saveMessagePref(auth.userId, next);
              if (!ok) setEmails(!next);
            }}
            style={{
              gap: 4,
              padding: 14,
              borderRadius: 16,
              backgroundColor: colors.card,
              borderWidth: 1,
              borderColor: colors.line,
            }}
          >
            <T weight="bold">{t("emailMessages")}</T>
            <T style={{ color: colors.muted, fontSize: 13, lineHeight: 18 }}>
              {t("emailMessagesHint")}
            </T>
            <T style={{ color: colors.primary }}>
              {emails ? t("emailOn") : t("emailOff")}
            </T>
          </Pressable>
          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: pushes }}
            onPress={async () => {
              if (!auth.userId) return;
              const next = !pushes;
              setPushes(next);
              const ok = await savePushMessagePref(auth.userId, next);
              if (!ok) setPushes(!next);
            }}
            style={{
              gap: 4,
              padding: 14,
              borderRadius: 16,
              backgroundColor: colors.card,
              borderWidth: 1,
              borderColor: colors.line,
            }}
          >
            <T weight="bold">{t("pushMessages")}</T>
            <T style={{ color: colors.muted, fontSize: 13, lineHeight: 18 }}>
              {t("pushMessagesHint")}
            </T>
            <T style={{ color: colors.primary }}>
              {pushes ? t("emailOn") : t("emailOff")}
            </T>
          </Pressable>
          {error ? <Notice text={t("loadError")} /> : null}
        </View>
      }
      ListEmptyComponent={
        error ? undefined : rows === null ? (
          <CardSkeleton rows={3} />
        ) : (
          <T style={{ color: colors.muted, lineHeight: 22 }}>
            {t("inboxEmpty")}
          </T>
        )
      }
      renderItem={({ item }) => {
        const name = item.user_name.trim() || t("someone");
        return (
          <Pressable
            onPress={() => router.push(`/chat/${item.id}`)}
            accessibilityRole="button"
            style={{
              gap: 4,
              padding: 14,
              borderRadius: 16,
              backgroundColor: colors.card,
              borderWidth: 1,
              borderColor: colors.line,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                gap: 8,
              }}
            >
              <T weight="bold" style={{ flex: 1, fontSize: 16 }}>
                {name}
              </T>
              {item.unread > 0 ? (
                <View
                  style={{
                    minWidth: 22,
                    height: 22,
                    borderRadius: 11,
                    backgroundColor: colors.primary,
                    alignItems: "center",
                    justifyContent: "center",
                    paddingHorizontal: 6,
                  }}
                >
                  <T style={{ color: colors.onPrimary, fontSize: 12 }}>
                    {item.unread}
                  </T>
                </View>
              ) : null}
            </View>
            <T style={{ color: colors.muted, fontSize: 13 }}>
              {item.business_name}
            </T>
            <T numberOfLines={2} style={{ color: colors.muted }}>
              {item.last_message_body}
            </T>
            {item.last_message_at ? (
              <T style={{ color: colors.muted, fontSize: 12 }}>
                {when(locale, item.last_message_at)}
              </T>
            ) : null}
          </Pressable>
        );
      }}
    />
  );
}

function when(locale: string, iso: string) {
  const tag = locale === "sr-Latn-ME" ? "sr-Latn" : locale;
  return new Intl.DateTimeFormat(tag, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}
