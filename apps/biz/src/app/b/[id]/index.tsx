import * as WebBrowser from "expo-web-browser";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { useRequireUser } from "@/auth";
import { sitePath } from "@/config";
import {
  loadBusinesses,
  loadEmailPref,
  loadPushPref,
  saveEmailPref,
  savePushPref,
  type BizCard,
} from "@/data";
import { useNavTitle } from "@/chrome";
import { useI18n, type MessageKey } from "@/i18n";
import { colors } from "@/theme";
import { Body, Card, Loading, Notice, Stars, Stat, T } from "@/ui";
import { EmailToggle, statusLabel } from "../../(tabs)";

const LINKS: { href: string; key: MessageKey }[] = [
  { href: "inquiries", key: "inquiries" },
  { href: "reviews", key: "reviews" },
  { href: "profile", key: "profile" },
  { href: "sponsorship", key: "sponsorship" },
];

export default function BusinessScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const auth = useRequireUser();
  const { t, locale } = useI18n();
  const router = useRouter();
  const [row, setRow] = useState<BizCard | null | undefined>(undefined);
  useNavTitle(row?.name ?? t("dashboardTitle"));
  const [emails, setEmails] = useState(true);
  const [pushes, setPushes] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!auth.userId || !id) return;
    let active = true;
    Promise.all([
      loadBusinesses(auth.userId, locale),
      loadEmailPref(auth.userId),
      loadPushPref(auth.userId),
    ])
      .then(([list, pref, push]) => {
        if (!active) return;
        setEmails(pref);
        setPushes(push);
        setRow(list.find((item) => item.id === id) ?? null);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [auth.userId, id, locale]);

  return (
    <View style={{ flex: 1 }}>
      {!auth.ready || row === undefined ? (
        error ? (
          <View style={{ padding: 20 }}>
            <Notice text={t("loadError")} />
          </View>
        ) : (
          <Loading />
        )
      ) : !row ? (
        <View style={{ padding: 20 }}>
          <Notice text={t("notFound")} tone="muted" />
        </View>
      ) : (
        <Body>
          <T weight="extra" style={{ fontSize: 28 }}>
            {row.name}
          </T>
          <T style={{ color: colors.muted }}>
            {row.cityName} · {statusLabel(t, row)}
            {row.verified ? ` · ${t("verified")}` : ""}
          </T>
          <Stars value={row.rating} />
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Stat label={t("statsViews")} value={row.views30} />
            <Stat label={t("statsContacts")} value={row.contacts30} />
          </View>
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
          <Pressable
            onPress={() => router.navigate("/inbox")}
            accessibilityRole="button"
          >
            <Card>
              <T weight="bold" style={{ fontSize: 18 }}>
                {t("tabInbox")}
              </T>
            </Card>
          </Pressable>
          {LINKS.map((link) => (
            <Pressable
              key={link.href}
              onPress={() => router.push(`/b/${id}/${link.href}`)}
              accessibilityRole="button"
            >
              <Card>
                <T weight="bold" style={{ fontSize: 18 }}>
                  {t(link.key)}
                </T>
              </Card>
            </Pressable>
          ))}
          <Pressable
            onPress={() =>
              WebBrowser.openBrowserAsync(sitePath(locale, `/b/${row.slug}`))
            }
            accessibilityRole="link"
          >
            <T weight="bold" style={{ color: colors.primary }}>
              {t("viewProfile")}
            </T>
          </Pressable>
        </Body>
      )}
    </View>
  );
}
