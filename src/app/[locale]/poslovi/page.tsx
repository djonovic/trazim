import { getTranslations, setRequestLocale } from "next-intl/server";
import { JobsBoard, jobsCrumb } from "@/components/inquiries/jobs-board";
import { getPathname } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { tr } from "@/lib/i18n-fields";
import {
  listPublicInquiries,
  listPublicInquiryKeys,
} from "@/lib/queries/inquiries";
import { getTaxonomy, serviceSlug } from "@/lib/queries/taxonomy";
import { localePaths, pageMetadata } from "@/lib/seo/metadata";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/poslovi">) {
  const { locale } = await params;
  const t = await getTranslations({
    locale: locale as Locale,
    namespace: "Metadata",
  });
  return pageMetadata({
    locale: locale as Locale,
    paths: localePaths("/poslovi"),
    title: t("jobsTitle"),
    description: t("jobsDescription"),
  });
}

export default async function JobsPage({
  params,
}: PageProps<"/[locale]/poslovi">) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "Jobs" });
  const tc = await getTranslations({ locale, namespace: "Common" });
  const [{ services, cities }, rows, keys] = await Promise.all([
    getTaxonomy(),
    listPublicInquiries(),
    listPublicInquiryKeys(),
  ]);
  const counts = new Map<number, number>();
  for (const key of keys) {
    counts.set(key.service_id, (counts.get(key.service_id) ?? 0) + 1);
  }
  const serviceLinks = services
    .flatMap((service) => {
      const count = counts.get(service.id);
      if (!count) return [];
      const slug = serviceSlug(service, locale);
      return [
        {
          href: getPathname({
            locale,
            href: { pathname: "/poslovi/[service]", params: { service: slug } },
          }),
          label: `${tr(service, "name", locale)} (${count})`,
          count,
        },
      ];
    })
    .sort(
      (a, b) => b.count - a.count || a.label.localeCompare(b.label, locale),
    );

  const options = {
    services: services
      .map((s) => ({ id: s.id, name: tr(s, "name", locale) }))
      .sort((a, b) => a.name.localeCompare(b.name, locale)),
    cities: cities
      .filter((c) => !c.parent_city_id)
      .map((c) => ({ id: c.id, name: tr(c, "name", locale) }))
      .sort((a, b) => a.name.localeCompare(b.name, locale)),
  };

  return (
    <JobsBoard
      locale={locale}
      paths={localePaths("/poslovi")}
      crumbs={[
        jobsCrumb(locale, tc("home"), "/"),
        jobsCrumb(locale, t("heading"), "/poslovi"),
      ]}
      title={t("heading")}
      intro={t("intro")}
      rows={rows}
      count={keys.length}
      serviceLinks={serviceLinks}
      cityLinks={[]}
      inquiry={options}
    />
  );
}
