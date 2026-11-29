import { Link, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/auth";
import { closeInquiry, listMyInquiries, type MyInquiry } from "@/data";
import { useI18n } from "@/i18n";
import { colors } from "@/theme";
import { Button, ContactActions, Header, Notice, T, signOut } from "@/ui";

export default function InquiriesScreen() {
  const { t } = useI18n();
  const { userId, email, ready } = useAuth();
  const { locale } = useI18n();
  const router = useRouter();
  const [rows, setRows] = useState<MyInquiry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!userId) return;
    try {
      setRows(await listMyInquiries(userId, locale));
      setError(null);
    } catch {
      setError(t("loadError"));
    } finally {
      setRefreshing(false);
    }
  }, [userId, locale, t]);

  useEffect(() => {
    if (ready) load();
  }, [ready, load]);

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <Header back title={t("myInquiries")} />
      <ScrollView
        contentContainerStyle={{ padding: 16, gap: 12 }}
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
        {!ready ? null : !userId ? (
          <View style={{ gap: 12 }}>
            <T style={{ lineHeight: 22 }}>{t("signInInquiries")}</T>
            <Button label={t("login")} onPress={() => router.push("/login")} />
          </View>
        ) : (
          <>
            <T style={{ color: colors.muted }}>{email}</T>
            {error ? <Notice text={error} /> : null}
            {rows.length === 0 && !error ? (
              <T style={{ color: colors.muted }}>{t("noInquiries")}</T>
            ) : null}
            {rows.map((row) => (
              <InquiryCard
                key={row.id}
                row={row}
                onClose={async () => {
                  if (!userId) return;
                  const ok = await closeInquiry(row.id, userId);
                  if (!ok) setError(t("errGeneric"));
                  else load();
                }}
              />
            ))}
            <Button
              label={t("logout")}
              tone="ghost"
              onPress={async () => {
                await signOut();
                router.replace("/");
              }}
            />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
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
