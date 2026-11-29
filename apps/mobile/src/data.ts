import {
  REVIEW_PHOTO_BUCKET,
  REVIEW_PHOTO_LIMIT,
  cachedQuery,
  dropQuery,
  isOpenNow,
  photoUrl,
  signedReviewPhotoUrls,
  tr,
  viewsBucket,
  type Hours,
  type Locale,
} from "@trazim/shared";
import { appConfig } from "@/config";
import { db, photoBase } from "@/supabase";

const POPULAR_SERVICES = [
  "vodoinstalater",
  "elektricar",
  "kucni-majstor",
  "servis-klima",
  "ciscenje",
  "moler",
  "selidbe",
  "frizer",
];

const POPULAR_CITIES = [
  "podgorica",
  "niksic",
  "budva",
  "bar",
  "herceg-novi",
  "kotor",
  "tivat",
  "ulcinj",
];

const NEW_DAYS = 30;

export type PickItem = { id: number; label: string };

type ServiceRow = {
  id: number;
  slug_me: string;
  name_me: string;
  name_en: string;
  name_ru: string;
  sort_order: number;
};

type CityRow = {
  id: number;
  slug: string;
  name_me: string;
  name_en: string;
  name_ru: string;
  name_locative_me: string;
  parent_city_id: number | null;
  population: number | null;
};

type Taxonomy = { services: ServiceRow[]; cities: CityRow[] };

let taxonomyPromise: Promise<Taxonomy> | null = null;

export function refreshTaxonomy() {
  taxonomyPromise = null;
  dropQuery("svc:");
  dropQuery("cityq:");
  dropQuery("results:");
  return loadTaxonomy();
}

export function loadTaxonomy() {
  taxonomyPromise ??= (async () => {
    const [services, cities] = await Promise.all([
      db()
        .from("services")
        .select("id, slug_me, name_me, name_en, name_ru, sort_order")
        .order("sort_order"),
      db()
        .from("cities")
        .select(
          "id, slug, name_me, name_en, name_ru, name_locative_me, parent_city_id, population",
        )
        .order("population", { ascending: false, nullsFirst: false }),
    ]);
    if (services.error) throw new Error(services.error.message);
    if (cities.error) throw new Error(cities.error.message);
    return {
      services: services.data as ServiceRow[],
      cities: cities.data as CityRow[],
    };
  })();
  return taxonomyPromise;
}

export async function popularPicks(locale: Locale) {
  const { services, cities } = await loadTaxonomy();
  const byService = new Map(services.map((s) => [s.slug_me, s]));
  const byCity = new Map(cities.map((c) => [c.slug, c]));
  return {
    services: POPULAR_SERVICES.flatMap((slug) => {
      const row = byService.get(slug);
      return row ? [{ id: row.id, label: tr(row, "name", locale) }] : [];
    }),
    cities: POPULAR_CITIES.flatMap((slug) => {
      const row = byCity.get(slug);
      return row ? [{ id: row.id, label: tr(row, "name", locale) }] : [];
    }),
  };
}

export function searchServices(query: string, locale: Locale) {
  const q = query.trim();
  return cachedQuery(`svc:${locale}:${q}`, 20_000, () =>
    readServices(q, locale),
  );
}

async function readServices(q: string, locale: Locale) {
  if (!q) return popularPicks(locale).then((p) => p.services);
  const { data, error } = await db().rpc("search_services", {
    q,
    max_results: 8,
  });
  if (error) throw new Error(error.message);
  return data.map((row) => ({ id: row.id, label: tr(row, "name", locale) }));
}

export function searchCities(query: string, locale: Locale) {
  const q = query.trim();
  return cachedQuery(`cityq:${locale}:${q}`, 20_000, () =>
    readCities(q, locale),
  );
}

async function readCities(q: string, locale: Locale) {
  if (!q) return popularPicks(locale).then((p) => p.cities);
  const { data, error } = await db().rpc("search_cities", {
    q,
    max_results: 8,
  });
  if (error) throw new Error(error.message);
  return data.map((row) => ({ id: row.id, label: tr(row, "name", locale) }));
}

export async function namesFor(
  serviceId: number,
  cityId: number,
  locale: Locale,
) {
  const { services, cities } = await loadTaxonomy();
  const service = services.find((s) => s.id === serviceId) ?? null;
  const city = cities.find((c) => c.id === cityId) ?? null;
  return {
    service: service ? tr(service, "name", locale) : null,
    city: city ? tr(city, "name", locale) : null,
  };
}

function relatedCityIds(city: CityRow, cities: CityRow[]) {
  if (city.parent_city_id) return [city.id, city.parent_city_id];
  return [
    city.id,
    ...cities.filter((c) => c.parent_city_id === city.id).map((c) => c.id),
  ];
}

type CardRow = {
  id: string;
  slug: string;
  name: string;
  city_id: number;
  verified_at: string | null;
  created_at: string;
  offers_online: boolean;
  emergency_24h: boolean;
  response_time_bucket: "minutes" | "hour" | "hours" | "day" | null;
  views_count: number;
  rating_avg: number;
  rating_count: number;
  business_services: { service_id: number; is_primary: boolean }[];
  business_photos: {
    storage_path: string;
    is_cover: boolean;
    sort_order: number;
  }[];
  business_hours: { weekday: number; opens_at: string; closes_at: string }[];
  price_list_items: { service_id: number | null; price_from: number | null }[];
};

export type BusinessCard = {
  id: string;
  slug: string;
  name: string;
  cityName: string;
  serviceNames: string[];
  coverUrl: string | null;
  verified: boolean;
  isNew: boolean;
  online: boolean;
  emergency: boolean;
  open: boolean;
  responseTime: CardRow["response_time_bucket"];
  views: number | null;
  rating: number;
  ratingCount: number;
  priceFrom: number | null;
};

const CARD_COLUMNS = `
  id, slug, name, city_id, verified_at, created_at,
  offers_online, emergency_24h, response_time_bucket, views_count, rating_avg, rating_count,
  business_services!inner(service_id, is_primary),
  business_cities!inner(city_id),
  business_photos(storage_path, is_cover, sort_order),
  business_hours(weekday, opens_at, closes_at),
  price_list_items(service_id, price_from)
`;

function toCard(
  row: CardRow,
  locale: Locale,
  serviceId: number,
  cityNames: Map<number, string>,
  serviceNames: Map<number, string>,
): BusinessCard {
  const cover =
    row.business_photos.find((p) => p.is_cover) ??
    [...row.business_photos].sort((a, b) => a.sort_order - b.sort_order)[0];
  const prices = row.price_list_items
    .filter(
      (p) =>
        p.price_from != null &&
        (p.service_id == null || p.service_id === serviceId),
    )
    .map((p) => Number(p.price_from));
  const hours: Hours[] = row.business_hours.map((h) => ({
    weekday: h.weekday,
    opensAt: h.opens_at,
    closesAt: h.closes_at,
  }));
  const serviceIds = [...row.business_services]
    .sort((a, b) => Number(b.is_primary) - Number(a.is_primary))
    .map((s) => s.service_id);
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    cityName: cityNames.get(row.city_id) ?? "",
    serviceNames: serviceIds.flatMap((id) => {
      const name = serviceNames.get(id);
      return name ? [name] : [];
    }),
    coverUrl: cover ? photoUrl(photoBase(), cover.storage_path) : null,
    verified: row.verified_at != null,
    isNew:
      Date.now() - new Date(row.created_at).getTime() < NEW_DAYS * 86400_000,
    online: row.offers_online,
    emergency: row.emergency_24h,
    open: isOpenNow(hours, row.emergency_24h),
    responseTime: row.response_time_bucket,
    views: viewsBucket(row.views_count),
    rating: Number(row.rating_avg),
    ratingCount: row.rating_count,
    priceFrom: prices.length ? Math.min(...prices) : null,
  };
}

function scoreOf(row: CardRow) {
  const rating = Number(row.rating_avg);
  const count = row.rating_count;
  const bayes = (rating * count + 4 * 3) / (count + 3);
  return (
    (row.verified_at ? 1 : 0) * 10 +
    bayes +
    Math.log10(1 + row.views_count) * 0.3
  );
}

async function fetchCards(serviceId: number, cityIds: number[]) {
  const pageSize = 200;
  const rows: CardRow[] = [];
  for (let from = 0; from < 1000; from += pageSize) {
    const { data, error } = await db()
      .from("businesses")
      .select(CARD_COLUMNS)
      .eq("status", "active")
      .eq("business_services.service_id", serviceId)
      .in("business_cities.city_id", cityIds)
      .order("id")
      .range(from, from + pageSize - 1);
    if (error) throw new Error(error.message);
    rows.push(...(data as unknown as CardRow[]));
    if (data.length < pageSize) break;
  }
  return rows;
}

type Sponsor = {
  business_id: string;
  scope: string;
  service_id: number | null;
  city_id: number | null;
  starts_at: string;
  position: number | null;
};

export function listResults(
  serviceId: number,
  cityId: number,
  locale: Locale,
  fresh = false,
) {
  return cachedQuery(
    `results:${serviceId}:${cityId}:${locale}`,
    45_000,
    () => readResults(serviceId, cityId, locale),
    { fresh },
  );
}

async function readResults(serviceId: number, cityId: number, locale: Locale) {
  const { services, cities } = await loadTaxonomy();
  const city = cities.find((c) => c.id === cityId);
  if (!city)
    return { sponsored: [] as BusinessCard[], rest: [] as BusinessCard[] };
  const cityIds = relatedCityIds(city, cities);
  const cityNames = new Map(cities.map((c) => [c.id, tr(c, "name", locale)]));
  const serviceNames = new Map(
    services.map((s) => [s.id, tr(s, "name", locale)]),
  );

  const [rows, sponsorships] = await Promise.all([
    fetchCards(serviceId, cityIds),
    db()
      .from("sponsorships")
      .select("business_id, scope, service_id, city_id, starts_at, position")
      .eq("status", "active")
      .lte("starts_at", new Date().toISOString())
      .gte("ends_at", new Date().toISOString()),
  ]);
  if (sponsorships.error) throw new Error(sponsorships.error.message);

  const rank = (s: Sponsor) => {
    if (
      s.scope === "service_city" &&
      s.service_id === serviceId &&
      s.city_id === cityId
    )
      return 0;
    if (s.scope === "service" && s.service_id === serviceId) return 1;
    return null;
  };
  const ordered = (sponsorships.data as Sponsor[])
    .map((s) => ({ ...s, rank: rank(s) }))
    .filter((s) => s.rank != null)
    .sort(
      (a, b) =>
        a.rank! - b.rank! ||
        (a.position ?? Infinity) - (b.position ?? Infinity) ||
        a.starts_at.localeCompare(b.starts_at),
    );
  const sponsoredIds = [...new Set(ordered.map((s) => s.business_id))].slice(
    0,
    10,
  );
  const scored = new Map(rows.map((row) => [row.id, scoreOf(row)]));
  const byId = new Map(
    rows.map((row) => [
      row.id,
      toCard(row, locale, serviceId, cityNames, serviceNames),
    ]),
  );
  const sponsored = sponsoredIds.flatMap((id) => {
    const card = byId.get(id);
    return card ? [card] : [];
  });
  const sponsoredSet = new Set(sponsored.map((c) => c.id));
  const rest = [...byId.values()]
    .filter((c) => !sponsoredSet.has(c.id))
    .sort((a, b) => (scored.get(b.id) ?? 0) - (scored.get(a.id) ?? 0));
  return { sponsored, rest };
}

export type Channels = {
  phone: boolean;
  viber: boolean;
  whatsapp: boolean;
  email: boolean;
};

export type Profile = {
  id: string;
  ownerId: string | null;
  slug: string;
  cityId: number;
  serviceId: number | null;
  name: string;
  description: string | null;
  address: string | null;
  cityName: string;
  website: string | null;
  instagram: string | null;
  verified: boolean;
  underReview: boolean;
  online: boolean;
  emergency: boolean;
  open: boolean;
  responseTime: CardRow["response_time_bucket"];
  views: number | null;
  rating: number;
  ratingCount: number;
  languages: string[];
  memberSince: string;
  photos: string[];
  services: string[];
  area: string[];
  prices: {
    id: string;
    name: string;
    kind: string;
    priceFrom: number | null;
    priceTo: number | null;
    unit: "hour" | "m2" | "piece" | "job" | "session" | "day" | "month";
  }[];
  hours: Hours[];
  channels: Channels;
  reviews: ReviewItem[];
};

export type ReviewItem = {
  id: string;
  rating: number;
  body: string | null;
  author: string;
  createdAt: string;
  edited: boolean;
  reply: string | null;
  photos: string[];
};

export function getProfile(slug: string, locale: Locale, fresh = false) {
  return cachedQuery(
    `profile:${slug}:${locale}`,
    60_000,
    () => readProfile(slug, locale),
    { fresh },
  );
}

async function readProfile(slug: string, locale: Locale) {
  const { data, error } = await db()
    .from("businesses")
    .select(
      `id, owner_id, slug, name, description, website, instagram, address, city_id,
       moderated_at, verified_at, offers_online, emergency_24h, languages,
       response_time_bucket, views_count, rating_avg, rating_count, created_at,
       business_services(service_id, is_primary), business_cities(city_id),
       business_photos(storage_path, is_cover, sort_order),
       business_hours(weekday, opens_at, closes_at),
       price_list_items(id, name, kind, price_from, price_to, unit, sort_order)`,
    )
    .eq("slug", slug)
    .eq("status", "active")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;

  const [{ data: channels }, reviews] = await Promise.all([
    db()
      .from("business_contact_channels")
      .select("has_phone, has_viber, has_whatsapp, has_email")
      .eq("business_id", data.id)
      .maybeSingle(),
    listReviews(data.id, locale),
  ]);

  const { services, cities } = await loadTaxonomy();
  const serviceNames = new Map(
    services.map((s) => [s.id, tr(s, "name", locale)]),
  );
  const cityNames = new Map(cities.map((c) => [c.id, tr(c, "name", locale)]));
  const hours: Hours[] = data.business_hours.map((h) => ({
    weekday: h.weekday,
    opensAt: h.opens_at,
    closesAt: h.closes_at,
  }));

  return {
    id: data.id,
    ownerId: data.owner_id,
    slug: data.slug,
    cityId: data.city_id,
    serviceId:
      [...data.business_services].sort(
        (a, b) => Number(b.is_primary) - Number(a.is_primary),
      )[0]?.service_id ?? null,
    name: data.name,
    description: data.description,
    address: data.address,
    cityName: cityNames.get(data.city_id) ?? "",
    website: data.website,
    instagram: data.instagram,
    verified: data.verified_at != null,
    underReview: data.moderated_at == null,
    online: data.offers_online,
    emergency: data.emergency_24h,
    open: isOpenNow(hours, data.emergency_24h),
    responseTime: data.response_time_bucket,
    views: viewsBucket(data.views_count),
    rating: Number(data.rating_avg),
    ratingCount: data.rating_count,
    languages: data.languages ?? [],
    memberSince: new Date(data.created_at).toLocaleDateString(locale, {
      month: "long",
      year: "numeric",
    }),
    photos: [...data.business_photos]
      .sort(
        (a, b) =>
          Number(b.is_cover) - Number(a.is_cover) ||
          a.sort_order - b.sort_order,
      )
      .map((p) => photoUrl(photoBase(), p.storage_path)),
    services: [...data.business_services]
      .sort((a, b) => Number(b.is_primary) - Number(a.is_primary))
      .flatMap((s) => {
        const name = serviceNames.get(s.service_id);
        return name ? [name] : [];
      }),
    area: data.business_cities.flatMap((c) => {
      const name = cityNames.get(c.city_id);
      return name ? [name] : [];
    }),
    prices: [...data.price_list_items]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((item) => ({
        id: item.id,
        name: item.name,
        kind: item.kind,
        priceFrom: item.price_from == null ? null : Number(item.price_from),
        priceTo: item.price_to == null ? null : Number(item.price_to),
        unit: item.unit,
      })),
    hours,
    channels: {
      phone: Boolean(channels?.has_phone),
      viber: Boolean(channels?.has_viber),
      whatsapp: Boolean(channels?.has_whatsapp),
      email: Boolean(channels?.has_email),
    },
    reviews,
  } satisfies Profile;
}

async function listReviews(
  businessId: string,
  locale: Locale,
): Promise<ReviewItem[]> {
  const { data, error } = await db()
    .from("public_reviews")
    .select("id, rating, body, created_at, edited_at, reply_body, author_name")
    .eq("business_id", businessId)
    .order("created_at", { ascending: false })
    .limit(30);
  if (error) throw new Error(error.message);
  const ids = data.flatMap((r) => (r.id ? [r.id] : []));
  const photos = ids.length
    ? await db()
        .from("review_photos")
        .select("review_id, storage_path, sort_order")
        .in("review_id", ids)
        .order("sort_order")
    : { data: [], error: null };
  if (photos.error) throw new Error(photos.error.message);
  const rows = photos.data ?? [];
  const urls = await signedReviewPhotoUrls(
    (paths, expiresIn) =>
      db().storage.from(REVIEW_PHOTO_BUCKET).createSignedUrls(paths, expiresIn),
    rows.map((p) => p.storage_path),
    (path) => photoUrl(photoBase(), path, REVIEW_PHOTO_BUCKET),
  );
  return data.flatMap((row) =>
    row.id
      ? [
          {
            id: row.id,
            rating: row.rating ?? 0,
            body: row.body,
            author: row.author_name?.trim() || "",
            createdAt: row.created_at
              ? new Date(row.created_at).toLocaleDateString(locale)
              : "",
            edited: row.edited_at != null,
            reply: row.reply_body,
            photos: rows
              .filter((p) => p.review_id === row.id)
              .map(
                (p) =>
                  urls.get(p.storage_path) ??
                  photoUrl(photoBase(), p.storage_path, REVIEW_PHOTO_BUCKET),
              ),
          },
        ]
      : [],
  );
}

export type When = "asap" | "this_week" | "this_month" | "flexible";

export async function createInquiry(input: {
  userId: string;
  serviceId: number;
  cityId: number;
  businessId: string | null;
  body: string;
  preferredTime: When;
  budgetEur: number | null;
  urgent: boolean;
  phone: string;
}) {
  const { data, error } = await db()
    .from("inquiries")
    .insert({
      user_id: input.userId,
      service_id: input.serviceId,
      city_id: input.cityId,
      business_id: input.businessId,
      body: input.body,
      preferred_time: input.preferredTime,
      budget_eur: input.budgetEur,
      urgent: input.urgent,
      phone: input.phone,
      status: "approved",
    })
    .select("id")
    .single();
  if (error || !data) {
    const message = error?.message ?? "";
    if (message.includes("rate_limited"))
      return { ok: false as const, error: "limit" };
    return { ok: false as const, error: "generic" };
  }
  const { data: session } = await db().auth.getSession();
  const token = session.session?.access_token;
  if (token) {
    fetch(`${appConfig().siteUrl}/api/mobile/inquiry-notify`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ inquiryId: data.id }),
    }).catch(() => {});
  }
  return { ok: true as const, id: data.id };
}

export async function closeInquiry(id: string, userId: string) {
  const { error, count } = await db()
    .from("inquiries")
    .update(
      { status: "closed", closed_at: new Date().toISOString() },
      { count: "exact" },
    )
    .eq("id", id)
    .eq("user_id", userId);
  const ok = !error && (count ?? 0) > 0;
  if (ok) dropQuery(`inquiries:${userId}`);
  return ok;
}

export type MyInquiry = {
  id: string;
  title: string;
  body: string;
  status: string;
  revealCount: number;
  responses: {
    businessId: string;
    name: string;
    slug: string | null;
    active: boolean;
    body: string;
    channels: Channels;
    website: string | null;
    instagram: string | null;
  }[];
};

export function listMyInquiries(userId: string, locale: Locale, fresh = false) {
  return cachedQuery(
    `inquiries:${userId}:${locale}`,
    20_000,
    () => readMyInquiries(userId, locale),
    { fresh },
  );
}

async function readMyInquiries(
  userId: string,
  locale: Locale,
): Promise<MyInquiry[]> {
  const { data, error } = await db()
    .from("inquiries")
    .select(
      `id, service_id, city_id, body, status, created_at,
       inquiry_reveals(business_id),
       inquiry_responses(body, created_at, business_id, businesses(name, slug, status, website, instagram))`,
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) throw new Error(error.message);
  const { services, cities } = await loadTaxonomy();
  const businessIds = [
    ...new Set(
      data.flatMap((row) => row.inquiry_responses.map((r) => r.business_id)),
    ),
  ];
  const channels = businessIds.length
    ? await db()
        .from("business_contact_channels")
        .select("business_id, has_phone, has_viber, has_whatsapp, has_email")
        .in("business_id", businessIds)
    : { data: [], error: null };
  if (channels.error) throw new Error(channels.error.message);
  const channelById = new Map(
    (channels.data ?? []).map((c) => [c.business_id, c]),
  );

  return data.map((row) => {
    const service = services.find((s) => s.id === row.service_id);
    const city = cities.find((c) => c.id === row.city_id);
    return {
      id: row.id,
      title: [
        service && tr(service, "name", locale),
        city && tr(city, "name", locale),
      ]
        .filter(Boolean)
        .join(" · "),
      body: row.body,
      status: row.status,
      revealCount: row.inquiry_reveals.length,
      responses: row.inquiry_responses.map((response) => {
        const business = Array.isArray(response.businesses)
          ? response.businesses[0]
          : response.businesses;
        const channel = channelById.get(response.business_id);
        return {
          businessId: response.business_id,
          name: business?.name ?? "",
          slug: business?.slug ?? null,
          active: business?.status === "active",
          body: response.body,
          website: business?.website ?? null,
          instagram: business?.instagram ?? null,
          channels: {
            phone: Boolean(channel?.has_phone),
            viber: Boolean(channel?.has_viber),
            whatsapp: Boolean(channel?.has_whatsapp),
            email: Boolean(channel?.has_email),
          },
        };
      }),
    };
  });
}

export async function ownReview(businessId: string, userId: string) {
  const [{ data: profile }, { data: review }] = await Promise.all([
    db().from("profiles").select("full_name").eq("id", userId).maybeSingle(),
    db()
      .from("reviews")
      .select("id, rating, body, review_photos(id, storage_path, sort_order)")
      .eq("business_id", businessId)
      .eq("user_id", userId)
      .maybeSingle(),
  ]);
  const photoRows = review
    ? [...review.review_photos].sort((a, b) => a.sort_order - b.sort_order)
    : [];
  const urls = await signedReviewPhotoUrls(
    (paths, expiresIn) =>
      db().storage.from(REVIEW_PHOTO_BUCKET).createSignedUrls(paths, expiresIn),
    photoRows.map((p) => p.storage_path),
    (path) => photoUrl(photoBase(), path, REVIEW_PHOTO_BUCKET),
  );
  return {
    name: profile?.full_name ?? "",
    review: review
      ? {
          id: review.id,
          rating: review.rating,
          body: review.body ?? "",
          photos: photoRows.map((p) => ({
            id: p.id,
            url:
              urls.get(p.storage_path) ??
              photoUrl(photoBase(), p.storage_path, REVIEW_PHOTO_BUCKET),
          })),
        }
      : null,
  };
}

export async function saveReview(input: {
  userId: string;
  businessId: string;
  rating: number;
  body: string;
  name: string;
  existingId: string | null;
  needsName: boolean;
}) {
  if (input.needsName) {
    const { error } = await db()
      .from("profiles")
      .update({ full_name: input.name })
      .eq("id", input.userId);
    if (error) return { ok: false as const, error: "generic" };
    await db().auth.updateUser({ data: { full_name: input.name } });
  }
  const payload = {
    rating: input.rating,
    body: input.body.trim() || null,
  };
  const result = input.existingId
    ? await db()
        .from("reviews")
        .update(payload)
        .eq("id", input.existingId)
        .select("id")
        .single()
    : await db()
        .from("reviews")
        .insert({
          ...payload,
          business_id: input.businessId,
          user_id: input.userId,
          status: "published",
        })
        .select("id")
        .single();
  if (result.error || !result.data) {
    const message = result.error?.message ?? "";
    if (message.includes("rate_limited"))
      return { ok: false as const, error: "limit" };
    if (message.includes("Owners cannot review"))
      return { ok: false as const, error: "own" };
    return { ok: false as const, error: "generic" };
  }
  return { ok: true as const, reviewId: result.data.id };
}

export async function uploadReviewPhotos(
  reviewId: string,
  files: { blob: Blob; width: number; height: number }[],
) {
  if (!files.length) return { saved: 0, failed: 0 };
  const { count } = await db()
    .from("review_photos")
    .select("id", { count: "exact", head: true })
    .eq("review_id", reviewId);
  const room = Math.max(0, REVIEW_PHOTO_LIMIT - (count ?? 0));
  const slice = files.slice(0, room);
  const uploaded: { path: string; width: number; height: number }[] = [];
  for (const file of slice) {
    const path = `${reviewId}/${crypto.randomUUID()}.jpg`;
    const { error } = await db()
      .storage.from(REVIEW_PHOTO_BUCKET)
      .upload(path, file.blob, {
        contentType: "image/jpeg",
        cacheControl: "31536000",
      });
    if (!error) uploaded.push({ path, width: file.width, height: file.height });
  }
  if (!uploaded.length) return { saved: 0, failed: files.length };
  const { error } = await db()
    .from("review_photos")
    .insert(
      uploaded.map((p, i) => ({
        review_id: reviewId,
        storage_path: p.path,
        width: p.width,
        height: p.height,
        sort_order: (count ?? 0) + i,
      })),
    );
  if (error) {
    await db()
      .storage.from(REVIEW_PHOTO_BUCKET)
      .remove(uploaded.map((p) => p.path));
    return { saved: 0, failed: files.length };
  }
  return {
    saved: uploaded.length,
    failed: files.length - uploaded.length,
  };
}

export async function deleteReviewPhoto(photoId: string) {
  const { data, error } = await db()
    .from("review_photos")
    .delete()
    .eq("id", photoId)
    .select("storage_path")
    .maybeSingle();
  if (error || !data) return false;
  await db().storage.from(REVIEW_PHOTO_BUCKET).remove([data.storage_path]);
  return true;
}

export async function removeReview(id: string, userId: string) {
  const { error, count } = await db()
    .from("reviews")
    .delete({ count: "exact" })
    .eq("id", id)
    .eq("user_id", userId);
  return !error && (count ?? 0) > 0;
}

export async function revealContact(
  businessId: string,
  kind: "phone" | "viber" | "whatsapp" | "email",
) {
  const response = await fetch(`${appConfig().siteUrl}/api/mobile/contact`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ businessId, kind }),
  });
  const body = (await response.json().catch(() => null)) as {
    value?: string;
    error?: string;
  } | null;
  if (body?.value) return { ok: true as const, value: body.value };
  return {
    ok: false as const,
    error: body?.error === "limit" ? "limit" : "generic",
  };
}

export type ConversationRow = {
  id: string;
  business_id: string;
  business_name: string;
  business_slug: string;
  user_id: string;
  user_name: string;
  last_message_at: string | null;
  last_message_body: string | null;
  last_sender_id: string | null;
  unread: number;
  role: string;
};

export type ChatMessage = {
  id: string;
  sender_id: string;
  body: string;
  created_at: string;
};

function messageError(message: string) {
  if (message.includes("rate_limited")) return "limit" as const;
  if (message.includes("invalid_body")) return "invalid" as const;
  if (message.includes("not_allowed")) return "own" as const;
  return "generic" as const;
}

function notifyMessage(messageId: string) {
  db()
    .auth.getSession()
    .then(({ data }) => {
      const token = data.session?.access_token;
      if (!token) return;
      fetch(`${appConfig().siteUrl}/api/mobile/message-notify`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ messageId }),
      }).catch(() => {});
    })
    .catch(() => {});
}

export async function listConversations(role: "user" | "business") {
  const { data, error } = await db().rpc("my_conversations");
  if (error) throw new Error(error.message);
  return (data ?? []).filter((row) => row.role === role);
}

export async function openConversation(businessId: string) {
  const { data, error } = await db().rpc("open_conversation", {
    p_business_id: businessId,
  });
  if (error || !data) {
    return { ok: false as const, error: messageError(error?.message ?? "") };
  }
  return { ok: true as const, id: data };
}

export async function listThread(conversationId: string) {
  const { data, error } = await db()
    .from("messages")
    .select("id, sender_id, body, created_at")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function postMessage(conversationId: string, body: string) {
  const text = body.trim();
  const { data, error } = await db().rpc("send_message", {
    p_conversation_id: conversationId,
    p_body: text,
  });
  if (error || !data) {
    return { ok: false as const, error: messageError(error?.message ?? "") };
  }
  notifyMessage(data);
  const { data: row } = await db()
    .from("messages")
    .select("id, sender_id, body, created_at")
    .eq("id", data)
    .maybeSingle();
  return {
    ok: true as const,
    message: row ?? {
      id: data,
      sender_id: "",
      body: text,
      created_at: new Date().toISOString(),
    },
  };
}

export async function markRead(conversationId: string) {
  const { error } = await db().rpc("mark_conversation_read", {
    p_conversation_id: conversationId,
  });
  return !error;
}

export async function loadMessagePref(userId: string) {
  const { data, error } = await db()
    .from("profiles")
    .select("email_messages")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data?.email_messages ?? true;
}

export async function saveMessagePref(userId: string, enabled: boolean) {
  const { error } = await db()
    .from("profiles")
    .update({ email_messages: enabled })
    .eq("id", userId);
  return !error;
}

export async function loadPushMessagePref(userId: string) {
  const { data, error } = await db()
    .from("profiles")
    .select("push_messages")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data?.push_messages ?? true;
}

export async function savePushMessagePref(userId: string, enabled: boolean) {
  const { error } = await db()
    .from("profiles")
    .update({ push_messages: enabled })
    .eq("id", userId);
  return !error;
}
