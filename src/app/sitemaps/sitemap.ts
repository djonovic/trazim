import type { MetadataRoute } from "next";
import { getPathname } from "@/i18n/navigation";
import { hreflang, routing, type Locale } from "@/i18n/routing";
import { siteUrl } from "@/lib/env";
import { listPublicInquiryKeys } from "@/lib/queries/inquiries";
import { getAllPriceStats } from "@/lib/queries/prices";
import { getTaxonomy, serviceSlug, type City } from "@/lib/queries/taxonomy";
import { getIndexability } from "@/lib/seo/indexable";
import { SITE } from "@/lib/site";
import { publicDb, photoUrl } from "@/lib/supabase/public";
import { fetchAll } from "@/lib/supabase/errors";

/** Bump when indexability rules change so listing lastmod moves forward. */
export const SITEMAP_REVISION = "2026-12-15T00:00:00.000Z";

/** Google allows 50,000 URLs per sitemap file. */
export const SITEMAP_URL_LIMIT = 50_000;

// Sitemaps by page type (/sitemaps/sitemap/{id}.xml), listed in /sitemap.xml
// and robots.txt. Only indexable URLs: the same rules as the pages' noindex
// (combinations/services/cities with businesses, moderated profiles, prices
// with data). Every URL lists its other-language versions (hreflang).
export const SITEMAP_IDS = [
  "static",
  "services",
  "cities",
  "listings",
  "profiles",
  "prices",
  "jobs",
] as const;
type SitemapId = (typeof SITEMAP_IDS)[number];

export const revalidate = 3600;

export function sitemapIdsFor(base: string, urlCount: number) {
  const parts = Math.max(1, Math.ceil(urlCount / SITEMAP_URL_LIMIT));
  if (parts === 1) return [base];
  return Array.from({ length: parts }, (_, i) => `${base}-${i + 1}`);
}

export function sliceSitemap<T>(id: string, base: string, entries: T[]) {
  if (id === base) return entries.slice(0, SITEMAP_URL_LIMIT);
  const part = Number(id.slice(base.length + 1));
  if (!Number.isInteger(part) || part < 1) return [];
  const start = (part - 1) * SITEMAP_URL_LIMIT;
  return entries.slice(start, start + SITEMAP_URL_LIMIT);
}

function sectionBase(id: string): SitemapId | null {
  if ((SITEMAP_IDS as readonly string[]).includes(id)) return id as SitemapId;
  return (
    SITEMAP_IDS.find((candidate) => id.startsWith(`${candidate}-`)) ?? null
  );
}

const revisionDate = () => new Date(SITEMAP_REVISION);

function lastmodOf(entries: MetadataRoute.Sitemap) {
  let max = 0;
  for (const entry of entries) {
    const value = entry.lastModified;
    const time =
      value instanceof Date
        ? value.getTime()
        : value
          ? Date.parse(String(value))
          : 0;
    if (time > max) max = time;
  }
  return new Date(max || Date.parse(SITEMAP_REVISION)).toISOString();
}

type Href = Parameters<typeof getPathname>[0]["href"];

const abs = (path: string) => new URL(path, siteUrl).toString();

/** One entry per locale, each listing all locales as alternates. */
function localized(
  href: Href | ((locale: Locale) => Href),
  extra: Omit<MetadataRoute.Sitemap[number], "url" | "alternates"> = {},
): MetadataRoute.Sitemap {
  const urls = Object.fromEntries(
    routing.locales.map((locale) => [
      locale,
      abs(
        getPathname({
          locale,
          href: typeof href === "function" ? href(locale) : href,
        }),
      ),
    ]),
  ) as Record<Locale, string>;
  const languages: Record<string, string> = Object.fromEntries(
    routing.locales.map((l) => [hreflang[l], urls[l]]),
  );
  languages["x-default"] = urls[routing.defaultLocale];
  return routing.locales.map((locale) => ({
    ...extra,
    url: urls[locale],
    alternates: { languages },
  }));
}

/** Active businesses with what the sitemap needs, newest change first. */
async function activeBusinesses() {
  return fetchAll(
    (from, to) =>
      publicDb
        .from("businesses")
        .select(
          "id, slug, city_id, moderated_at, updated_at, business_services(service_id), business_cities(city_id), business_photos(storage_path, is_cover, sort_order)",
        )
        .eq("status", "active")
        .order("id")
        .range(from, to),
    "sitemap businesses",
  );
}

/** Same rule as getIndexability(): a settlement counts only its own businesses. */
function relatedIds(city: City, cities: City[]) {
  return city.parent_city_id
    ? [city.id]
    : [
        city.id,
        ...cities.filter((c) => c.parent_city_id === city.id).map((c) => c.id),
      ];
}

const latest = (dates: string[]) =>
  dates.length ? new Date(dates.reduce((a, b) => (a > b ? a : b))) : undefined;

async function buildEntries(id: SitemapId): Promise<MetadataRoute.Sitemap> {
  const { services, cities } = await getTaxonomy();

  switch (id) {
    case "static": {
      const pages: Href[] = [
        "/",
        "/usluge",
        "/poslovi",
        "/gradovi",
        "/cijene",
        "/statistika",
        "/za-biznise",
        "/kako-funkcionise",
        "/kako-rangiramo",
        "/pomoc",
        "/bezbjednost",
        "/o-nama",
        "/kontakt",
        // Legal drafts stay noindex until a lawyer has reviewed them.
        ...(SITE.legalReviewed
          ? ([
              "/uslovi",
              "/privatnost",
              "/kolacici",
              "/uslovi-placanja",
            ] as const)
          : []),
      ];
      return pages.flatMap((href) =>
        localized(href, { lastModified: revisionDate() }),
      );
    }

    case "services":
    case "cities":
    case "listings": {
      const businesses = await activeBusinesses();
      const indexable = id === "listings" ? await getIndexability() : null;
      if (id === "services")
        return services.flatMap((service) => {
          const dates = businesses
            .filter((b) =>
              b.business_services.some((s) => s.service_id === service.id),
            )
            .map((b) => b.updated_at);
          return dates.length
            ? localized(
                (locale) => ({
                  pathname: "/usluge/[service]",
                  params: { service: serviceSlug(service, locale) },
                }),
                { lastModified: latest(dates) },
              )
            : [];
        });

      if (id === "cities")
        return cities.flatMap((city) => {
          const ids = relatedIds(city, cities);
          const dates = businesses
            .filter((b) =>
              b.business_cities.some((c) => ids.includes(c.city_id)),
            )
            .map((b) => b.updated_at);
          return dates.length
            ? localized(
                { pathname: "/gradovi/[city]", params: { city: city.slug } },
                { lastModified: latest(dates) },
              )
            : [];
        });

      // /{service}-{city}: same rule as getIndexability().combo — at least
      // MIN_LOCAL_BUSINESSES businesses based in the city, not merely covering it.
      return services.flatMap((service) =>
        cities.flatMap((city) => {
          if (!indexable!.combo(service.id, city)) return [];
          const ids = relatedIds(city, cities);
          const dates = businesses
            .filter(
              (b) =>
                ids.includes(b.city_id) &&
                b.business_services.some((s) => s.service_id === service.id),
            )
            .map((b) => b.updated_at);
          return localized(
            (locale) => ({
              pathname: "/[slug]",
              params: {
                slug: `${serviceSlug(service, locale)}-${city.slug}`,
              },
            }),
            { lastModified: latest([...dates, SITEMAP_REVISION]) },
          );
        }),
      );
    }

    case "profiles": {
      // Unmoderated profiles are noindex ("Na provjeri").
      const businesses = (await activeBusinesses()).filter(
        (b) => b.moderated_at,
      );
      return businesses.flatMap((b) =>
        localized(
          { pathname: "/b/[slug]", params: { slug: b.slug } },
          {
            lastModified: new Date(b.updated_at),
            images: [...b.business_photos]
              .sort(
                (x, y) =>
                  Number(y.is_cover) - Number(x.is_cover) ||
                  x.sort_order - y.sort_order,
              )
              .slice(0, 5)
              .map((p) => photoUrl(p.storage_path)),
          },
        ),
      );
    }

    case "prices": {
      const stats = await getAllPriceStats();
      const seen = new Set<string>();
      return stats.flatMap((stat) => {
        const service = services.find((s) => s.id === stat.service_id);
        const city = stat.city_key
          ? cities.find((c) => c.id === stat.city_key)
          : null;
        const key = `${stat.service_id}:${stat.city_key}`;
        if (!service || city === undefined || seen.has(key)) return [];
        seen.add(key);
        return localized(
          (locale) => ({
            pathname: "/cijene/[slug]",
            params: {
              slug: city
                ? `${serviceSlug(service, locale)}-${city.slug}`
                : serviceSlug(service, locale),
            },
          }),
          {
            lastModified: stat.computed_at
              ? new Date(stat.computed_at)
              : revisionDate(),
          },
        );
      });
    }

    case "jobs": {
      const keys = await listPublicInquiryKeys();
      const serviceIds = new Set(keys.map((k) => k.service_id));
      const pairs = new Map<string, string | null>();
      for (const key of keys) {
        const pair = `${key.service_id}:${key.city_id}`;
        const prev = pairs.get(pair);
        if (!prev || (key.created_at && key.created_at > prev))
          pairs.set(pair, key.created_at);
        const city = cities.find((c) => c.id === key.city_id);
        if (city?.parent_city_id) {
          const parent = `${key.service_id}:${city.parent_city_id}`;
          const parentPrev = pairs.get(parent);
          if (!parentPrev || (key.created_at && key.created_at > parentPrev))
            pairs.set(parent, key.created_at);
        }
      }
      const servicePages = services.flatMap((service) => {
        if (!serviceIds.has(service.id)) return [];
        const dates = keys
          .filter((k) => k.service_id === service.id && k.created_at)
          .map((k) => k.created_at!);
        return localized(
          (locale) => ({
            pathname: "/poslovi/[service]",
            params: { service: serviceSlug(service, locale) },
          }),
          { lastModified: latest(dates) ?? revisionDate() },
        );
      });
      const cityPages = [...pairs].flatMap(([pair, created]) => {
        const [serviceId, cityId] = pair.split(":").map(Number);
        const service = services.find((s) => s.id === serviceId);
        const city = cities.find((c) => c.id === cityId);
        if (!service || !city) return [];
        return localized(
          (locale) => ({
            pathname: "/poslovi/[service]/[city]",
            params: {
              service: serviceSlug(service, locale),
              city: city.slug,
            },
          }),
          {
            lastModified: created ? new Date(created) : revisionDate(),
          },
        );
      });
      return [...servicePages, ...cityPages];
    }
  }
  return [];
}

/** Ids and real lastmod values for /sitemap.xml. One file stays ≤ 50,000 URLs. */
export async function sitemapIndex() {
  const sections: { id: string; lastmod: string }[] = [];
  for (const base of SITEMAP_IDS) {
    const entries = await buildEntries(base);
    for (const id of sitemapIdsFor(base, entries.length)) {
      sections.push({
        id,
        lastmod: lastmodOf(sliceSitemap(id, base, entries)),
      });
    }
  }
  return sections;
}

export async function generateSitemaps() {
  return (await sitemapIndex()).map((section) => ({ id: section.id }));
}

export default async function sitemap(props: {
  id: Promise<string>;
}): Promise<MetadataRoute.Sitemap> {
  const id = await props.id;
  const base = sectionBase(id);
  if (!base) return [];
  return sliceSitemap(id, base, await buildEntries(base));
}
