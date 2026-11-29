import AsyncStorage from "@react-native-async-storage/async-storage";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/auth";
import { ownReview, removeReview, saveReview } from "@/data";
import { useI18n, type MessageKey } from "@/i18n";
import { colors } from "@/theme";
import { Button, Field, Header, Notice, T } from "@/ui";

const NEXT_KEY = "trazim.auth.next";
const RATES: MessageKey[] = ["rate1", "rate2", "rate3", "rate4", "rate5"];

type Draft = { rating: number; body: string; savedAt: number };

export default function ReviewScreen() {
  const params = useLocalSearchParams<{
    businessId?: string;
    slug?: string;
    name?: string;
    ownerId?: string;
  }>();
  const businessId = params.businessId ?? "";
  const { t } = useI18n();
  const { userId, ready } = useAuth();
  const router = useRouter();
  const [rating, setRating] = useState(0);
  const [body, setBody] = useState("");
  const [name, setName] = useState("");
  const [needsName, setNeedsName] = useState(false);
  const [existingId, setExistingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const own = Boolean(userId && params.ownerId && userId === params.ownerId);
  const draftKey = `trazim.review.${businessId}`;

  useEffect(() => {
    if (!ready || !userId || !businessId || own) return;
    ownReview(businessId, userId)
      .then(async (row) => {
        setNeedsName(!row.name.trim());
        setName(row.name);
        if (row.review) {
          setExistingId(row.review.id);
          setRating(row.review.rating);
          setBody(row.review.body);
          return;
        }
        const raw = await AsyncStorage.getItem(draftKey);
        if (!raw) return;
        const draft = JSON.parse(raw) as Draft;
        if (Date.now() - draft.savedAt > 24 * 3600_000) return;
        setRating(draft.rating);
        setBody(draft.body);
        setNotice(t("reviewDraft"));
      })
      .catch(() => {});
  }, [ready, userId, businessId, own, draftKey, t]);

  async function submit() {
    setError(null);
    if (rating < 1) return setError(t("errRating"));
    if (!userId) {
      await AsyncStorage.setItem(
        draftKey,
        JSON.stringify({ rating, body, savedAt: Date.now() }),
      );
      await AsyncStorage.setItem(
        NEXT_KEY,
        `/review?businessId=${businessId}&slug=${params.slug ?? ""}&name=${encodeURIComponent(params.name ?? "")}&ownerId=${params.ownerId ?? ""}`,
      );
      router.push({ pathname: "/login", params: { reason: "review" } });
      return;
    }
    if (needsName && name.trim().length < 2) return setError(t("errName"));
    setPending(true);
    const result = await saveReview({
      userId,
      businessId,
      rating,
      body,
      name: name.trim(),
      existingId,
      needsName,
    });
    setPending(false);
    if (!result.ok) {
      setError(
        result.error === "limit"
          ? t("errReviewLimit")
          : result.error === "own"
            ? t("errOwn")
            : t("errGeneric"),
      );
      return;
    }
    await AsyncStorage.removeItem(draftKey);
    setDone(t("thanks"));
  }

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <Header back title={t("writeReview")} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, gap: 14 }}
      >
        <T weight="extra" style={{ fontSize: 26, lineHeight: 32 }}>
          {t("reviewTitle", { name: params.name ?? "" })}
        </T>
        {own ? <T>{t("ownBusiness")}</T> : null}
        {!own && done ? (
          <View style={{ gap: 12 }}>
            <Notice text={done} tone="ok" />
            {params.slug ? (
              <Button
                label={t("back")}
                onPress={() =>
                  router.replace({
                    pathname: "/b/[slug]",
                    params: { slug: params.slug! },
                  })
                }
              />
            ) : null}
          </View>
        ) : null}
        {!own && !done ? (
          <>
            {notice ? <Notice text={notice} tone="ok" /> : null}
            {existingId ? <T>{t("editReview")}</T> : null}
            <T>{t("yourRating")}</T>
            <View style={{ flexDirection: "row", gap: 6 }}>
              {RATES.map((key, index) => {
                const value = index + 1;
                const on = value <= rating;
                return (
                  <Pressable
                    key={key}
                    onPress={() => setRating(value)}
                    accessibilityRole="button"
                    accessibilityLabel={`${value} ${t(key)}`}
                    style={{ padding: 4 }}
                  >
                    <T
                      style={{
                        fontSize: 32,
                        color: on ? colors.warmText : colors.line,
                      }}
                    >
                      ★
                    </T>
                  </Pressable>
                );
              })}
            </View>
            {rating > 0 ? <T weight="bold">{t(RATES[rating - 1]!)}</T> : null}
            <Field
              label={t("experience")}
              value={body}
              placeholder={t("experiencePh")}
              onChangeText={setBody}
              multiline
              style={{
                minHeight: 120,
                textAlignVertical: "top",
                paddingTop: 12,
              }}
            />
            {needsName || !userId ? (
              <Field
                label={t("yourName")}
                value={name}
                placeholder={t("nameHint")}
                onChangeText={setName}
              />
            ) : null}
            <T style={{ color: colors.muted, fontSize: 13, lineHeight: 18 }}>
              {t("guidelines")}
            </T>
            {error ? <Notice text={error} /> : null}
            <Button
              label={
                pending
                  ? t("publishing")
                  : existingId
                    ? t("saveReview")
                    : t("publish")
              }
              onPress={submit}
              pending={pending}
            />
            {existingId && userId ? (
              <Button
                label={t("deleteReview")}
                tone="ghost"
                onPress={async () => {
                  const ok = await removeReview(existingId, userId);
                  if (!ok) setError(t("errGeneric"));
                  else setDone(t("reviewDeleted"));
                }}
              />
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
