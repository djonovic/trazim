import * as WebBrowser from "expo-web-browser";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { useRequireUser } from "@/auth";
import { newBusinessPath } from "@/config";
import {
  loadBusinesses,
  loadEmailPref,
  loadPushPref,
  saveEmailPref,
  savePushPref,
  type BizCard,
} from "@/data";
import { useI18n } from "@/i18n";
import { isConfigured } from "@/supabase";
import { colors } from "@/theme";
import { Body, Button, Card, Loading, Notice, Stars, Stat, T } from "@/ui";

export default function DashboardScreen() {
  const auth = useRequireUser();
  const { t, locale } = useI18n();
  const router = useRouter();
  const [rows, setRows] = useState<BizCard[] | null>(null);
  const [emails, setEmails] = useState(true);
  const [pushes, setPushes] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (!auth.userId) return;
    let active = true;
    Promise.all([
      loadBusinesses(auth.userId, locale, attempt > 0),
      loadEmailPref(auth.userId, attempt > 0),
      loadPushPref(auth.userId, attempt > 0),
    ])
      .then(([list, pref, push]) => {
        if (!active) return;
        setEmails(pref);
        setPushes(push);
        setError(false);
        if (list.length === 1 && attempt === 0) {
          router.replace(`/b/${list[0].id}`);
          return;
        }
        setRows(list);
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setRefreshing(false);
      });
    return () => {
      active = false;
    };
  }, [auth.userId, locale, router, attempt]);

  if (!isConfigured) {
    return (
      <View style={{ flex: 1 }}>
        <View style={{ padding: 20 }}>
          <Notice text={t("notConfigured")} />
        </View>
      </View>
    );
  }
  if (!auth.ready || rows === null) {
    return (
      <View style={{ flex: 1 }}>
        {error ? (
          <View style={{ padding: 20, gap: 12 }}>
            <Notice text={t("loadError")} />
            <Button
              label={t("retry")}
              onPress={() => {
                setError(false);
                setAttempt((n) => n + 1);
              }}
            />
          </View>
        ) : (
          <Loading />
        )}
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <Body
        refreshing={refreshing}
        onRefresh={() => {
          setRefreshing(true);
          setAttempt((n) => n + 1);
        }}
      >
        <T weight="extra" style={{ fontSize: 28 }}>
          {t("dashboardTitle")}
        </T>
        <EmailToggle
          value={emails}
          push={pushes}
          onChange={async (next) => {
            const previous = emails;
            setEmails(next);
            const ok = await saveEmailPref(auth.userId!, next);
            if (!ok) setEmails(previous);
            return ok;
          }}
          onPushChange={async (next) => {
            const previous = pushes;
            setPushes(next);
            const ok = await savePushPref(auth.userId!, next);
            if (!ok) setPushes(previous);
            return ok;
          }}
        />
        {rows.length === 0 ? (
          <Card>
            <T style={{ color: colors.muted, lineHeight: 22 }}>{t("empty")}</T>
            <Button
              label={t("addOnWeb")}
              onPress={() =>
                WebBrowser.openBrowserAsync(newBusinessPath(locale))
              }
            />
          </Card>
        ) : (
          <>
            <T style={{ color: colors.muted }}>{t("pickBusiness")}</T>
            {rows.map((row) => (
              <Pressable
                key={row.id}
                onPress={() => router.push(`/b/${row.id}`)}
                accessibilityRole="button"
              >
                <Card>
                  <T weight="bold" style={{ fontSize: 18 }}>
                    {row.name}
                    {row.verified ? ` · ${t("verified")}` : ""}
                  </T>
                  <T style={{ color: colors.muted, fontSize: 13 }}>
                    {row.cityName} · {statusLabel(t, row)}
                  </T>
                  <Stars value={row.rating} />
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    <Stat label={t("statsViews")} value={row.views30} />
                    <Stat label={t("statsContacts")} value={row.contacts30} />
                  </View>
                </Card>
              </Pressable>
            ))}
          </>
        )}
      </Body>
    </View>
  );
}

export function EmailToggle({
  value,
  push,
  onChange,
  onPushChange,
}: {
  value: boolean;
  push: boolean;
  onChange: (next: boolean) => Promise<boolean>;
  onPushChange: (next: boolean) => Promise<boolean>;
}) {
  const { t } = useI18n();
  const [error, setError] = useState(false);
  const [pushError, setPushError] = useState(false);
  const [pending, setPending] = useState(false);
  const [pushPending, setPushPending] = useState(false);
  return (
    <>
      <Card>
        <T weight="bold" style={{ fontSize: 18 }}>
          {t("emailTitle")}
        </T>
        <T style={{ color: colors.muted, lineHeight: 20 }}>
          {t("emailInquiriesHint")}
        </T>
        <Pressable
          accessibilityRole="switch"
          accessibilityLabel={t("emailInquiries")}
          accessibilityState={{ checked: value, disabled: pending }}
          disabled={pending}
          onPress={() => {
            setPending(true);
            setError(false);
            onChange(!value).then((ok) => {
              setError(!ok);
              setPending(false);
            });
          }}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            opacity: pending ? 0.6 : 1,
          }}
        >
          <View style={{ flex: 1, gap: 2 }}>
            <T>{t("emailInquiries")}</T>
            <T style={{ color: colors.muted, fontSize: 13 }}>
              {value ? t("emailOn") : t("emailOff")}
            </T>
          </View>
          <TrackSwitch on={value} />
        </Pressable>
        {error ? <Notice text={t("saveError")} /> : null}
      </Card>
      <Card>
        <T weight="bold" style={{ fontSize: 18 }}>
          {t("pushTitle")}
        </T>
        <T style={{ color: colors.muted, lineHeight: 20 }}>
          {t("pushInquiriesHint")}
        </T>
        <Pressable
          accessibilityRole="switch"
          accessibilityLabel={t("pushInquiries")}
          accessibilityState={{ checked: push, disabled: pushPending }}
          disabled={pushPending}
          onPress={() => {
            setPushPending(true);
            setPushError(false);
            onPushChange(!push).then((ok) => {
              setPushError(!ok);
              setPushPending(false);
            });
          }}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            opacity: pushPending ? 0.6 : 1,
          }}
        >
          <View style={{ flex: 1, gap: 2 }}>
            <T>{t("pushInquiries")}</T>
            <T style={{ color: colors.muted, fontSize: 13 }}>
              {push ? t("emailOn") : t("emailOff")}
            </T>
          </View>
          <TrackSwitch on={push} />
        </Pressable>
        {pushError ? <Notice text={t("saveError")} /> : null}
      </Card>
    </>
  );
}

/** 48×28 track, 22px knob, 3px inset. Travel is 20px, so the knob stays inside. */
function TrackSwitch({ on }: { on: boolean }) {
  const knob = 22;
  const pad = 3;
  const width = 48;
  const travel = width - knob - pad * 2;
  return (
    <View
      style={{
        width,
        height: 28,
        borderRadius: 999,
        backgroundColor: on ? colors.primary : colors.line,
        padding: pad,
        justifyContent: "center",
      }}
    >
      <View
        style={{
          width: knob,
          height: knob,
          borderRadius: knob / 2,
          backgroundColor: "#ffffff",
          transform: [{ translateX: on ? travel : 0 }],
        }}
      />
    </View>
  );
}

export function statusLabel(
  t: (
    key:
      | "statusActive"
      | "statusPending"
      | "statusRejected"
      | "statusSuspended"
      | "underReview",
  ) => string,
  row: { status: BizCard["status"]; underReview: boolean },
) {
  const base =
    row.status === "active"
      ? t("statusActive")
      : row.status === "pending"
        ? t("statusPending")
        : row.status === "rejected"
          ? t("statusRejected")
          : t("statusSuspended");
  return row.underReview ? `${base} · ${t("underReview")}` : base;
}
