import { Link, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { formatEur, type Locale } from "@trazim/shared";
import { listResults, namesFor, type BusinessCard } from "@/data";
import { useI18n, reviewCount } from "@/i18n";
import { colors } from "@/theme";
import {
  Badge,
  Button,
  Cover,
  Header,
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

  const load = useCallback(async () => {
    if (!serviceId || !cityId) {
      setError(t("loadError"));
      setLoading(false);
      return;
    }
    try {
      const [names, list] = await Promise.all([
        namesFor(serviceId, cityId, locale),
        listResults(serviceId, cityId, locale),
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
  }, [serviceId, cityId, locale, t]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <Header back title={title} />
      <ScrollView
        contentContainerStyle={{ padding: 16, gap: 16 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              load();
            }}
          />
        }
      >
        <Button
          label={t("inquiry")}
          onPress={() =>
            router.push({
              pathname: "/inquiry",
              params: { serviceId: String(serviceId), cityId: String(cityId) },
            })
          }
        />
        {error ? (
          <View style={{ gap: 8 }}>
            <Notice text={error} />
            <Button label={t("retry")} onPress={load} />
          </View>
        ) : null}
        {loading ? <T style={{ color: colors.muted }}>{t("search")}…</T> : null}
        {!loading && !error && sponsored.length === 0 && rest.length === 0 ? (
          <T style={{ color: colors.muted }}>{t("emptyResults")}</T>
        ) : null}
        {sponsored.length > 0 ? (
          <Section title={t("sponsored")} hint={t("sponsoredInfo")}>
            {sponsored.map((card) => (
              <Card key={card.id} card={card} locale={locale} sponsored />
            ))}
          </Section>
        ) : null}
        {rest.length > 0 ? (
          <Section title={sponsored.length ? t("more") : title}>
            {rest.map((card) => (
              <Card key={card.id} card={card} locale={locale} />
            ))}
          </Section>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <View style={{ gap: 10 }}>
      <View style={{ gap: 2 }}>
        <T weight="extra" style={{ fontSize: 20 }}>
          {title}
        </T>
        {hint ? (
          <T style={{ color: colors.muted, fontSize: 13 }}>{hint}</T>
        ) : null}
      </View>
      {children}
    </View>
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
