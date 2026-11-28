import { getFormatter, getTranslations } from "next-intl/server";
import { Breadcrumbs, type Crumb } from "@/components/common/breadcrumbs";
import { LinkGrid, Section } from "@/components/common/section";
import { InquiryButton } from "@/components/inquiries/inquiry-button";
import { SetAlternates } from "@/components/layout/alternates";
import { JsonLd } from "@/components/seo/json-ld";
import { Link, getPathname } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { formatEur } from "@/lib/format";
import { tr } from "@/lib/i18n-fields";
import type { PublicInquiry } from "@/lib/queries/inquiries";
import { getTaxonomy, serviceSlug } from "@/lib/queries/taxonomy";
import { breadcrumbList } from "@/lib/seo/jsonld";
import type { LocalePaths } from "@/lib/seo/metadata";

type Option = { id: number; name: string };

export async function JobsBoard({
  locale,
  paths,
  crumbs,
  title,
  intro,
  rows,
  count,
  serviceLinks,
  cityLinks,
  inquiry,
}: {
  locale: Locale;
  paths: LocalePaths;
  crumbs: Crumb[];
  title: string;
  intro: string;
  rows: PublicInquiry[];
  /** Total on this board when the list itself is capped. */
  count?: number;
  serviceLinks: { href: string; label: string }[];
  cityLinks: { href: string; label: string }[];
  inquiry: {
    serviceId?: number;
    cityId?: number;
    services?: Option[];
    cities?: Option[];
  };
}) {
  const t = await getTranslations({ locale, namespace: "Jobs" });
  const ti = await getTranslations({ locale, namespace: "Inquiry" });
  const format = await getFormatter({ locale });
  const { services, cities } = await getTaxonomy();
  const whenLabel = (value: string | null) =>
    value === "asap" ||
    value === "this_week" ||
    value === "this_month" ||
    value === "flexible"
      ? ti(`whenOptions.${value}`)
      : null;

  return (
    <main className="mx-auto max-w-6xl space-y-10 px-4 py-8">
      <SetAlternates paths={paths} />
      <JsonLd graph={[breadcrumbList(crumbs)]} />
      <header className="space-y-3">
        <Breadcrumbs items={crumbs} />
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
          {title}
        </h1>
        <p className="text-muted-foreground">
          {t("count", { count: count ?? rows.length })}
        </p>
        <p className="max-w-2xl text-muted-foreground">{intro}</p>
        <InquiryButton
          serviceId={inquiry.serviceId}
          cityId={inquiry.cityId}
          services={inquiry.services}
          cities={inquiry.cities}
        />
      </header>

      {serviceLinks.length > 0 && (
        <Section title={t("byService")}>
          <LinkGrid links={serviceLinks} />
        </Section>
      )}
      {cityLinks.length > 0 && (
        <Section title={t("byCity")}>
          <LinkGrid links={cityLinks} />
        </Section>
      )}

      {rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed p-8 text-center text-muted-foreground">
          {t("empty")}
        </p>
      ) : (
        <ul className="space-y-3">
          {rows.map((row) => {
            const service = services.find((s) => s.id === row.service_id);
            const city = cities.find((c) => c.id === row.city_id);
            if (!service || !city) return null;
            const slug = serviceSlug(service, locale);
            const when = whenLabel(row.preferred_time);
            return (
              <li
                key={row.id}
                className="space-y-2 rounded-2xl border bg-white p-4"
              >
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                  <Link
                    href={{
                      pathname: "/poslovi/[service]",
                      params: { service: slug },
                    }}
                    className="font-semibold text-primary hover:underline"
                  >
                    {tr(service, "name", locale)}
                  </Link>
                  <span aria-hidden>·</span>
                  <Link
                    href={{
                      pathname: "/poslovi/[service]/[city]",
                      params: { service: slug, city: city.slug },
                    }}
                    className="font-semibold hover:underline"
                  >
                    {tr(city, "name", locale)}
                  </Link>
                  {row.urgent && (
                    <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-semibold text-destructive">
                      {t("urgent")}
                    </span>
                  )}
                  <span className="text-muted-foreground">
                    {format.dateTime(new Date(row.created_at), {
                      day: "numeric",
                      month: "numeric",
                      year: "numeric",
                    })}
                    {when && ` · ${when}`}
                    {row.budget_eur != null &&
                      ` · ${t("budget", { amount: formatEur(row.budget_eur, locale) })}`}
                  </span>
                </div>
                <p className="line-clamp-6 text-[15px] leading-relaxed whitespace-pre-line">
                  {row.body}
                </p>
                <p className="text-sm text-muted-foreground">
                  {t("responses", { count: row.response_count })}
                  {" · "}
                  {t("private")}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}

export function jobsCrumb(
  locale: Locale,
  name: string,
  href: Parameters<typeof getPathname>[0]["href"],
): Crumb {
  return { name, href: getPathname({ locale, href }) };
}
