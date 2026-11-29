import * as WebBrowser from "expo-web-browser";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRequireUser } from "@/auth";
import { panelPath, paymentTermsPath } from "@/config";
import {
  formatDay,
  loadBusinesses,
  loadSponsorships,
  type SponsorRow,
} from "@/data";
import { useI18n, type MessageKey } from "@/i18n";
import { colors } from "@/theme";
import { Body, Button, Card, Header, Loading, Notice, T } from "@/ui";

const SCOPE: Record<SponsorRow["scope"], MessageKey> = {
  home: "scopeHome",
  service: "scopeService",
  city: "scopeCity",
  service_city: "scopeServiceCity",
};

const PHASE: Record<SponsorRow["phase"], MessageKey> = {
  active: "phaseActive",
  upcoming: "phaseUpcoming",
  paused: "phasePaused",
  past: "phasePast",
  cancelled: "phaseCancelled",
};

export default function SponsorshipScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const auth = useRequireUser();
  const { t, locale } = useI18n();
  const [rows, setRows] = useState<SponsorRow[] | null>(null);
  const [active, setActive] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!auth.userId || !id) return;
    let live = true;
    Promise.all([
      loadSponsorships(id, locale),
      loadBusinesses(auth.userId, locale),
    ])
      .then(([list, businesses]) => {
        if (!live) return;
        setRows(list);
        setActive(businesses.find((b) => b.id === id)?.status === "active");
      })
      .catch(() => {
        if (live) setError(true);
      });
    return () => {
      live = false;
    };
  }, [auth.userId, id, locale]);

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <Header title={t("sponsorshipTitle")} back account />
      {!auth.ready || (rows === null && !error) ? (
        <Loading />
      ) : error ? (
        <View style={{ padding: 20 }}>
          <Notice text={t("loadError")} />
        </View>
      ) : (
        <Body>
          <T weight="extra" style={{ fontSize: 28 }}>
            {t("sponsorshipTitle")}
          </T>
          <T style={{ color: colors.muted, lineHeight: 22 }}>
            {t("sponsorshipLead")}
          </T>
          {rows?.length === 0 ? (
            <Notice text={t("sponsorshipEmpty")} tone="muted" />
          ) : (
            rows?.map((row) => {
              const place = [t(SCOPE[row.scope]), row.serviceName, row.cityName]
                .filter(Boolean)
                .join(" · ");
              return (
                <Card key={row.id}>
                  <T weight="bold">{place}</T>
                  <T style={{ color: colors.muted }}>
                    {t(PHASE[row.phase])} · {formatDay(row.startsAt, locale)} –{" "}
                    {formatDay(row.endsAt, locale)}
                  </T>
                </Card>
              );
            })
          )}
          <Card>
            <T style={{ color: colors.muted, lineHeight: 22 }}>
              {t("buyHint")}
            </T>
            <Button
              label={t("buyOnWeb")}
              disabled={!active}
              onPress={() => WebBrowser.openBrowserAsync(panelPath(locale))}
            />
            {!active ? <Notice text={t("notActive")} tone="muted" /> : null}
            <Button
              label={t("termsLink")}
              tone="ghost"
              onPress={() =>
                WebBrowser.openBrowserAsync(paymentTermsPath(locale))
              }
            />
          </Card>
        </Body>
      )}
    </SafeAreaView>
  );
}
