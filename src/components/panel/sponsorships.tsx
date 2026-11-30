"use client";

import { Loader2 } from "lucide-react";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import {
  cancelSponsorshipSubscription,
  startSponsorshipCheckout,
} from "@/app/actions/sponsorships";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { formatEur } from "@/lib/format";
import {
  sponsorChargeCents,
  SPONSOR_SCOPES,
  type SponsorScope,
  type SponsorshipPhase,
  type SponsorTerm,
} from "@/lib/sponsorship-pricing";

export type PanelSponsorship = {
  id: string;
  scope: SponsorScope;
  serviceName: string | null;
  cityName: string | null;
  startsAt: string;
  endsAt: string;
  phase: SponsorshipPhase;
  canCancel: boolean;
  cancelAtPeriodEnd: boolean;
};

const field =
  "h-10 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-primary";

function formatDay(iso: string, locale: Locale) {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeZone: "Europe/Podgorica",
  }).format(new Date(iso));
}

const PHASE_ORDER = {
  active: 0,
  upcoming: 1,
  paused: 2,
  past: 3,
  cancelled: 4,
};

export function SponsorshipPanel({
  businessId,
  businessStatus,
  services,
  cities,
  sponsorships,
  paymentsEnabled,
  locale,
}: {
  businessId: string;
  businessStatus: string;
  services: { id: number; name: string }[];
  cities: { id: number; name: string }[];
  sponsorships: PanelSponsorship[];
  paymentsEnabled: boolean;
  locale: Locale;
}) {
  const t = useTranslations("Sponsor");
  const scopes = SPONSOR_SCOPES.filter((scope) => {
    if (
      (scope === "service" || scope === "service_city") &&
      services.length === 0
    ) {
      return false;
    }
    if ((scope === "city" || scope === "service_city") && cities.length === 0) {
      return false;
    }
    return true;
  });
  const [scope, setScope] = useState<SponsorScope>(
    scopes.includes("service_city") ? "service_city" : (scopes[0] ?? "home"),
  );
  const [serviceId, setServiceId] = useState<number | null>(
    services[0]?.id ?? null,
  );
  const [cityId, setCityId] = useState<number | null>(cities[0]?.id ?? null);
  const [term, setTerm] = useState<SponsorTerm>("month");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [stopped, setStopped] = useState<Record<string, true>>({});
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [cancelling, startCancel] = useTransition();

  const needsService = scope === "service" || scope === "service_city";
  const needsCity = scope === "city" || scope === "service_city";
  const canBuy = paymentsEnabled && businessStatus === "active";
  const rows = [...sponsorships].sort(
    (a, b) => PHASE_ORDER[a.phase] - PHASE_ORDER[b.phase],
  );

  function submit() {
    setError(null);
    startTransition(async () => {
      const res = await startSponsorshipCheckout({
        businessId,
        scope,
        serviceId: needsService ? serviceId : null,
        cityId: needsCity ? cityId : null,
        term,
        locale,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      window.location.href = res.url;
    });
  }

  function cancel(id: string) {
    setCancelError(null);
    startCancel(async () => {
      const res = await cancelSponsorshipSubscription(id);
      if (!res.ok) {
        setCancelError(id);
        return;
      }
      setStopped((prev) => ({ ...prev, [id]: true }));
    });
  }

  return (
    <section className="space-y-4 border-t pt-4">
      <div>
        <h3 className="font-bold">{t("title")}</h3>
        <p className="text-sm text-muted-foreground">{t("lead")}</p>
      </div>

      {rows.length > 0 && (
        <ul className="space-y-2">
          {rows.map((row) => {
            const place = [
              t(`scopes.${row.scope}`),
              row.serviceName,
              row.cityName,
            ]
              .filter(Boolean)
              .join(" · ");
            const ending = row.cancelAtPeriodEnd || stopped[row.id] === true;
            const showCancel =
              row.canCancel &&
              !ending &&
              (row.phase === "active" || row.phase === "upcoming");
            return (
              <li
                key={row.id}
                className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl bg-muted/60 px-3 py-2 text-sm"
              >
                <span className="font-medium">{place}</span>
                <span className="text-muted-foreground">
                  {t(`phases.${row.phase}`)} · {formatDay(row.startsAt, locale)}{" "}
                  – {formatDay(row.endsAt, locale)}
                </span>
                {ending && (
                  <span className="text-muted-foreground">
                    {t("cancelPending")}
                  </span>
                )}
                {showCancel && (
                  <button
                    type="button"
                    disabled={cancelling}
                    onClick={() => cancel(row.id)}
                    className="font-semibold text-primary hover:underline disabled:opacity-60"
                  >
                    {t("cancel")}
                  </button>
                )}
                {cancelError === row.id && (
                  <span role="alert" className="text-destructive">
                    {t("cancelError")}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="space-y-1.5 text-sm">
            <span className="font-medium">{t("scope")}</span>
            <select
              className={field}
              value={scope}
              onChange={(e) => setScope(e.target.value as SponsorScope)}
            >
              {scopes.map((value) => (
                <option key={value} value={value}>
                  {t(`scopes.${value}`)}
                </option>
              ))}
            </select>
          </label>
          {needsService && (
            <label className="space-y-1.5 text-sm">
              <span className="font-medium">{t("service")}</span>
              <select
                className={field}
                value={serviceId ?? ""}
                onChange={(e) => setServiceId(Number(e.target.value) || null)}
              >
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {needsCity && (
            <label className="space-y-1.5 text-sm">
              <span className="font-medium">{t("city")}</span>
              <select
                className={field}
                value={cityId ?? ""}
                onChange={(e) => setCityId(Number(e.target.value) || null)}
              >
                {cities.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        <fieldset className="grid gap-2 sm:grid-cols-2">
          <legend className="mb-1.5 text-sm font-medium">{t("term")}</legend>
          {(["month", "year"] as const).map((option) => {
            const selected = term === option;
            return (
              <label
                key={option}
                className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm ${selected ? "border-primary bg-primary/5" : "bg-white"}`}
              >
                <span className="flex items-center gap-2">
                  <input
                    type="radio"
                    name={`term-${businessId}`}
                    value={option}
                    checked={selected}
                    onChange={() => setTerm(option)}
                  />
                  <span className="font-medium">{t(option)}</span>
                </span>
                <span className="font-semibold tabular-nums">
                  {formatEur(sponsorChargeCents(scope, option) / 100, locale)}
                </span>
              </label>
            );
          })}
        </fieldset>

        <p className="text-sm text-muted-foreground">
          {t.rich("termsNote", {
            terms: (chunks) => (
              <Link
                href="/uslovi-placanja"
                className="font-semibold text-primary hover:underline"
              >
                {chunks}
              </Link>
            ),
          })}
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={!canBuy || pending}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-60"
          >
            {pending && <Loader2 className="size-4 animate-spin" />}
            {t("pay", {
              price: formatEur(sponsorChargeCents(scope, term) / 100, locale),
            })}
          </button>
          {!paymentsEnabled && (
            <span className="text-sm text-muted-foreground">
              {t("paymentsOff")}
            </span>
          )}
          {paymentsEnabled && businessStatus !== "active" && (
            <span className="text-sm text-muted-foreground">
              {t("notActive")}
            </span>
          )}
          {error && (
            <span role="alert" className="text-sm text-destructive">
              {error === "full"
                ? t("errors.full")
                : error === "held"
                  ? t("errors.held")
                  : error === "placement"
                    ? t("errors.placement")
                    : error === "auth"
                      ? t("errors.auth")
                      : error === "payments_off"
                        ? t("errors.payments_off")
                        : error === "not_active"
                          ? t("errors.not_active")
                          : t("errors.generic")}
            </span>
          )}
        </div>
      </form>
    </section>
  );
}
