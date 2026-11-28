import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { JobsBoard, jobsCrumb } from "@/components/inquiries/jobs-board";
import { getPathname } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { tr } from "@/lib/i18n-fields";
import {
  listPublicInquiries,
  listPublicInquiryKeys,
} from "@/lib/queries/inquiries";
import {
  getServiceBySlug,
  getTaxonomy,
  serviceSlug,
} from "@/lib/queries/taxonomy";
import { localePaths, pageMetadata } from "@/lib/seo/metadata";

export const revalidate = 60;

const hrefFor =
  (service: NonNullable<Awaited<ReturnType<typeof getServiceBySlug>>>) =>
  (locale: Locale) => ({
    pathname: "/poslovi/[service]" as const,
    params: { service: serviceSlug(service, locale) },
  });

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/poslovi/[service]">) {
  const { locale: raw, service: slug } = await params;
  const locale = raw as Locale;
  const service = await getServiceBySlug(locale, slug);
  if (!service) notFound();
  const rows = await listPublicInquiries({ serviceId: service.id });
  const t = await getTranslations({ locale, namespace: "Metadata" });
  const name = tr(service, "name", locale);
  return pageMetadata({
    locale,
    paths: localePaths(hrefFor(service)),
    title: t("jobsServiceTitle", { service: name }),
    description: t("jobsServiceDescription", { service: name }),
    noindex: rows.length === 0,
  });
}

export default async function JobsServicePage({
  params,
}: PageProps<"/[locale]/poslovi/[service]">) {
  const { locale: raw, service: slug } = await params;
  const locale = raw as Locale;
  setRequestLocale(locale);
  const service = await getServiceBySlug(locale, slug);
  if (!service) notFound();
  const t = await getTranslations({ locale, namespace: "Jobs" });
  const tc = await getTranslations({ locale, namespace: "Common" });
  const [{ cities }, rows, keys] = await Promise.all([
    getTaxonomy(),
    listPublicInquiries({ serviceId: service.id }),
    listPublicInquiryKeys(),
  ]);
  const name = tr(service, "name", locale);
  const serviceSlugHere = serviceSlug(service, locale);
  const counts = new Map<number, number>();
  for (const key of keys) {
    if (key.service_id !== service.id) continue;
    counts.set(key.city_id, (counts.get(key.city_id) ?? 0) + 1);
  }
  const cityLinks = cities
    .flatMap((city) => {
      const count = counts.get(city.id);
      if (!count) return [];
      return [
        {
          href: getPathname({
            locale,
            href: {
              pathname: "/poslovi/[service]/[city]",
              params: { service: serviceSlugHere, city: city.slug },
            },
          }),
          label: `${tr(city, "name", locale)} (${count})`,
          count,
        },
      ];
    })
    .sort(
      (a, b) => b.count - a.count || a.label.localeCompare(b.label, locale),
    );

  return (
    <JobsBoard
      locale={locale}
      paths={localePaths(hrefFor(service))}
      crumbs={[
        jobsCrumb(locale, tc("home"), "/"),
        jobsCrumb(locale, t("heading"), "/poslovi"),
        jobsCrumb(locale, name, {
          pathname: "/poslovi/[service]",
          params: { service: serviceSlugHere },
        }),
      ]}
      title={t("serviceHeading", { service: name })}
      intro={t("serviceIntro", { service: name })}
      rows={rows}
      count={[...counts.values()].reduce((n, c) => n + c, 0)}
      serviceLinks={[]}
      cityLinks={cityLinks}
      inquiry={{
        serviceId: service.id,
        cities: cities
          .filter((c) => !c.parent_city_id)
          .map((c) => ({ id: c.id, name: tr(c, "name", locale) }))
          .sort((a, b) => a.name.localeCompare(b.name, locale)),
      }}
    />
  );
}
