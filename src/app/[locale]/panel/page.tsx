import { Eye, MousePointerClick, Plus } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Rating } from "@/components/business/rating";
import { SetAlternates } from "@/components/layout/alternates";
import { EmailPrefToggle } from "@/components/account/email-pref-toggle";
import { ConversationList } from "@/components/messages/conversation-list";
import { RefreshOnFocus } from "@/components/messages/refresh-on-focus";
import {
  SponsorshipPanel,
  type PanelSponsorship,
} from "@/components/panel/sponsorships";
import { getPathname, Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { requireUser } from "@/lib/auth/session";
import { rememberRequestLocale } from "@/lib/email/locale";
import { createClient } from "@/lib/supabase/server";
import { tr } from "@/lib/i18n-fields";
import { listMyConversations } from "@/lib/queries/messages";
import { getMyBusinesses } from "@/lib/queries/panel";
import { getTaxonomy } from "@/lib/queries/taxonomy";
import { localePaths } from "@/lib/seo/metadata";
import { sponsorshipPhase, type SponsorScope } from "@/lib/sponsorship-pricing";
import { paymentsEnabled } from "@/lib/stripe/config";

const COMPLETE_STEPS = [
  ["description", "completeDescription", "profile"],
  ["hours", "completeHours", "hours"],
  ["prices", "completePrices", "prices"],
  ["photos", "completePhotos", "photos"],
] as const;

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/panel">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale: locale as Locale,
    namespace: "Panel",
  });
  return { title: t("title"), robots: { index: false, follow: false } };
}

export default async function PanelPage({
  params,
  searchParams,
}: PageProps<"/[locale]/panel">) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  setRequestLocale(locale);
  const query = await searchParams;
  const sponsorshipFlag = Array.isArray(query.sponsorship)
    ? query.sponsorship[0]
    : query.sponsorship;
  const user = await requireUser(
    locale,
    getPathname({ locale, href: "/panel" }),
  );
  const t = await getTranslations({ locale, namespace: "Panel" });
  const supabase = await createClient();
  const [{ data: prefs }, businesses, { services, cities }, , conversations] =
    await Promise.all([
      supabase
        .from("profiles")
        .select(
          "username, email_new_inquiries, email_messages, push_new_inquiries, push_messages",
        )
        .eq("id", user.id)
        .maybeSingle(),
      getMyBusinesses(user.id),
      getTaxonomy(),
      rememberRequestLocale(),
      listMyConversations(),
    ]);
  const tm = await getTranslations({ locale, namespace: "Messages" });
  const unread = conversations
    .filter((row) => row.role === "business")
    .reduce((sum, row) => sum + row.unread, 0);
  const businessIds = businesses.map((b) => b.id);
  const [{ data: areas }, { data: sponsorshipRows }] = businessIds.length
    ? await Promise.all([
        supabase
          .from("businesses")
          .select("id, business_services(service_id), business_cities(city_id)")
          .in("id", businessIds),
        supabase
          .from("sponsorships")
          .select(
            "id, business_id, scope, service_id, city_id, starts_at, ends_at, status, stripe_subscription_id, cancel_at_period_end",
          )
          .in("business_id", businessIds)
          .order("starts_at", { ascending: false }),
      ])
    : [{ data: [] }, { data: [] }];
  const serviceName = new Map(
    services.map((s) => [s.id, tr(s, "name", locale)]),
  );
  const cityName = new Map(cities.map((c) => [c.id, tr(c, "name", locale)]));
  const cardPayments = paymentsEnabled();
  const statusLabel = {
    active: t("statusActive"),
    pending: t("statusPending"),
    rejected: t("statusRejected"),
    suspended: t("statusSuspended"),
  };

  return (
    <main className="mx-auto max-w-4xl space-y-8 px-4 py-10">
      <RefreshOnFocus />
      <SetAlternates paths={localePaths("/panel")} />
      {sponsorshipFlag === "paid" && (
        <p
          role="status"
          className="rounded-xl border border-primary/30 bg-primary/5 px-4 py-3 text-sm"
        >
          {t("sponsorshipPaid")}
        </p>
      )}
      {sponsorshipFlag === "cancelled" && (
        <p
          role="status"
          className="rounded-xl border bg-muted/60 px-4 py-3 text-sm"
        >
          {t("sponsorshipCancelled")}
        </p>
      )}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-extrabold tracking-tight">
            {t("title")}
          </h1>
          <Link
            href="/panel/lozinka"
            className="text-sm font-semibold text-primary hover:underline"
          >
            {t("changePassword")}
          </Link>
        </div>
        <Link
          href="/panel/novi"
          className="inline-flex h-11 items-center gap-2 rounded-full bg-primary px-5 font-semibold text-primary-foreground"
        >
          <Plus className="size-4" aria-hidden />
          {t("new")}
        </Link>
      </header>

      <section className="space-y-4 rounded-2xl border bg-white p-5">
        {!prefs?.username && (
          <>
            <h2 className="text-xl font-bold">{t("emailTitle")}</h2>
            <EmailPrefToggle
              field="email_new_inquiries"
              initial={prefs?.email_new_inquiries ?? true}
              label={t("emailInquiries")}
              hint={t("emailInquiriesHint")}
            />
            <EmailPrefToggle
              field="email_messages"
              initial={prefs?.email_messages ?? true}
              label={tm("emailMessages")}
              hint={tm("emailMessagesHint")}
            />
          </>
        )}
        <h2
          className={
            prefs?.username ? "text-xl font-bold" : "pt-2 text-xl font-bold"
          }
        >
          {t("pushTitle")}
        </h2>
        <EmailPrefToggle
          field="push_new_inquiries"
          initial={prefs?.push_new_inquiries ?? true}
          label={t("pushInquiries")}
          hint={t("pushInquiriesHint")}
        />
        <EmailPrefToggle
          field="push_messages"
          initial={prefs?.push_messages ?? true}
          label={t("pushMessages")}
          hint={t("pushMessagesHint")}
        />
      </section>

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-xl font-bold">
          {t("inbox")}
          {unread > 0 && (
            <span className="inline-flex min-w-6 items-center justify-center rounded-full bg-primary px-2 text-sm font-bold text-primary-foreground tabular-nums">
              {unread}
            </span>
          )}
        </h2>
        <ConversationList
          locale={locale}
          rows={conversations}
          role="business"
          empty={tm("inboxEmpty")}
        />
      </section>

      {businesses.length === 0 ? (
        <div className="space-y-4 rounded-2xl border border-dashed p-10 text-center">
          <p className="text-muted-foreground">{t("empty")}</p>
          <Link
            href="/panel/novi"
            className="inline-flex h-11 items-center gap-2 rounded-full bg-primary px-5 font-semibold text-primary-foreground"
          >
            <Plus className="size-4" aria-hidden />
            {t("new")}
          </Link>
        </div>
      ) : (
        <ul className="space-y-4">
          {businesses.map((b) => (
            <li
              key={b.id}
              className="space-y-4 rounded-2xl border bg-white p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <h2 className="text-lg font-bold">{b.name}</h2>
                  <p className="text-sm text-muted-foreground">
                    {tr(
                      cities.find((c) => c.id === b.city_id)!,
                      "name",
                      locale,
                    )}{" "}
                    · {statusLabel[b.status]}
                    {b.status === "active" &&
                      !b.moderated_at &&
                      ` · ${t("underReview")}`}
                  </p>
                  <Rating value={Number(b.rating_avg)} count={b.rating_count} />
                </div>
                <div className="flex gap-2">
                  <Link
                    href={{ pathname: "/b/[slug]", params: { slug: b.slug } }}
                    className="inline-flex h-10 items-center rounded-full border px-4 text-sm font-semibold hover:bg-muted"
                  >
                    {t("view")}
                  </Link>
                  <Link
                    href={{ pathname: "/panel/[id]", params: { id: b.id } }}
                    className="inline-flex h-10 items-center rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground"
                  >
                    {t("edit")}
                  </Link>
                </div>
              </div>
              <dl className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-muted/60 p-3">
                  <dt className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    <Eye className="size-4" aria-hidden />
                    {t("statsViews")}
                  </dt>
                  <dd className="text-2xl font-bold tabular-nums">
                    {b.views30}
                  </dd>
                </div>
                <div className="rounded-xl bg-muted/60 p-3">
                  <dt className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    <MousePointerClick className="size-4" aria-hidden />
                    {t("statsContacts")}
                  </dt>
                  <dd className="text-2xl font-bold tabular-nums">
                    {b.contacts30}
                  </dd>
                </div>
              </dl>
              <ProfileCompleteness
                businessId={b.id}
                completeness={b.completeness}
                label={(key) => t(key)}
                title={t("completeTitle", {
                  done: Object.values(b.completeness).filter(Boolean).length,
                  total: 4,
                })}
                hint={t("completeHint")}
              />
              <SponsorshipPanel
                businessId={b.id}
                businessStatus={b.status}
                paymentsEnabled={cardPayments}
                locale={locale}
                services={(
                  areas?.find((a) => a.id === b.id)?.business_services ?? []
                )
                  .map((s) => ({
                    id: s.service_id,
                    name: serviceName.get(s.service_id) ?? "",
                  }))
                  .sort((a, c) => a.name.localeCompare(c.name, locale))}
                cities={(
                  areas?.find((a) => a.id === b.id)?.business_cities ?? []
                )
                  .map((c) => ({
                    id: c.city_id,
                    name: cityName.get(c.city_id) ?? "",
                  }))
                  .sort((a, c) => a.name.localeCompare(c.name, locale))}
                sponsorships={(sponsorshipRows ?? [])
                  .filter((s) => s.business_id === b.id)
                  .map((s): PanelSponsorship => ({
                    id: s.id,
                    scope: s.scope as SponsorScope,
                    serviceName: s.service_id
                      ? (serviceName.get(s.service_id) ?? null)
                      : null,
                    cityName: s.city_id
                      ? (cityName.get(s.city_id) ?? null)
                      : null,
                    startsAt: s.starts_at,
                    endsAt: s.ends_at,
                    phase: sponsorshipPhase({
                      status: s.status,
                      startsAt: s.starts_at,
                      endsAt: s.ends_at,
                    }),
                    canCancel: s.stripe_subscription_id != null,
                    cancelAtPeriodEnd: s.cancel_at_period_end,
                  }))}
              />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

function ProfileCompleteness({
  businessId,
  completeness,
  title,
  hint,
  label,
}: {
  businessId: string;
  completeness: {
    description: boolean;
    hours: boolean;
    prices: boolean;
    photos: boolean;
  };
  title: string;
  hint: string;
  label: (key: (typeof COMPLETE_STEPS)[number][1]) => string;
}) {
  const missing = COMPLETE_STEPS.filter(([key]) => !completeness[key]);
  if (missing.length === 0) return null;
  const done = COMPLETE_STEPS.length - missing.length;
  return (
    <div className="space-y-2 rounded-xl bg-muted/60 p-3">
      <p className="text-sm font-semibold">{title}</p>
      <div
        className="h-1.5 overflow-hidden rounded-full bg-border"
        role="progressbar"
        aria-valuenow={done}
        aria-valuemin={0}
        aria-valuemax={COMPLETE_STEPS.length}
        aria-label={title}
      >
        <div
          className="h-full rounded-full bg-primary"
          style={{ width: `${(done / COMPLETE_STEPS.length) * 100}%` }}
        />
      </div>
      <p className="text-sm text-muted-foreground">{hint}</p>
      <ul className="flex flex-wrap gap-2">
        {missing.map(([, key, tab]) => (
          <li key={key}>
            <Link
              href={{
                pathname: "/panel/[id]",
                params: { id: businessId },
                query: { tab },
              }}
              className="inline-flex h-8 items-center rounded-full bg-background px-3 text-sm font-semibold text-primary ring-1 ring-border hover:bg-accent"
            >
              {label(key)}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
