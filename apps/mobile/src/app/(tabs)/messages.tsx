import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, Pressable, RefreshControl, View } from "react-native";
import { useAuth } from "@/auth";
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
import { Button, CardSkeleton, Notice, T } from "@/ui";

export default function MessagesScreen() {
  const { t, locale } = useI18n();
  const { userId, ready } = useAuth();
  const router = useRouter();
  const [rows, setRows] = useState<ConversationRow[] | null>(null);
  const [emails, setEmails] = useState(true);
  const [pushes, setPushes] = useState(true);
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    async (fresh = false) => {
      void fresh;
      if (!userId) return;
      try {
        const [list, pref, push] = await Promise.all([
          listConversations("user"),
          loadMessagePref(userId),
          loadPushMessagePref(userId),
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
    },
    [userId],
  );

  useFocusEffect(
    useCallback(() => {
      if (ready && userId) load();
    }, [ready, userId, load]),
  );

  if (!ready) {
    return (
      <View style={{ flex: 1, padding: 16 }}>
        <CardSkeleton />
      </View>
    );
  }

  if (!userId) {
    return (
      <View style={{ flex: 1, padding: 20, gap: 12 }}>
        <T weight="extra" style={{ fontSize: 28 }}>
          {t("tabMessages")}
        </T>
        <T style={{ lineHeight: 22 }}>{t("messagesSignIn")}</T>
        <Button
          label={t("login")}
          onPress={() => router.navigate("/account")}
        />
      </View>
    );
  }

  const visible = rows ?? [];
  return (
    <FlatList
      data={visible}
      keyExtractor={(row) => row.id}
      contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 28 }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            load(true);
          }}
        />
      }
      ListHeaderComponent={
        <View style={{ gap: 12, marginBottom: 4 }}>
          <T weight="extra" style={{ fontSize: 28 }}>
            {t("tabMessages")}
          </T>
          <MailSwitch
            value={emails}
            label={t("emailMessages")}
            hint={t("emailMessagesHint")}
            onLabel={t("emailOn")}
            offLabel={t("emailOff")}
            onChange={async (next) => {
              const previous = emails;
              setEmails(next);
              const ok = await saveMessagePref(userId, next);
              if (!ok) setEmails(previous);
            }}
          />
          <MailSwitch
            value={pushes}
            label={t("pushMessages")}
            hint={t("pushMessagesHint")}
            onLabel={t("emailOn")}
            offLabel={t("emailOff")}
            onChange={async (next) => {
              const previous = pushes;
              setPushes(next);
              const ok = await savePushMessagePref(userId, next);
              if (!ok) setPushes(previous);
            }}
          />
          {error ? <Notice text={t("loadError")} /> : null}
        </View>
      }
      ListEmptyComponent={
        rows === null && !error ? (
          <CardSkeleton rows={3} />
        ) : error ? undefined : (
          <T style={{ color: colors.muted, lineHeight: 22 }}>
            {t("messagesEmpty")}
          </T>
        )
      }
      renderItem={({ item }) => (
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
              {item.business_name}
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
          <T numberOfLines={2} style={{ color: colors.muted }}>
            {item.last_message_body}
          </T>
          {item.last_message_at ? (
            <T style={{ color: colors.muted, fontSize: 12 }}>
              {when(locale, item.last_message_at)}
            </T>
          ) : null}
        </Pressable>
      )}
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

function MailSwitch({
  value,
  label,
  hint,
  onLabel,
  offLabel,
  onChange,
}: {
  value: boolean;
  label: string;
  hint: string;
  onLabel: string;
  offLabel: string;
  onChange: (next: boolean) => void;
}) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      onPress={() => onChange(!value)}
      style={{
        gap: 4,
        padding: 14,
        borderRadius: 16,
        backgroundColor: colors.card,
        borderWidth: 1,
        borderColor: colors.line,
      }}
    >
      <T weight="bold">{label}</T>
      <T style={{ color: colors.muted, fontSize: 13, lineHeight: 18 }}>
        {hint}
      </T>
      <T style={{ color: colors.primary }}>{value ? onLabel : offLabel}</T>
    </Pressable>
  );
}
