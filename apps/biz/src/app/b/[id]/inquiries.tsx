import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { FlatList, Pressable, RefreshControl, View } from "react-native";
import { useRequireUser } from "@/auth";
import { formatDay, loadInquiries, type InquiryItem } from "@/data";
import { useNavTitle } from "@/chrome";
import { useI18n, type MessageKey } from "@/i18n";
import { colors } from "@/theme";
import { Card, Chip, Loading, Notice, T } from "@/ui";

type Filter = "all" | "waiting" | "replied";

const FILTERS: { id: Filter; key: MessageKey }[] = [
  { id: "all", key: "filterAll" },
  { id: "waiting", key: "filterWaiting" },
  { id: "replied", key: "filterReplied" },
];

export default function InquiriesScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const auth = useRequireUser();
  const { t, locale } = useI18n();
  useNavTitle(t("inquiries"));
  const router = useRouter();
  const [rows, setRows] = useState<InquiryItem[] | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (!auth.ready || !id) return;
    let active = true;
    loadInquiries(id, locale)
      .then((list) => {
        if (active) setRows(list);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [auth.ready, id, locale]);

  const shown = (rows ?? []).filter((row) =>
    filter === "waiting" ? !row.reply : filter === "replied" ? row.reply : true,
  );

  return (
    <View style={{ flex: 1 }}>
      {!auth.ready || (rows === null && !error) ? (
        <Loading />
      ) : error ? (
        <View style={{ padding: 20 }}>
          <Notice text={t("loadError")} />
        </View>
      ) : (
        <FlatList
          data={shown}
          keyExtractor={(row) => row.id}
          contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                if (!id) return;
                setRefreshing(true);
                loadInquiries(id, locale, true)
                  .then(setRows)
                  .catch(() => setError(true))
                  .finally(() => setRefreshing(false));
              }}
            />
          }
          ListHeaderComponent={
            <View style={{ gap: 12, marginBottom: 4 }}>
              <T style={{ color: colors.muted, lineHeight: 20 }}>
                {t("inquiriesIntro")}
              </T>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {FILTERS.map((item) => (
                  <Chip
                    key={item.id}
                    label={t(item.key)}
                    on={filter === item.id}
                    onPress={() => setFilter(item.id)}
                  />
                ))}
              </View>
            </View>
          }
          ListEmptyComponent={
            <Notice
              text={rows?.length === 0 ? t("inquiriesEmpty") : t("filterEmpty")}
              tone="muted"
            />
          }
          renderItem={({ item: row }) => (
            <Pressable
              onPress={() => router.push(`/b/${id}/inquiry/${row.id}`)}
              accessibilityRole="button"
            >
              <Card>
                <T weight="bold">
                  {row.service} · {row.city}
                </T>
                <T style={{ color: colors.muted, fontSize: 13 }}>
                  {formatDay(row.createdAt, locale)}
                  {row.urgent ? ` · ${t("urgent")}` : ""}
                  {row.direct ? ` · ${t("direct")}` : ""}
                </T>
                <T numberOfLines={3} style={{ lineHeight: 20 }}>
                  {row.body}
                </T>
                {row.reply ? (
                  <T style={{ color: colors.primary }} numberOfLines={2}>
                    {t("yourReply")}: {row.reply}
                  </T>
                ) : (
                  <T style={{ color: colors.muted }}>{t("filterWaiting")}</T>
                )}
              </Card>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

export function whenLabel(t: (key: MessageKey) => string, when: string | null) {
  if (when === "asap") return t("whenAsap");
  if (when === "this_week") return t("whenWeek");
  if (when === "this_month") return t("whenMonth");
  if (when === "flexible") return t("whenFlex");
  return "";
}
