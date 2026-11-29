import AsyncStorage from "@react-native-async-storage/async-storage";
import { REVIEW_PHOTO_LIMIT, dropQuery } from "@trazim/shared";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useAuth } from "@/auth";
import {
  deleteReviewPhoto,
  ownReview,
  removeReview,
  saveReview,
  uploadReviewPhotos,
} from "@/data";
import { useNavTitle } from "@/chrome";
import { useI18n, type MessageKey } from "@/i18n";
import { prepareReviewPhoto } from "@/prepare-photo";
import { colors } from "@/theme";
import { Button, Field, Notice, T } from "@/ui";

const NEXT_KEY = "trazim.auth.next";
const RATES: MessageKey[] = ["rate1", "rate2", "rate3", "rate4", "rate5"];

type Draft = { rating: number; body: string; savedAt: number };
type ExistingPhoto = { id: string; url: string };
type Picked = { uri: string };

export default function ReviewScreen() {
  const params = useLocalSearchParams<{
    businessId?: string;
    slug?: string;
    name?: string;
    ownerId?: string;
  }>();
  const businessId = params.businessId ?? "";
  const { t } = useI18n();
  useNavTitle(t("writeReview"));
  const { userId, ready } = useAuth();
  const router = useRouter();
  const [rating, setRating] = useState(0);
  const [body, setBody] = useState("");
  const [name, setName] = useState("");
  const [needsName, setNeedsName] = useState(false);
  const [existingId, setExistingId] = useState<string | null>(null);
  const [existing, setExisting] = useState<ExistingPhoto[]>([]);
  const [picked, setPicked] = useState<Picked[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const own = Boolean(userId && params.ownerId && userId === params.ownerId);
  const draftKey = `trazim.review.${businessId}`;
  const room = REVIEW_PHOTO_LIMIT - existing.length - picked.length;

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
          setExisting(row.review.photos);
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

  async function pickPhotos() {
    if (room <= 0) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: room,
      quality: 1,
    });
    if (result.canceled) return;
    setPicked((list) =>
      [...list, ...result.assets.map((asset) => ({ uri: asset.uri }))].slice(
        0,
        REVIEW_PHOTO_LIMIT - existing.length,
      ),
    );
  }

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
    if (!result.ok) {
      setPending(false);
      setError(
        result.error === "limit"
          ? t("errReviewLimit")
          : result.error === "own"
            ? t("errOwn")
            : t("errGeneric"),
      );
      return;
    }
    setExistingId(result.reviewId);
    let failed = 0;
    if (picked.length) {
      const prepared = [];
      for (const file of picked) {
        const image = await prepareReviewPhoto(file);
        if (image) prepared.push(image);
      }
      const uploaded = await uploadReviewPhotos(result.reviewId, prepared);
      failed = picked.length - uploaded.saved;
      const row = await ownReview(businessId, userId).catch(() => null);
      if (row?.review) setExisting(row.review.photos);
      setPicked([]);
    }
    setPending(false);
    await AsyncStorage.removeItem(draftKey);
    if (params.slug) dropQuery(`profile:${params.slug}`);
    if (failed) {
      setError(t("photosFailed", { failed, total: picked.length }));
      return;
    }
    setDone(t("thanks"));
  }

  return (
    <View style={{ flex: 1 }}>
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
            <View style={{ gap: 8 }}>
              <T>{t("photosLabel")}</T>
              {userId ? (
                <View
                  style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
                >
                  {existing.map((photo) => (
                    <View key={photo.id} style={{ width: 88, gap: 4 }}>
                      <Image
                        source={{ uri: photo.url }}
                        style={{ width: 88, height: 88, borderRadius: 12 }}
                        contentFit="cover"
                      />
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t("removePhoto")}
                        onPress={async () => {
                          const ok = await deleteReviewPhoto(photo.id);
                          if (!ok) return setError(t("errGeneric"));
                          setExisting((list) =>
                            list.filter((item) => item.id !== photo.id),
                          );
                        }}
                      >
                        <T style={{ color: colors.danger, fontSize: 12 }}>
                          {t("removePhoto")}
                        </T>
                      </Pressable>
                    </View>
                  ))}
                  {picked.map((file, index) => (
                    <View
                      key={`${file.uri}-${index}`}
                      style={{ width: 88, gap: 4 }}
                    >
                      <Image
                        source={{ uri: file.uri }}
                        style={{ width: 88, height: 88, borderRadius: 12 }}
                        contentFit="cover"
                      />
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t("removePhoto")}
                        onPress={() =>
                          setPicked((list) =>
                            list.filter((_, i) => i !== index),
                          )
                        }
                      >
                        <T style={{ color: colors.danger, fontSize: 12 }}>
                          {t("removePhoto")}
                        </T>
                      </Pressable>
                    </View>
                  ))}
                </View>
              ) : (
                <T style={{ color: colors.muted, fontSize: 13 }}>
                  {t("photosAfterLogin")}
                </T>
              )}
              {userId && room > 0 ? (
                <Button
                  label={t("addPhotos")}
                  tone="ghost"
                  onPress={pickPhotos}
                />
              ) : null}
              <T style={{ color: colors.muted, fontSize: 13, lineHeight: 18 }}>
                {t("photosHint")}
              </T>
            </View>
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
    </View>
  );
}
