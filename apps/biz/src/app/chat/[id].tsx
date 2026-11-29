import { useFocusEffect, useLocalSearchParams } from "expo-router";
import { HeaderHeightContext } from "expo-router/react-navigation";
import { use, useCallback, useEffect, useState } from "react";
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  TextInput,
  View,
} from "react-native";
import { useRequireUser } from "@/auth";
import { useNavTitle } from "@/chrome";
import {
  listConversations,
  listThread,
  markRead,
  postMessage,
  type ChatMessage,
} from "@/data";
import { useI18n } from "@/i18n";
import { supabase } from "@/supabase";
import { colors, font } from "@/theme";
import { Notice, Skeleton, T } from "@/ui";

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const auth = useRequireUser();
  const { t, locale } = useI18n();
  const headerHeight = use(HeaderHeightContext) ?? 0;
  const [title, setTitle] = useState(t("inboxTitle"));
  const [subtitle, setSubtitle] = useState("");
  const [messages, setMessages] = useState<ChatMessage[] | null>(null);
  const [missing, setMissing] = useState(false);
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  useNavTitle(title);

  const load = useCallback(async () => {
    if (!id || !auth.userId) return;
    try {
      const [rows, thread] = await Promise.all([
        listConversations("business"),
        listThread(id),
      ]);
      const convo = rows.find((row) => row.id === id);
      setMissing(!convo);
      if (convo) {
        setTitle(convo.user_name.trim() || t("someone"));
        setSubtitle(convo.business_name);
      }
      setMessages(thread);
      setError(null);
      markRead(id).catch(() => {});
    } catch {
      setError(t("loadError"));
    }
  }, [id, auth.userId, t]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  useEffect(() => {
    if (!id || !supabase) return;
    const client = supabase;
    const channel = client
      .channel(`biz-messages:${id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${id}`,
        },
        (payload) => {
          const row = payload.new as ChatMessage;
          if (!row?.id) return;
          setMessages((current) =>
            current?.some((item) => item.id === row.id)
              ? current
              : [...(current ?? []), row],
          );
          if (row.sender_id !== auth.userId) markRead(id).catch(() => {});
        },
      )
      .subscribe();
    return () => {
      client.removeChannel(channel);
    };
  }, [id, auth.userId]);

  async function send() {
    const text = body.trim();
    if (!id || !text || pending) return;
    if (text.length > 2000) {
      setError(t("chatInvalid"));
      return;
    }
    setPending(true);
    setError(null);
    const result = await postMessage(id, text);
    setPending(false);
    if (!result.ok) {
      setError(
        t(
          result.error === "limit"
            ? "chatLimit"
            : result.error === "invalid"
              ? "chatInvalid"
              : "chatError",
        ),
      );
      return;
    }
    setBody("");
    setMessages((current) =>
      current?.some((item) => item.id === result.message.id)
        ? current
        : [...(current ?? []), result.message],
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bg }}
      behavior={Platform.OS === "web" ? undefined : "padding"}
      keyboardVerticalOffset={Platform.OS === "ios" ? headerHeight : 0}
    >
      {subtitle ? (
        <T
          style={{
            color: colors.muted,
            fontSize: 13,
            paddingHorizontal: 16,
            paddingTop: 8,
          }}
        >
          {subtitle}
        </T>
      ) : null}
      {error ? (
        <View style={{ paddingHorizontal: 16, paddingTop: 8 }}>
          <Notice text={error} />
        </View>
      ) : null}
      {missing ? (
        <View style={{ flex: 1, padding: 20 }}>
          <T style={{ color: colors.muted }}>{t("inboxEmpty")}</T>
        </View>
      ) : (
        <FlatList
          inverted
          data={[...(messages ?? [])].reverse()}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingVertical: 12,
            flexGrow: 1,
          }}
          ListEmptyComponent={
            messages === null ? (
              <View style={{ gap: 10, transform: [{ scaleY: -1 }] }}>
                <Skeleton height={42} width="62%" />
                <Skeleton height={42} width="74%" />
                <Skeleton height={42} width="48%" />
              </View>
            ) : (
              <T
                style={{
                  color: colors.muted,
                  textAlign: "center",
                  lineHeight: 22,
                  transform: [{ scaleY: -1 }],
                }}
              >
                {t("chatEmpty")}
              </T>
            )
          }
          renderItem={({ item }) => {
            const mine = item.sender_id === auth.userId;
            return (
              <View
                style={{
                  alignItems: mine ? "flex-end" : "flex-start",
                  marginVertical: 4,
                }}
              >
                <View
                  style={{
                    maxWidth: "82%",
                    borderRadius: 18,
                    borderBottomRightRadius: mine ? 4 : 18,
                    borderBottomLeftRadius: mine ? 18 : 4,
                    backgroundColor: mine ? colors.primary : colors.card,
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                  }}
                >
                  <T
                    style={{
                      color: mine ? colors.onPrimary : colors.text,
                      lineHeight: 21,
                    }}
                  >
                    {item.body}
                  </T>
                  <T
                    style={{
                      marginTop: 4,
                      fontSize: 11,
                      color: mine ? "rgba(255,255,255,0.75)" : colors.muted,
                    }}
                  >
                    {when(locale, item.created_at)}
                  </T>
                </View>
              </View>
            );
          }}
        />
      )}
      <View
        style={{
          flexDirection: "row",
          alignItems: "flex-end",
          gap: 8,
          padding: 12,
          borderTopWidth: 1,
          borderTopColor: colors.line,
          backgroundColor: colors.card,
        }}
      >
        <TextInput
          value={body}
          onChangeText={setBody}
          placeholder={t("chatPlaceholder")}
          placeholderTextColor={colors.muted}
          multiline
          maxLength={2000}
          style={{
            flex: 1,
            minHeight: 44,
            maxHeight: 120,
            borderWidth: 1,
            borderColor: colors.line,
            borderRadius: 16,
            paddingHorizontal: 14,
            paddingTop: 10,
            paddingBottom: 10,
            backgroundColor: colors.bg,
            fontFamily: font.semibold,
            fontSize: 16,
            color: colors.text,
          }}
        />
        <Pressable
          onPress={send}
          disabled={pending || body.trim().length === 0}
          accessibilityRole="button"
          style={{
            minHeight: 44,
            borderRadius: 16,
            paddingHorizontal: 16,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: colors.primary,
            opacity: pending || body.trim().length === 0 ? 0.5 : 1,
          }}
        >
          <T weight="bold" style={{ color: colors.onPrimary }}>
            {t("chatSend")}
          </T>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

function when(locale: string, iso: string) {
  const tag = locale === "sr-Latn-ME" ? "sr-Latn" : locale;
  return new Intl.DateTimeFormat(tag, {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}
