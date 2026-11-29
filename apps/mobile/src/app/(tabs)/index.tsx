import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import {
  popularPicks,
  refreshTaxonomy,
  searchCities,
  searchServices,
  type PickItem,
} from "@/data";
import { useI18n } from "@/i18n";
import { isConfigured } from "@/supabase";
import { colors } from "@/theme";
import { Button, Field, Notice, Skeleton, T } from "@/ui";

export default function HomeScreen() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [serviceQuery, setServiceQuery] = useState("");
  const [cityQuery, setCityQuery] = useState("");
  const [service, setService] = useState<PickItem | null>(null);
  const [city, setCity] = useState<PickItem | null>(null);
  const [active, setActive] = useState<"service" | "city" | null>(null);
  const [items, setItems] = useState<PickItem[]>([]);
  const [popular, setPopular] = useState<{
    services: PickItem[];
    cities: PickItem[];
  }>({
    services: [],
    cities: [],
  });
  const [error, setError] = useState<string | null>(null);
  const [picksReady, setPicksReady] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (!isConfigured) return;
    let active = true;
    popularPicks(locale)
      .then((next) => {
        if (active) setPopular(next);
      })
      .catch(() => {
        if (active) setError(t("loadError"));
      })
      .finally(() => {
        if (active) setPicksReady(true);
      });
    return () => {
      active = false;
    };
  }, [locale, t]);

  const reload = useCallback(() => {
    setRefreshing(true);
    refreshTaxonomy()
      .then(() => popularPicks(locale))
      .then(setPopular)
      .catch(() => setError(t("loadError")))
      .finally(() => {
        setPicksReady(true);
        setRefreshing(false);
      });
  }, [locale, t]);

  useEffect(() => {
    if (!active || !isConfigured) return;
    const query = active === "service" ? serviceQuery : cityQuery;
    const handle = setTimeout(() => {
      const run = active === "service" ? searchServices : searchCities;
      run(query, locale)
        .then(setItems)
        .catch(() => setItems([]));
    }, 200);
    return () => clearTimeout(handle);
  }, [active, serviceQuery, cityQuery, locale]);

  if (!isConfigured) {
    return (
      <View style={{ flex: 1, padding: 20 }}>
        <Notice text={t("notConfigured")} />
      </View>
    );
  }

  const suggestions = active ? items : [];

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={reload} />
        }
        contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: 28 }}
      >
        <View style={{ gap: 8 }}>
          <T weight="extra" style={{ fontSize: 34, lineHeight: 40 }}>
            {t("homeTitle")}
          </T>
          <T style={{ color: colors.muted, fontSize: 16, lineHeight: 24 }}>
            {t("homeText")}
          </T>
        </View>
        <View
          style={{
            backgroundColor: colors.card,
            borderRadius: 20,
            borderWidth: 1,
            borderColor: colors.line,
            padding: 16,
            gap: 14,
          }}
        >
          <Field
            label={t("service")}
            value={serviceQuery}
            placeholder={t("servicePh")}
            onChangeText={(value) => {
              setServiceQuery(value);
              setService(null);
              setActive("service");
            }}
            onFocus={() => setActive("service")}
          />
          <Field
            label={t("city")}
            value={cityQuery}
            placeholder={t("cityPh")}
            onChangeText={(value) => {
              setCityQuery(value);
              setCity(null);
              setActive("city");
            }}
            onFocus={() => setActive("city")}
          />
          {active && suggestions.length > 0 ? (
            <View style={{ gap: 4 }}>
              {suggestions.map((item) => (
                <Pressable
                  key={item.id}
                  onPress={() => {
                    if (active === "service") {
                      setService(item);
                      setServiceQuery(item.label);
                    } else {
                      setCity(item);
                      setCityQuery(item.label);
                    }
                    setActive(null);
                  }}
                  style={{ paddingVertical: 10, paddingHorizontal: 8 }}
                >
                  <T>{item.label}</T>
                </Pressable>
              ))}
            </View>
          ) : null}
          {active &&
          serviceQuery.trim() &&
          suggestions.length === 0 &&
          active === "service" ? (
            <T style={{ color: colors.muted }}>
              {t("noMatches", { query: serviceQuery })}
            </T>
          ) : null}
          <Button
            label={t("search")}
            disabled={!service || !city}
            onPress={() => {
              if (!service || !city) return;
              router.push({
                pathname: "/results",
                params: {
                  serviceId: String(service.id),
                  cityId: String(city.id),
                },
              });
            }}
          />
        </View>
        {picksReady ? (
          <>
            <ChipRow
              title={t("popularServices")}
              items={popular.services}
              onPick={(item) => {
                setService(item);
                setServiceQuery(item.label);
              }}
            />
            <ChipRow
              title={t("popularCities")}
              items={popular.cities}
              onPick={(item) => {
                setCity(item);
                setCityQuery(item.label);
              }}
            />
          </>
        ) : (
          <View style={{ gap: 10 }}>
            <Skeleton height={16} width="46%" />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              <Skeleton height={36} width={120} radius={999} />
              <Skeleton height={36} width={96} radius={999} />
              <Skeleton height={36} width={140} radius={999} />
            </View>
          </View>
        )}
        {error ? <Notice text={error} /> : null}
      </ScrollView>
    </View>
  );
}

function ChipRow({
  title,
  items,
  onPick,
}: {
  title: string;
  items: PickItem[];
  onPick: (item: PickItem) => void;
}) {
  if (!items.length) return null;
  return (
    <View style={{ gap: 8 }}>
      <T weight="bold">{title}</T>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {items.map((item) => (
          <Pressable
            key={item.id}
            onPress={() => onPick(item)}
            style={{
              backgroundColor: colors.card,
              borderWidth: 1,
              borderColor: colors.line,
              borderRadius: 999,
              paddingHorizontal: 12,
              paddingVertical: 8,
            }}
          >
            <T>{item.label}</T>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
