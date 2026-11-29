import AsyncStorage from "@react-native-async-storage/async-storage";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { formatEur } from "@trazim/shared";
import { useAuth } from "@/auth";
import { useNavTitle } from "@/chrome";
import { getProfile, openConversation, type Profile } from "@/data";
import { useI18n, reviewCount, type MessageKey } from "@/i18n";
import { colors } from "@/theme";
import {
  Badge,
  Button,
  ContactActions,
  CardSkeleton,
  Notice,
  Stars,
  T,
  responseKey,
  unitKey,
} from "@/ui";

export default function ProfileScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { t, locale } = useI18n();
  const { userId } = useAuth();
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);

  const load = useCallback(
    async (fresh = false) => {
      if (!slug) return;
      try {
        const next = await getProfile(slug, locale, fresh);
        setProfile(next);
        setMissing(!next);
        setError(null);
      } catch {
        setError(t("loadError"));
      }
    },
    [slug, locale, t],
  );

  useEffect(() => {
    load();
  }, [load]);

  const reply = responseKey(profile?.responseTime ?? null);
  useNavTitle(profile?.name);

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 28, gap: 18 }}
        refreshControl={
          <RefreshControl refreshing={false} onRefresh={() => load(true)} />
        }
      >
        {error ? (
          <View style={{ gap: 8 }}>
            <Notice text={error} />
            <Button label={t("retry")} onPress={load} />
          </View>
        ) : null}
        {missing ? <T>{t("emptyResults")}</T> : null}
        {!profile && !missing && !error ? <CardSkeleton rows={3} /> : null}
        {profile ? (
          <>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8 }}
            >
              {profile.photos.length ? (
                profile.photos.map((uri) => (
                  <Image
                    key={uri}
                    source={{ uri }}
                    style={{
                      width: 260,
                      height: 180,
                      borderRadius: 16,
                      backgroundColor: colors.chip,
                    }}
                    contentFit="cover"
                    cachePolicy="memory-disk"
                    recyclingKey={uri}
                    transition={120}
                  />
                ))
              ) : (
                <View
                  style={{
                    width: 260,
                    height: 180,
                    borderRadius: 16,
                    backgroundColor: colors.chip,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <T
                    weight="extra"
                    style={{ fontSize: 48, color: colors.primary }}
                  >
                    {profile.name.slice(0, 1)}
                  </T>
                </View>
              )}
            </ScrollView>
            <View style={{ gap: 6 }}>
              <T weight="extra" style={{ fontSize: 28, lineHeight: 34 }}>
                {profile.name}
              </T>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
              >
                <Stars value={profile.rating} size={18} />
                <T style={{ color: colors.muted }}>
                  {reviewCount(profile.ratingCount, locale)}
                </T>
              </View>
              <T style={{ color: colors.muted }}>
                {[profile.cityName, profile.address]
                  .filter(Boolean)
                  .join(" · ")}
              </T>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {profile.verified ? <Badge label={t("verified")} /> : null}
                {profile.open ? <Badge label={t("openNow")} tone="ok" /> : null}
                {profile.online ? <Badge label={t("online")} /> : null}
                {profile.emergency ? (
                  <Badge label={t("emergency")} tone="warm" />
                ) : null}
              </View>
              {reply ? <T style={{ color: colors.muted }}>{t(reply)}</T> : null}
              {profile.views ? (
                <T style={{ color: colors.muted }}>
                  {t("views", { count: profile.views })}
                </T>
              ) : null}
              {profile.underReview ? <Notice text={t("underReview")} /> : null}
            </View>
            <ContactActions
              businessId={profile.id}
              channels={profile.channels}
              website={profile.website}
              instagram={profile.instagram}
            />
            {userId === profile.ownerId ? null : (
              <Button
                label={t("sendMessage")}
                tone="ghost"
                pending={opening}
                onPress={async () => {
                  if (!userId) {
                    await AsyncStorage.setItem(
                      "trazim.auth.next",
                      `/b/${profile.slug}`,
                    );
                    router.push("/login");
                    return;
                  }
                  setOpening(true);
                  const result = await openConversation(profile.id);
                  setOpening(false);
                  if (!result.ok) {
                    setError(
                      t(result.error === "own" ? "chatOwn" : "chatError"),
                    );
                    return;
                  }
                  router.push(`/chat/${result.id}`);
                }}
              />
            )}
            <Button
              label={t("inquiryTo")}
              onPress={() =>
                router.push({
                  pathname: "/inquiry",
                  params: {
                    serviceId: profile.serviceId
                      ? String(profile.serviceId)
                      : "",
                    cityId: String(profile.cityId),
                    businessId: profile.id,
                    businessName: profile.name,
                  },
                })
              }
            />
            {profile.description ? (
              <Block title={t("about")}>
                <T style={{ lineHeight: 22 }}>{profile.description}</T>
              </Block>
            ) : null}
            {profile.services.length ? (
              <Block title={t("services")}>
                <T>{profile.services.join(" · ")}</T>
              </Block>
            ) : null}
            {profile.prices.length ? (
              <Block title={t("prices")}>
                {profile.prices.map((item) => (
                  <View
                    key={item.id}
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                      gap: 12,
                    }}
                  >
                    <T style={{ flex: 1 }}>{item.name}</T>
                    <T weight="bold">{priceText(item, locale, t)}</T>
                  </View>
                ))}
              </Block>
            ) : null}
            <Block title={t("hours")}>
              {[1, 2, 3, 4, 5, 6, 7].map((weekday) => {
                const row = profile.hours.find((h) => h.weekday === weekday);
                const day = t(`w${weekday}` as "w1");
                return (
                  <T key={weekday}>
                    {day} ·{" "}
                    {row
                      ? `${row.opensAt.slice(0, 5)}–${row.closesAt.slice(0, 5)}`
                      : t("closedDay")}
                  </T>
                );
              })}
            </Block>
            {profile.area.length ? (
              <Block title={t("serviceArea")}>
                <T>{profile.area.join(" · ")}</T>
              </Block>
            ) : null}
            {profile.languages.length ? (
              <Block title={t("languages")}>
                <T>
                  {profile.languages
                    .map((code) => {
                      try {
                        return (
                          new Intl.DisplayNames([locale], {
                            type: "language",
                          }).of(code) ?? code
                        );
                      } catch {
                        return code;
                      }
                    })
                    .join(", ")}
                </T>
              </Block>
            ) : null}
            <T style={{ color: colors.muted }}>
              {t("memberSince", { date: profile.memberSince })}
            </T>
            <Block title={t("reviews")}>
              {profile.reviews.length === 0 ? (
                <T style={{ color: colors.muted }}>{t("noReviews")}</T>
              ) : null}
              {profile.reviews.map((review) => (
                <View key={review.id} style={{ gap: 4, paddingVertical: 8 }}>
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                    }}
                  >
                    <T weight="bold">{review.author || t("anonymous")}</T>
                    <Stars value={review.rating} />
                  </View>
                  {review.body ? (
                    <T style={{ lineHeight: 22 }}>{review.body}</T>
                  ) : null}
                  <T style={{ color: colors.muted, fontSize: 13 }}>
                    {review.createdAt}
                    {review.edited ? ` · ${t("edited")}` : ""}
                  </T>
                  {review.photos.length ? (
                    <ScrollView horizontal contentContainerStyle={{ gap: 8 }}>
                      {review.photos.map((uri) => (
                        <Image
                          key={uri}
                          source={{ uri }}
                          style={{ width: 96, height: 96, borderRadius: 12 }}
                          contentFit="cover"
                          cachePolicy="memory-disk"
                          recyclingKey={uri}
                        />
                      ))}
                    </ScrollView>
                  ) : null}
                  {review.reply ? (
                    <View
                      style={{
                        backgroundColor: colors.chip,
                        borderRadius: 12,
                        padding: 10,
                        gap: 4,
                      }}
                    >
                      <T weight="bold">{t("ownerReply")}</T>
                      <T>{review.reply}</T>
                    </View>
                  ) : null}
                </View>
              ))}
              <Button
                label={t("writeReview")}
                tone="ghost"
                onPress={() =>
                  router.push({
                    pathname: "/review",
                    params: {
                      businessId: profile.id,
                      slug: profile.slug,
                      name: profile.name,
                      ownerId: profile.ownerId ?? "",
                    },
                  })
                }
              />
            </Block>
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

function Block({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View style={{ gap: 8 }}>
      <T weight="extra" style={{ fontSize: 20 }}>
        {title}
      </T>
      {children}
    </View>
  );
}

function priceText(
  item: Profile["prices"][number],
  locale: Parameters<typeof formatEur>[1],
  t: (key: MessageKey, vars?: Record<string, string | number>) => string,
) {
  const unit = t(unitKey(item.unit));
  if (item.kind === "free") return `${t("priceFree")} · ${unit}`;
  if (item.kind === "on_request" || item.priceFrom == null)
    return `${t("priceOnRequest")} · ${unit}`;
  const from = formatEur(item.priceFrom, locale);
  const amount =
    item.kind === "range" && item.priceTo != null
      ? `${from}–${formatEur(item.priceTo, locale)}`
      : item.kind === "from"
        ? t("priceFrom", { price: from })
        : from;
  return `${amount} · ${unit}`;
}
