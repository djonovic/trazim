import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { JobsBoard, jobsCrumb } from "@/components/inquiries/jobs-board";
import type { Locale } from "@/i18n/routing";
import { tr } from "@/lib/i18n-fields";
import { boardCityIds, listPublicInquiries } from "@/lib/queries/inquiries";
import {
  getCityBySlug,
  getServiceBySlug,
  serviceSlug,
} from "@/lib/queries/taxonomy";
import { localePaths, pageMetadata } from "@/lib/seo/metadata";

export const revalidate = 60;

async function load(
  locale: Locale,
  serviceSlugValue: string,
  citySlug: string,
) {
  const service = await getServiceBySlug(locale, serviceSlugValue);
  const city = await getCityBySlug(citySlug);
  if (!service || !city) notFound();
  const cityIds = await boardCityIds(city.id);
  const rows = await listPublicInquiries({ serviceId: service.id, cityIds });
  return { service, city, rows };
}

const hrefFor =
  (
    service: Awaited<ReturnType<typeof load>>["service"],
    city: Awaited<ReturnType<typeof load>>["city"],
  ) =>
  (locale: Locale) => ({
    pathname: "/poslovi/[service]/[city]" as const,
    params: { service: serviceSlug(service, locale), city: city.slug },
  });

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/poslovi/[service]/[city]">) {
  const {
    locale: raw,
    service: serviceSlugValue,
    city: citySlug,
  } = await params;
  const locale = raw as Locale;
  const { service, city, rows } = await load(
    locale,
    serviceSlugValue,
    citySlug,
  );
  const t = await getTranslations({ locale, namespace: "Metadata" });
  const name = tr(service, "name", locale);
  const cityName = tr(city, "name", locale);
  return pageMetadata({
    locale,
    paths: localePaths(hrefFor(service, city)),
    title: t("jobsCityTitle", { service: name, city: cityName }),
    description: t("jobsCityDescription", { service: name, city: cityName }),
    noindex: rows.length === 0,
  });
}

export default async function JobsCityPage({
  params,
}: PageProps<"/[locale]/poslovi/[service]/[city]">) {
  const {
    locale: raw,
    service: serviceSlugValue,
    city: citySlug,
  } = await params;
  const locale = raw as Locale;
  setRequestLocale(locale);
  const { service, city, rows } = await load(
    locale,
    serviceSlugValue,
    citySlug,
  );
  const t = await getTranslations({ locale, namespace: "Jobs" });
  const tc = await getTranslations({ locale, namespace: "Common" });
  const name = tr(service, "name", locale);
  const cityName = tr(city, "name", locale);
  const slug = serviceSlug(service, locale);

  return (
    <JobsBoard
      locale={locale}
      paths={localePaths(hrefFor(service, city))}
      crumbs={[
        jobsCrumb(locale, tc("home"), "/"),
        jobsCrumb(locale, t("heading"), "/poslovi"),
        jobsCrumb(locale, name, {
          pathname: "/poslovi/[service]",
          params: { service: slug },
        }),
        jobsCrumb(locale, cityName, {
          pathname: "/poslovi/[service]/[city]",
          params: { service: slug, city: city.slug },
        }),
      ]}
      title={t("cityHeading", { service: name, city: cityName })}
      intro={t("cityIntro", { service: name, city: cityName })}
      rows={rows}
      serviceLinks={[]}
      cityLinks={[]}
      inquiry={{ serviceId: service.id, cityId: city.id }}
    />
  );
}
