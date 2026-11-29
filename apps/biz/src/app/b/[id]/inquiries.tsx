import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRequireUser } from "@/auth";
import { formatDay, loadInquiries, type InquiryItem } from "@/data";
import { useI18n, type MessageKey } from "@/i18n";
import { colors } from "@/theme";
import { Body, Card, Chip, Header, Loading, Notice, T } from "@/ui";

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
  const router = useRouter();
  const [rows, setRows] = useState<InquiryItem[] | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [error, setError] = useState(false);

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
    <SafeAreaView style={{ flex: 1 }}>
      <Header title={t("inquiries")} back account />
      {!auth.ready || (rows === null && !error) ? (
        <Loading />
      ) : error ? (
        <View style={{ padding: 20 }}>
          <Notice text={t("loadError")} />
        </View>
      ) : (
        <Body>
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
          {rows?.length === 0 ? (
            <Notice text={t("inquiriesEmpty")} tone="muted" />
          ) : shown.length === 0 ? (
            <Notice text={t("filterEmpty")} tone="muted" />
          ) : (
            shown.map((row) => (
              <Pressable
                key={row.id}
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
            ))
          )}
        </Body>
      )}
    </SafeAreaView>
  );
}

export function whenLabel(t: (key: MessageKey) => string, when: string | null) {
  if (when === "asap") return t("whenAsap");
  if (when === "this_week") return t("whenWeek");
  if (when === "this_month") return t("whenMonth");
  if (when === "flexible") return t("whenFlex");
  return "";
}
