import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { useRequireUser } from "@/auth";
import {
  formatDay,
  loadReviews,
  saveReviewReply,
  type ReviewItem,
} from "@/data";
import { useNavTitle } from "@/chrome";
import { haptic } from "@/haptics";
import { useI18n } from "@/i18n";
import { PhotoStrip } from "@/photo-strip";
import { colors } from "@/theme";
import { Body, Button, Card, Field, Loading, Notice, Stars, T } from "@/ui";

export default function ReviewsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const auth = useRequireUser();
  const { t, locale } = useI18n();
  useNavTitle(t("reviews"));
  const [rows, setRows] = useState<ReviewItem[] | null>(null);
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (!auth.ready || !id) return;
    let active = true;
    loadReviews(id)
      .then((list) => {
        if (active) setRows(list);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [auth.ready, id]);

  return (
    <View style={{ flex: 1 }}>
      {!auth.ready || (rows === null && !error) ? (
        <Loading />
      ) : error ? (
        <View style={{ padding: 20 }}>
          <Notice text={t("loadError")} />
        </View>
      ) : (
        <Body
          refreshing={refreshing}
          onRefresh={() => {
            if (!id) return;
            setRefreshing(true);
            loadReviews(id, true)
              .then(setRows)
              .catch(() => setError(true))
              .finally(() => setRefreshing(false));
          }}
        >
          {rows?.length === 0 ? (
            <Notice text={t("reviewsEmpty")} tone="muted" />
          ) : (
            rows?.map((row) => (
              <ReviewCard
                key={row.id}
                businessId={id ?? ""}
                review={row}
                day={formatDay(row.createdAt, locale)}
                onSaved={(reply) =>
                  setRows((list) =>
                    (list ?? []).map((item) =>
                      item.id === row.id ? { ...item, reply } : item,
                    ),
                  )
                }
              />
            ))
          )}
        </Body>
      )}
    </View>
  );
}

function ReviewCard({
  businessId,
  review,
  day,
  onSaved,
}: {
  businessId: string;
  review: ReviewItem;
  day: string;
  onSaved: (reply: string | null) => void;
}) {
  const { t } = useI18n();
  const [editing, setEditing] = useState(!review.reply);
  const [text, setText] = useState(review.reply ?? "");
  const [error, setError] = useState(false);
  const [pending, setPending] = useState(false);

  async function save(next: string) {
    const stored = next.trim() || null;
    const previous = review.reply;
    onSaved(stored);
    setPending(true);
    setError(false);
    const code = await saveReviewReply(review.id, next, businessId);
    setPending(false);
    if (code) {
      onSaved(previous);
      setError(true);
      return;
    }
    setText(stored ?? "");
    setEditing(!stored);
    haptic("success");
  }

  return (
    <Card>
      <T weight="bold">
        {review.author || t("anonymous")}
        <T style={{ color: colors.muted }}> · {day}</T>
      </T>
      <Stars value={review.rating} />
      {review.hidden ? (
        <T style={{ color: colors.muted, fontSize: 13 }}>{t("reviewHidden")}</T>
      ) : null}
      {review.body ? <T style={{ lineHeight: 22 }}>{review.body}</T> : null}
      <PhotoStrip
        uris={review.photos}
        label={(n) => t("reviewPhoto", { n })}
        closeLabel={t("closePhoto")}
      />
      {review.reply && !editing ? (
        <View style={{ gap: 8 }}>
          <T weight="bold">{t("yourReply")}</T>
          <T style={{ lineHeight: 22 }}>{review.reply}</T>
          <Button
            label={t("replyEdit")}
            tone="ghost"
            onPress={() => setEditing(true)}
          />
          <Button
            label={t("replyDelete")}
            tone="ghost"
            onPress={() => save("")}
            pending={pending}
          />
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          <Field
            label={t("replySave")}
            hint={t("replyPublic")}
            value={text}
            onChangeText={setText}
            lines={3}
            maxLength={2000}
            placeholder={t("replyPlaceholderReview")}
          />
          <Button
            label={t("replySave")}
            onPress={() => save(text)}
            pending={pending}
            disabled={!text.trim()}
          />
        </View>
      )}
      {error ? <Notice text={t("saveError")} /> : null}
    </Card>
  );
}
