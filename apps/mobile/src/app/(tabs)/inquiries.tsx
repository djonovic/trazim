import { Link, useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";
import { useAuth } from "@/auth";
import { closeInquiry, listMyInquiries, type MyInquiry } from "@/data";
import { haptic } from "@/haptics";
import { useI18n } from "@/i18n";
import { colors } from "@/theme";
import { Button, CardSkeleton, ContactActions, Notice, T, signOut } from "@/ui";

export default function InquiriesScreen() {
  const { t, locale } = useI18n();
  const { userId, email, ready } = useAuth();
  const router = useRouter();
  const [rows, setRows] = useState<MyInquiry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    async (fresh = false) => {
      if (!userId) return;
      try {
        setRows(await listMyInquiries(userId, locale, fresh));
        setError(null);
      } catch {
        setError(t("loadError"));
      } finally {
        setRefreshing(false);
      }
    },
    [userId, locale, t],
  );

  useFocusEffect(
    useCallback(() => {
      if (ready && userId) load();
    }, [ready, userId, load]),
  );

  if (!ready) {
    return (
      <View style={{ flex: 1, padding: 16 }}>
        <CardSkeleton />
      </View>
    );
  }

  if (!userId) {
    return (
      <View style={{ flex: 1, padding: 20, gap: 12 }}>
        <T weight="extra" style={{ fontSize: 28 }}>
          {t("myInquiries")}
        </T>
        <T style={{ lineHeight: 22 }}>{t("signInInquiries")}</T>
        <Button
          label={t("login")}
          onPress={() => router.navigate("/account")}
        />
      </View>
    );
  }

  return (
    <FlatList
      data={rows ?? []}
      keyExtractor={(row) => row.id}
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
          <T style={{ color: colors.muted }}>{email}</T>
          {error ? <Notice text={error} /> : null}
        </View>
      }
      ListEmptyComponent={
        error ? undefined : rows === null ? (
          <CardSkeleton rows={3} />
        ) : (
          <T style={{ color: colors.muted }}>{t("noInquiries")}</T>
        )
      }
      renderItem={({ item }) => (
        <InquiryCard
          row={item}
          onClose={async () => {
            if (!userId || !rows) return;
            const previous = rows;
            setRows(rows.filter((row) => row.id !== item.id));
            const ok = await closeInquiry(item.id, userId);
            if (!ok) {
              setRows(previous);
              setError(t("errGeneric"));
              return;
            }
            haptic("success");
          }}
        />
      )}
      ListFooterComponent={
        <Button
          label={t("logout")}
          tone="ghost"
          onPress={async () => {
            await signOut();
          }}
        />
      }
    />
  );
}

function InquiryCard({
  row,
  onClose,
}: {
  row: MyInquiry;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const status =
    row.status === "approved"
      ? t("active")
      : row.status === "rejected"
        ? t("rejected")
        : t("closed");
  return (
    <View
      style={{
        backgroundColor: colors.card,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: colors.line,
        padding: 14,
        gap: 8,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          gap: 8,
        }}
      >
        <T weight="bold" style={{ flex: 1 }}>
          {row.title}
        </T>
        <T style={{ color: colors.muted }}>{status}</T>
      </View>
      <T style={{ lineHeight: 22 }}>{row.body}</T>
      <T style={{ color: colors.muted, fontSize: 13 }}>
        {row.revealCount
          ? t("opened", { count: row.revealCount })
          : t("noneOpened")}
      </T>
      {row.responses.length === 0 ? (
        <T style={{ color: colors.muted }}>{t("noReplies")}</T>
      ) : (
        row.responses.map((response) => (
          <View
            key={response.businessId}
            style={{
              backgroundColor: colors.chip,
              borderRadius: 12,
              padding: 10,
              gap: 6,
            }}
          >
            {response.active && response.slug ? (
              <Link
                href={{
                  pathname: "/b/[slug]",
                  params: { slug: response.slug },
                }}
              >
                <T weight="bold" style={{ color: colors.primary }}>
                  {response.name || t("replyFrom")}
                </T>
              </Link>
            ) : (
              <T weight="bold">{response.name || t("replyFrom")}</T>
            )}
            <T style={{ lineHeight: 22 }}>{response.body}</T>
            {response.active ? (
              <ContactActions
                businessId={response.businessId}
                channels={response.channels}
                website={response.website}
                instagram={response.instagram}
              />
            ) : null}
          </View>
        ))
      )}
      {row.status === "approved" ? (
        <Button label={t("closeInquiry")} tone="ghost" onPress={onClose} />
      ) : null}
    </View>
  );
}
