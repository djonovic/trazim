import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/auth";
import { useI18n } from "@/i18n";
import {
  deferPushAsk,
  hrefForPush,
  listenForPushTaps,
  loadNotifications,
  pushWasDeferred,
  readExpoToken,
  registerPushToken,
  remotePushSupported,
} from "@/push-token";
import { colors } from "@/theme";
import { Button, Notice, T } from "@/ui";

/** After sign-in, explain the alert, then ask the system. Expo Go stays quiet. */
export function PushSetup() {
  const { userId } = useAuth();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const seen = useRef<string | null>(null);

  useEffect(() => {
    if (!userId || !remotePushSupported()) return;
    let active = true;
    let remove = () => {};
    const open = (data: Record<string, unknown>, id: string) => {
      if (seen.current === id) return;
      const href = hrefForPush(data);
      if (!href) return;
      seen.current = id;
      router.push(href);
    };
    loadNotifications().then(async (notifications) => {
      if (!active || !notifications) return;
      const subscription = listenForPushTaps(notifications, open);
      remove = () => subscription.remove();
      const last = await notifications.getLastNotificationResponseAsync();
      if (last) {
        open(
          (last.notification.request.content.data ?? {}) as Record<
            string,
            unknown
          >,
          last.notification.request.identifier,
        );
      }
      const current = await notifications.getPermissionsAsync();
      if (!active) return;
      if (current.status === "granted") {
        try {
          const token = await readExpoToken(notifications, "Tražim Biz");
          if (active) await registerPushToken(token);
        } catch (reason) {
          console.warn(
            "push token",
            reason instanceof Error ? reason.message : reason,
          );
        }
        return;
      }
      if (
        current.status === "undetermined" &&
        !(await pushWasDeferred()) &&
        active
      ) {
        setAsk(true);
      }
    });
    return () => {
      active = false;
      remove();
    };
  }, [userId]);

  async function allow() {
    setBusy(true);
    setError(false);
    try {
      const notifications = await loadNotifications();
      if (!notifications) {
        setError(true);
        return;
      }
      const result = await notifications.requestPermissionsAsync();
      if (result.status !== "granted") {
        await deferPushAsk();
        setAsk(false);
        return;
      }
      const token = await readExpoToken(notifications, "Tražim Biz");
      const ok = await registerPushToken(token);
      if (!ok) {
        setError(true);
        return;
      }
      setAsk(false);
    } catch (reason) {
      console.warn(
        "push permission",
        reason instanceof Error ? reason.message : reason,
      );
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  if (!ask) return null;
  return (
    <View
      style={{
        position: "absolute",
        left: 16,
        right: 16,
        bottom: Math.max(insets.bottom, 12) + 8,
        zIndex: 20,
        gap: 10,
        padding: 16,
        borderRadius: 18,
        backgroundColor: colors.card,
        borderWidth: 1,
        borderColor: colors.line,
      }}
    >
      <T weight="extra" style={{ fontSize: 18 }}>
        {t("pushTitle")}
      </T>
      <T style={{ color: colors.muted, lineHeight: 20 }}>{t("pushBody")}</T>
      {error ? <Notice text={t("pushError")} /> : null}
      <Button label={t("pushAllow")} onPress={allow} pending={busy} />
      <Button
        label={t("pushLater")}
        tone="ghost"
        disabled={busy}
        onPress={() => {
          setAsk(false);
          deferPushAsk().catch(() => {});
        }}
      />
    </View>
  );
}
