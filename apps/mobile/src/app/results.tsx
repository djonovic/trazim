import { Link, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { FlatList, Pressable, RefreshControl, View } from "react-native";
import { formatEur, type Locale } from "@trazim/shared";
import { useNavTitle } from "@/chrome";
import { listResults, namesFor, type BusinessCard } from "@/data";
import { useI18n, reviewCount } from "@/i18n";
import { colors } from "@/theme";
import {
  Badge,
  Button,
  CardSkeleton,
  Cover,
  Notice,
  Stars,
  T,
  responseKey,
} from "@/ui";

export default function ResultsScreen() {
  const params = useLocalSearchParams<{
    serviceId?: string;
    cityId?: string;
  }>();
  const serviceId = Number(params.serviceId);
  const cityId = Number(params.cityId);
  const { t, locale } = useI18n();
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [sponsored, setSponsored] = useState<BusinessCard[]>([]);
  const [rest, setRest] = useState<BusinessCard[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    async (fresh = false) => {
      if (!serviceId || !cityId) {
        setError(t("loadError"));
        setLoading(false);
        return;
      }
      try {
        const [names, list] = await Promise.all([
          namesFor(serviceId, cityId, locale),
          listResults(serviceId, cityId, locale, fresh),
        ]);
        setTitle([names.service, names.city].filter(Boolean).join(" "));
        setSponsored(list.sponsored);
        setRest(list.rest);
        setError(null);
      } catch {
        setError(t("loadError"));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [serviceId, cityId, locale, t],
  );

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  useNavTitle(title);

  const rows = useMemo(() => {
    const next: { key: string; card: BusinessCard; sponsored: boolean }[] = [];
    for (const card of sponsored) {
      next.push({ key: `s-${card.id}`, card, sponsored: true });
    }
    for (const card of rest)
      next.push({ key: card.id, card, sponsored: false });
    return next;
  }, [sponsored, rest]);

  return (
    <FlatList
      data={loading ? [] : rows}
      keyExtractor={(item) => item.key}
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
          <Button
            label={t("inquiry")}
            onPress={() =>
              router.push({
                pathname: "/inquiry",
                params: {
                  serviceId: String(serviceId),
                  cityId: String(cityId),
                },
              })
            }
          />
          {sponsored.length > 0 ? (
            <View style={{ gap: 2 }}>
              <T weight="extra" style={{ fontSize: 20 }}>
                {t("sponsored")}
              </T>
              <T style={{ color: colors.muted, fontSize: 13 }}>
                {t("sponsoredInfo")}
              </T>
            </View>
          ) : rest.length > 0 && title ? (
            <T weight="extra" style={{ fontSize: 20 }}>
              {title}
            </T>
          ) : null}
          {error ? (
            <View style={{ gap: 8 }}>
              <Notice text={error} />
              <Button label={t("retry")} onPress={() => load(true)} />
            </View>
          ) : null}
        </View>
      }
      ListEmptyComponent={
        error ? undefined : loading ? (
          <CardSkeleton />
        ) : (
          <T style={{ color: colors.muted }}>{t("emptyResults")}</T>
        )
      }
      renderItem={({ item, index }) => (
        <View style={{ gap: 12 }}>
          {item.sponsored === false &&
          sponsored.length > 0 &&
          index === sponsored.length ? (
            <T weight="extra" style={{ fontSize: 20 }}>
              {t("more")}
            </T>
          ) : null}
          <Card card={item.card} locale={locale} sponsored={item.sponsored} />
        </View>
      )}
    />
  );
}

function Card({
  card,
  locale,
  sponsored,
}: {
  card: BusinessCard;
  locale: Locale;
  sponsored?: boolean;
}) {
  const { t } = useI18n();
  const reply = responseKey(card.responseTime);
  return (
    <Link href={{ pathname: "/b/[slug]", params: { slug: card.slug } }} asChild>
      <Pressable
        style={{
          flexDirection: "row",
          gap: 12,
          padding: 12,
          borderRadius: 18,
          backgroundColor: colors.card,
          borderWidth: 1,
          borderColor: sponsored ? colors.warm : colors.line,
        }}
      >
        <Cover uri={card.coverUrl} letter={card.name} />
        <View style={{ flex: 1, gap: 4 }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {sponsored ? <Badge label={t("sponsored")} tone="warm" /> : null}
            {card.isNew && !sponsored ? <Badge label={t("fresh")} /> : null}
            {card.open ? <Badge label={t("openNow")} tone="ok" /> : null}
          </View>
          <T weight="bold" style={{ fontSize: 17 }}>
            {card.name}
            {card.verified ? ` · ${t("verified")}` : ""}
          </T>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Stars value={card.rating} />
            <T style={{ color: colors.muted, fontSize: 13 }}>
              {reviewCount(card.ratingCount, locale)}
            </T>
          </View>
          <T style={{ color: colors.muted, fontSize: 13 }} numberOfLines={2}>
            {[card.cityName, card.serviceNames.slice(0, 2).join(", ")]
              .filter(Boolean)
              .join(" · ")}
          </T>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {card.priceFrom != null ? (
              <T weight="bold" style={{ color: colors.primary }}>
                {t("priceFrom", { price: formatEur(card.priceFrom, locale) })}
              </T>
            ) : null}
            {card.views ? (
              <T style={{ color: colors.muted, fontSize: 13 }}>
                {t("views", { count: card.views })}
              </T>
            ) : null}
            {card.online ? <Badge label={t("online")} /> : null}
            {card.emergency ? (
              <Badge label={t("emergency")} tone="warm" />
            ) : null}
          </View>
          {reply ? (
            <T style={{ color: colors.muted, fontSize: 13 }}>{t(reply)}</T>
          ) : null}
        </View>
      </Pressable>
    </Link>
  );
}
