import {
  REVIEW_PHOTO_BUCKET,
  cachedQuery,
  dropQuery,
  foldSearch,
  formatEur,
  normalizePhone,
  photoUrl,
  signedReviewPhotoUrls,
  tr,
  writeQuery,
  type Json,
  type Locale,
} from "@trazim/shared";
import { appConfig } from "@/config";
import { db } from "@/supabase";

type Status = "pending" | "active" | "rejected" | "suspended";
type PriceKind = "fixed" | "from" | "range" | "on_request" | "free";
type PriceUnit = "hour" | "m2" | "piece" | "job" | "session" | "day" | "month";
type Scope = "home" | "service" | "city" | "service_city";
type Phase = "active" | "upcoming" | "paused" | "past" | "cancelled";

export type BizCard = {
  id: string;
  slug: string;
  name: string;
  status: Status;
  underReview: boolean;
  verified: boolean;
  rating: number;
  ratingCount: number;
  cityName: string;
  views30: number;
  contacts30: number;
};

export type ServicePick = { id: number; name: string; search: string };
export type CityPick = { id: number; name: string; parentId: number | null };

type Taxonomy = { services: ServicePick[]; cities: CityPick[] };

type ServiceRow = {
  id: number;
  name_me: string;
  name_en: string;
  name_ru: string;
  slug_me: string;
  sort_order: number;
};

type CityRow = {
  id: number;
  name_me: string;
  name_en: string;
  name_ru: string;
  parent_city_id: number | null;
};

let taxonomyPromise: Promise<{
  services: ServiceRow[];
  cities: CityRow[];
}> | null = null;

function taxonomy() {
  taxonomyPromise ??= (async () => {
    const [services, cities] = await Promise.all([
      db()
        .from("services")
        .select("id, name_me, name_en, name_ru, slug_me, sort_order")
        .order("sort_order"),
      db()
        .from("cities")
        .select("id, name_me, name_en, name_ru, parent_city_id"),
    ]);
    if (services.error) throw new Error(services.error.message);
    if (cities.error) throw new Error(cities.error.message);
    return {
      services: services.data ?? [],
      cities: cities.data ?? [],
    };
  })();
  return taxonomyPromise;
}

export async function loadTaxonomy(locale: Locale): Promise<Taxonomy> {
  const rows = await taxonomy();
  return {
    services: rows.services.map((s) => ({
      id: s.id,
      name: tr(s, "name", locale),
      search: foldSearch(`${s.name_me} ${s.name_en} ${s.name_ru}`),
    })),
    cities: [...rows.cities]
      .sort(
        (a, b) =>
          (a.parent_city_id ?? a.id) - (b.parent_city_id ?? b.id) ||
          Number(a.parent_city_id != null) - Number(b.parent_city_id != null) ||
          tr(a, "name", locale).localeCompare(tr(b, "name", locale), locale),
      )
      .map((c) => ({
        id: c.id,
        name: tr(c, "name", locale),
        parentId: c.parent_city_id,
      })),
  };
}

function sinceDay() {
  return new Date(Date.now() - 30 * 86400_000).toISOString().slice(0, 10);
}

export function loadBusinesses(userId: string, locale: Locale, fresh = false) {
  return cachedQuery(
    `biz:${userId}:${locale}`,
    30_000,
    () => readBusinesses(userId, locale),
    { fresh },
  );
}

async function readBusinesses(
  userId: string,
  locale: Locale,
): Promise<BizCard[]> {
  const { data: businesses, error } = await db()
    .from("businesses")
    .select(
      "id, slug, name, status, moderated_at, verified_at, rating_avg, rating_count, city_id",
    )
    .eq("owner_id", userId)
    .order("created_at");
  if (error) throw new Error(error.message);
  const rows = businesses ?? [];
  const ids = rows.map((b) => b.id);
  const { data: stats, error: statsError } = ids.length
    ? await db()
        .from("business_daily_stats")
        .select(
          "business_id, views, contact_phone, contact_viber, contact_whatsapp, contact_email, contact_website",
        )
        .in("business_id", ids)
        .gte("day", sinceDay())
    : { data: [], error: null };
  if (statsError) throw new Error(statsError.message);
  const names = await taxonomy();
  const cityName = new Map(
    names.cities.map((c) => [c.id, tr(c, "name", locale)]),
  );
  return rows.map((b) => {
    const mine = (stats ?? []).filter((s) => s.business_id === b.id);
    const sum = (
      key:
        | "views"
        | "contact_phone"
        | "contact_viber"
        | "contact_whatsapp"
        | "contact_email"
        | "contact_website",
    ) => mine.reduce((n, row) => n + Number(row[key] ?? 0), 0);
    return {
      id: b.id,
      slug: b.slug,
      name: b.name,
      status: b.status,
      underReview: b.status === "active" && !b.moderated_at,
      verified: Boolean(b.verified_at),
      rating: Number(b.rating_avg),
      ratingCount: b.rating_count,
      cityName: cityName.get(b.city_id) ?? "",
      views30: sum("views"),
      contacts30:
        sum("contact_phone") +
        sum("contact_viber") +
        sum("contact_whatsapp") +
        sum("contact_email") +
        sum("contact_website"),
    };
  });
}

export function loadEmailPref(userId: string, fresh = false) {
  return cachedQuery(
    `email-pref:${userId}`,
    60_000,
    () => readEmailPref(userId),
    { fresh },
  );
}

async function readEmailPref(userId: string) {
  const { data, error } = await db()
    .from("profiles")
    .select("email_new_inquiries")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data?.email_new_inquiries ?? true;
}

export async function saveEmailPref(userId: string, enabled: boolean) {
  const { error } = await db()
    .from("profiles")
    .update({ email_new_inquiries: enabled })
    .eq("id", userId);
  if (!error) writeQuery(`email-pref:${userId}`, enabled);
  return !error;
}

export function loadPushPref(userId: string, fresh = false) {
  return cachedQuery(
    `push-pref:${userId}`,
    60_000,
    () => readPushPref(userId),
    { fresh },
  );
}

async function readPushPref(userId: string) {
  const { data, error } = await db()
    .from("profiles")
    .select("push_new_inquiries")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data?.push_new_inquiries ?? true;
}

export async function savePushPref(userId: string, enabled: boolean) {
  const { error } = await db()
    .from("profiles")
    .update({ push_new_inquiries: enabled })
    .eq("id", userId);
  if (!error) writeQuery(`push-pref:${userId}`, enabled);
  return !error;
}

export async function rememberLocale(userId: string, locale: Locale) {
  await db()
    .from("profiles")
    .update({ locale })
    .eq("id", userId)
    .neq("locale", locale);
}

export type PrivateFields = {
  phone: string;
  viber: string | null;
  whatsapp: string | null;
  email: string;
  moderationNote: string | null;
};

export async function loadPrivate(
  businessId: string,
): Promise<PrivateFields | null> {
  const { data } = await db().auth.getSession();
  const token = data.session?.access_token;
  if (!token) return null;
  const response = await fetch(
    `${appConfig().siteUrl.replace(/\/$/, "")}/api/mobile/owner-fields`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ businessId }),
    },
  );
  if (!response.ok) return null;
  const body = (await response.json()) as {
    phone?: string | null;
    viber?: string | null;
    whatsapp?: string | null;
    email?: string | null;
    moderation_note?: string | null;
  };
  return {
    phone: body.phone ?? "",
    viber: body.viber ?? null,
    whatsapp: body.whatsapp ?? null,
    email: body.email ?? "",
    moderationNote: body.moderation_note ?? null,
  };
}

export type Editor = {
  id: string;
  slug: string;
  name: string;
  description: string;
  website: string;
  instagram: string;
  address: string;
  cityId: number;
  online: boolean;
  emergency: boolean;
  languages: string[];
  status: Status;
  primaryIds: number[];
  otherIds: number[];
  cityIds: number[];
  hours: { weekday: number; opensAt: string; closesAt: string }[];
  prices: {
    name: string;
    kind: PriceKind;
    priceFrom: number | null;
    priceTo: number | null;
    unit: PriceUnit;
    serviceId: number | null;
  }[];
  photos: { id: string; url: string; isCover: boolean }[];
};

export async function loadEditor(id: string): Promise<Editor | null> {
  const { data, error } = await db()
    .from("businesses")
    .select(
      `id, slug, name, description, website, instagram, address, city_id, status,
       offers_online, emergency_24h, languages,
       business_services(service_id, is_primary),
       business_cities(city_id),
       business_hours(weekday, opens_at, closes_at),
       business_photos(id, storage_path, is_cover, sort_order),
       price_list_items(name, kind, price_from, price_to, unit, service_id, sort_order)`,
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const base = appConfig().supabaseUrl;
  return {
    id: data.id,
    slug: data.slug,
    name: data.name,
    description: data.description ?? "",
    website: data.website ?? "",
    instagram: data.instagram ?? "",
    address: data.address ?? "",
    cityId: data.city_id,
    online: data.offers_online,
    emergency: data.emergency_24h,
    languages: data.languages ?? [],
    status: data.status,
    primaryIds: data.business_services
      .filter((s) => s.is_primary)
      .map((s) => s.service_id),
    otherIds: data.business_services
      .filter((s) => !s.is_primary)
      .map((s) => s.service_id),
    cityIds: data.business_cities.map((c) => c.city_id),
    hours: data.business_hours.map((h) => ({
      weekday: h.weekday,
      opensAt: h.opens_at.slice(0, 5),
      closesAt: h.closes_at.slice(0, 5),
    })),
    prices: [...data.price_list_items]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((p) => ({
        name: p.name,
        kind: p.kind,
        priceFrom: p.price_from,
        priceTo: p.price_to,
        unit: p.unit,
        serviceId: p.service_id,
      })),
    photos: [...data.business_photos]
      .sort(
        (a, b) =>
          Number(b.is_cover) - Number(a.is_cover) ||
          a.sort_order - b.sort_order,
      )
      .map((p) => ({
        id: p.id,
        url: photoUrl(base, p.storage_path),
        isCover: p.is_cover,
      })),
  };
}

export type MessengerMode = "none" | "same" | "other";

export function messengerFromStored(
  value: string | null,
  phone: string | null,
): { mode: MessengerMode; number: string } {
  if (!value) return { mode: "none", number: "" };
  if (value === phone) return { mode: "same", number: "" };
  return { mode: "other", number: value };
}

function messengerNumber(mode: MessengerMode, number: string, phone: string) {
  if (mode === "none") return null;
  if (mode === "same") return phone;
  return normalizePhone(number);
}

function normalizeUrl(value: string) {
  const v = value.trim();
  if (!v) return null;
  const url = /^https?:\/\//i.test(v) ? v : `https://${v}`;
  try {
    return new URL(url).toString();
  } catch {
    return null;
  }
}

function normalizeInstagram(value: string) {
  const v = value.trim();
  if (!v) return null;
  const handle = v
    .replace(/^@/, "")
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, "")
    .replace(/\/.*$/, "");
  return handle ? `@${handle.slice(0, 80)}` : null;
}

export type ProfileInput = {
  name: string;
  description: string;
  phone: string;
  viber: { mode: MessengerMode; number: string };
  whatsapp: { mode: MessengerMode; number: string };
  email: string;
  website: string;
  instagram: string;
  address: string;
  online: boolean;
  emergency: boolean;
  languages: string[];
  includeContacts: boolean;
};

export async function saveProfile(id: string, input: ProfileInput) {
  const name = input.name.trim();
  if (name.length < 2 || name.length > 80) return "name";
  const description = input.description.trim();
  if (description.length > 1500) return "generic";
  const email = input.email.trim();
  const patch: {
    name: string;
    description: string | null;
    website: string | null;
    instagram: string | null;
    address: string | null;
    offers_online: boolean;
    emergency_24h: boolean;
    languages: string[];
    phone?: string;
    viber?: string | null;
    whatsapp?: string | null;
    email?: string | null;
  } = {
    name,
    description: description || null,
    website: normalizeUrl(input.website),
    instagram: normalizeInstagram(input.instagram),
    address: input.address.trim() || null,
    offers_online: input.online,
    emergency_24h: input.emergency,
    languages: input.languages.length ? input.languages : ["sr-Latn-ME"],
  };
  if (input.includeContacts) {
    const phone = normalizePhone(input.phone);
    if (!phone) return "phone";
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "email";
    const viber = messengerNumber(input.viber.mode, input.viber.number, phone);
    const whatsapp = messengerNumber(
      input.whatsapp.mode,
      input.whatsapp.number,
      phone,
    );
    if (input.viber.mode === "other" && !viber) return "viber";
    if (input.whatsapp.mode === "other" && !whatsapp) return "whatsapp";
    patch.phone = phone;
    patch.viber = viber;
    patch.whatsapp = whatsapp;
    patch.email = email || null;
  }
  const { error } = await db().from("businesses").update(patch).eq("id", id);
  return error ? "generic" : null;
}

export async function saveServices(
  id: string,
  primaryIds: number[],
  otherIds: number[],
  cityId: number,
  cityIds: number[],
) {
  const primary = primaryIds.slice(0, 3);
  const other = otherIds.filter((x) => !primary.includes(x)).slice(0, 20);
  if (!primary.length || !cityId) return "services";
  const services = [
    ...primary.map((service_id) => ({ service_id, is_primary: true })),
    ...other.map((service_id) => ({ service_id, is_primary: false })),
  ];
  const { error } = await db().rpc("set_business_services_and_cities", {
    p_business_id: id,
    p_city_id: cityId,
    p_services: services as unknown as Json,
    p_city_ids: [...new Set([cityId, ...cityIds])].slice(0, 40),
  });
  return error ? "generic" : null;
}

export async function saveHours(
  id: string,
  hours: { weekday: number; opensAt: string; closesAt: string }[],
) {
  const ok = hours.every(
    (h) => /^\d{2}:\d{2}$/.test(h.opensAt) && /^\d{2}:\d{2}$/.test(h.closesAt),
  );
  if (!ok) return "generic";
  const { error } = await db().rpc("set_business_hours", {
    p_business_id: id,
    p_hours: hours.map((h) => ({
      weekday: h.weekday,
      opens_at: h.opensAt,
      closes_at: h.closesAt,
    })) as unknown as Json,
  });
  return error ? "generic" : null;
}

export async function savePrices(id: string, items: Editor["prices"]) {
  const clean = items.filter((item) => item.name.trim());
  for (const item of clean) {
    const needs =
      item.kind !== "on_request" &&
      item.kind !== "free" &&
      (item.priceFrom == null ||
        (item.kind === "range" &&
          (item.priceTo == null || item.priceTo < item.priceFrom)));
    if (needs || item.name.trim().length > 120) return "price";
  }
  const { error } = await db().rpc("set_business_price_list", {
    p_business_id: id,
    p_items: clean.map((item, i) => ({
      service_id: item.serviceId,
      name: item.name.trim(),
      kind: item.kind,
      price_from:
        item.kind === "on_request" || item.kind === "free"
          ? null
          : item.priceFrom,
      price_to: item.kind === "range" ? item.priceTo : null,
      unit: item.unit,
      sort_order: i,
    })) as unknown as Json,
  });
  return error ? "generic" : null;
}

export async function addPhotoFiles(
  businessId: string,
  files: {
    uri: string;
    mimeType?: string | null;
    width?: number;
    height?: number;
  }[],
  existing: number,
) {
  const room = Math.max(0, 10 - existing);
  const slice = files.slice(0, room);
  const uploaded: {
    path: string;
    width: number | null;
    height: number | null;
  }[] = [];
  for (const file of slice) {
    const response = await fetch(file.uri);
    const blob = await response.blob();
    const type = file.mimeType || blob.type || "image/jpeg";
    if (!type.startsWith("image/")) continue;
    const ext = type.includes("png")
      ? "png"
      : type.includes("webp")
        ? "webp"
        : type.includes("avif")
          ? "avif"
          : "jpg";
    const path = `${businessId}/${crypto.randomUUID()}.${ext}`;
    const { error } = await db()
      .storage.from("business-photos")
      .upload(path, blob, { contentType: type, cacheControl: "31536000" });
    if (!error) {
      uploaded.push({
        path,
        width: file.width ?? null,
        height: file.height ?? null,
      });
    }
  }
  if (!uploaded.length) return { saved: 0, failed: slice.length };
  const { data: current } = await db()
    .from("business_photos")
    .select("id, is_cover, sort_order")
    .eq("business_id", businessId);
  const hasCover = current?.some((p) => p.is_cover) ?? false;
  const maxOrder = Math.max(0, ...(current ?? []).map((p) => p.sort_order));
  const { error } = await db()
    .from("business_photos")
    .insert(
      uploaded.map((p, i) => ({
        business_id: businessId,
        storage_path: p.path,
        width: p.width,
        height: p.height,
        is_cover: !hasCover && i === 0,
        sort_order: maxOrder + i + 1,
      })),
    );
  if (error) {
    await db()
      .storage.from("business-photos")
      .remove(uploaded.map((p) => p.path));
    return { saved: 0, failed: slice.length };
  }
  return { saved: uploaded.length, failed: slice.length - uploaded.length };
}

export async function deletePhoto(businessId: string, photoId: string) {
  const { data: photo } = await db()
    .from("business_photos")
    .select("id, storage_path, is_cover")
    .eq("id", photoId)
    .eq("business_id", businessId)
    .maybeSingle();
  if (!photo) return false;
  await db().storage.from("business-photos").remove([photo.storage_path]);
  const { error } = await db()
    .from("business_photos")
    .delete()
    .eq("id", photoId);
  if (error) return false;
  if (photo.is_cover) {
    const { data: next } = await db()
      .from("business_photos")
      .select("id")
      .eq("business_id", businessId)
      .order("sort_order")
      .limit(1)
      .maybeSingle();
    if (next) {
      await db().rpc("set_business_cover", {
        p_business_id: businessId,
        p_photo_id: next.id,
      });
    }
  }
  return true;
}

export async function makeCover(businessId: string, photoId: string) {
  const { error } = await db().rpc("set_business_cover", {
    p_business_id: businessId,
    p_photo_id: photoId,
  });
  return !error;
}

export type InquiryItem = {
  id: string;
  service: string;
  city: string;
  body: string;
  urgent: boolean;
  when: string | null;
  budget: number | null;
  createdAt: string;
  direct: boolean;
  revealed: boolean;
  reply: string | null;
};

function areaIds(cityIds: number[], cities: CityRow[]) {
  const set = new Set<number>();
  for (const id of cityIds) {
    const city = cities.find((c) => c.id === id);
    if (!city) continue;
    set.add(city.id);
    if (city.parent_city_id) set.add(city.parent_city_id);
    for (const child of cities) {
      if (child.parent_city_id === city.id) set.add(child.id);
    }
  }
  return set;
}

export function loadInquiries(
  businessId: string,
  locale: Locale,
  fresh = false,
) {
  return cachedQuery(
    `biz-inquiries:${businessId}:${locale}`,
    20_000,
    () => readInquiries(businessId, locale),
    { fresh },
  );
}

async function readInquiries(
  businessId: string,
  locale: Locale,
): Promise<InquiryItem[]> {
  const editor = await db()
    .from("businesses")
    .select("business_services(service_id), business_cities(city_id)")
    .eq("id", businessId)
    .maybeSingle();
  if (editor.error) throw new Error(editor.error.message);
  if (!editor.data) return [];
  const since = new Date(Date.now() - 30 * 86400_000).toISOString();
  const [inquiries, reveals, replies, names] = await Promise.all([
    db()
      .from("inquiries")
      .select(
        "id, service_id, city_id, body, urgent, preferred_time, budget_eur, created_at, business_id, status",
      )
      .eq("status", "approved")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(100),
    db()
      .from("inquiry_reveals")
      .select("inquiry_id")
      .eq("business_id", businessId),
    db()
      .from("inquiry_responses")
      .select("inquiry_id, body")
      .eq("business_id", businessId),
    taxonomy(),
  ]);
  if (inquiries.error) throw new Error(inquiries.error.message);
  const serviceIds = new Set(
    editor.data.business_services.map((s) => s.service_id),
  );
  const areas = areaIds(
    editor.data.business_cities.map((c) => c.city_id),
    names.cities,
  );
  const revealed = new Set((reveals.data ?? []).map((r) => r.inquiry_id));
  const replyBy = new Map(
    (replies.data ?? []).map((r) => [r.inquiry_id, r.body]),
  );
  const serviceName = new Map(
    names.services.map((s) => [s.id, tr(s, "name", locale)]),
  );
  const cityName = new Map(
    names.cities.map((c) => [c.id, tr(c, "name", locale)]),
  );
  return (inquiries.data ?? [])
    .filter((row) =>
      row.business_id
        ? row.business_id === businessId
        : serviceIds.has(row.service_id) && areas.has(row.city_id),
    )
    .map((row) => ({
      id: row.id,
      service: serviceName.get(row.service_id) ?? "",
      city: cityName.get(row.city_id) ?? "",
      body: row.body,
      urgent: row.urgent,
      when: row.preferred_time,
      budget: row.budget_eur,
      createdAt: row.created_at,
      direct: row.business_id != null,
      revealed: revealed.has(row.id),
      reply: replyBy.get(row.id) ?? null,
    }));
}

export async function sendReply(
  inquiryId: string,
  businessId: string,
  body: string,
) {
  const text = body.trim();
  if (text.length < 10 || text.length > 2000) return "body";
  const { error } = await db().rpc("respond_to_inquiry", {
    p_inquiry_id: inquiryId,
    p_business_id: businessId,
    p_body: text,
  });
  if (error) {
    if (error.message.includes("already_replied")) return "duplicate";
    if (error.message.includes("invalid_body")) return "body";
    return "generic";
  }
  dropQuery(`biz-inquiries:${businessId}`);
  const { data } = await db().auth.getSession();
  const token = data.session?.access_token;
  if (token) {
    await fetch(
      `${appConfig().siteUrl.replace(/\/$/, "")}/api/mobile/inquiry-reply-notify`,
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ inquiryId, businessId }),
      },
    ).catch(() => null);
  }
  return null;
}

export async function revealInquiry(inquiryId: string, businessId: string) {
  const { data, error } = await db()
    .rpc("reveal_inquiry_contact", {
      p_inquiry_id: inquiryId,
      p_business_id: businessId,
    })
    .maybeSingle();
  if (error?.message.includes("rate_limited"))
    return { error: "limit" as const };
  if (error || !data?.phone) return { error: "generic" as const };
  return { phone: data.phone, name: data.name };
}

export type ReviewItem = {
  id: string;
  rating: number;
  body: string | null;
  hidden: boolean;
  createdAt: string;
  author: string;
  reply: string | null;
  photos: string[];
};

export function loadReviews(businessId: string, fresh = false) {
  return cachedQuery(
    `biz-reviews:${businessId}`,
    30_000,
    () => readReviews(businessId),
    { fresh },
  );
}

async function readReviews(businessId: string): Promise<ReviewItem[]> {
  const [reviews, pub] = await Promise.all([
    db()
      .from("reviews")
      .select("id, rating, body, status, created_at, reply_body")
      .eq("business_id", businessId)
      .order("created_at", { ascending: false }),
    db()
      .from("public_reviews")
      .select("id, author_name")
      .eq("business_id", businessId),
  ]);
  if (reviews.error) throw new Error(reviews.error.message);
  const names = new Map(
    (pub.data ?? []).map((row) => [row.id, row.author_name]),
  );
  const ids = (reviews.data ?? []).map((row) => row.id);
  const photos = ids.length
    ? await db()
        .from("review_photos")
        .select("review_id, storage_path, sort_order")
        .in("review_id", ids)
        .order("sort_order")
    : { data: [], error: null };
  if (photos.error) throw new Error(photos.error.message);
  const photoRows = photos.data ?? [];
  const urls = await signedReviewPhotoUrls(
    (paths, expiresIn) =>
      db().storage.from(REVIEW_PHOTO_BUCKET).createSignedUrls(paths, expiresIn),
    photoRows.map((p) => p.storage_path),
    (path) => photoUrl(appConfig().supabaseUrl, path, REVIEW_PHOTO_BUCKET),
  );
  return (reviews.data ?? []).map((row) => ({
    id: row.id,
    rating: row.rating,
    body: row.body,
    hidden: row.status !== "published",
    createdAt: row.created_at,
    author: names.get(row.id) || "",
    reply: row.reply_body,
    photos: photoRows
      .filter((p) => p.review_id === row.id)
      .map(
        (p) =>
          urls.get(p.storage_path) ??
          photoUrl(
            appConfig().supabaseUrl,
            p.storage_path,
            REVIEW_PHOTO_BUCKET,
          ),
      ),
  }));
}

export async function saveReviewReply(
  reviewId: string,
  body: string,
  businessId?: string,
) {
  const text = body.trim();
  if (text.length > 2000) return "generic";
  const { error } = await db()
    .from("reviews")
    .update({ reply_body: text || null })
    .eq("id", reviewId);
  if (!error && businessId) dropQuery(`biz-reviews:${businessId}`);
  return error ? "generic" : null;
}

export type SponsorRow = {
  id: string;
  scope: Scope;
  serviceName: string | null;
  cityName: string | null;
  startsAt: string;
  endsAt: string;
  phase: Phase;
};

export function sponsorshipPhase(row: {
  status: string;
  startsAt: string;
  endsAt: string;
}): Phase {
  const now = Date.now();
  if (row.status === "cancelled") return "cancelled";
  if (row.status === "expired" || new Date(row.endsAt).getTime() < now) {
    return "past";
  }
  if (row.status === "paused") return "paused";
  if (new Date(row.startsAt).getTime() > now) return "upcoming";
  return "active";
}

export async function loadSponsorships(
  businessId: string,
  locale: Locale,
): Promise<SponsorRow[]> {
  const [{ data, error }, names] = await Promise.all([
    db()
      .from("sponsorships")
      .select("id, scope, service_id, city_id, starts_at, ends_at, status")
      .eq("business_id", businessId)
      .order("starts_at", { ascending: false }),
    taxonomy(),
  ]);
  if (error) throw new Error(error.message);
  const serviceName = new Map(
    names.services.map((s) => [s.id, tr(s, "name", locale)]),
  );
  const cityName = new Map(
    names.cities.map((c) => [c.id, tr(c, "name", locale)]),
  );
  const order = { active: 0, upcoming: 1, paused: 2, past: 3, cancelled: 4 };
  return (data ?? [])
    .map((row) => {
      const phase = sponsorshipPhase({
        status: row.status,
        startsAt: row.starts_at,
        endsAt: row.ends_at,
      });
      return {
        id: row.id,
        scope: row.scope,
        serviceName: row.service_id
          ? (serviceName.get(row.service_id) ?? null)
          : null,
        cityName: row.city_id ? (cityName.get(row.city_id) ?? null) : null,
        startsAt: row.starts_at,
        endsAt: row.ends_at,
        phase,
      };
    })
    .sort((a, b) => order[a.phase] - order[b.phase]);
}

export function money(value: number, locale: Locale) {
  return formatEur(value, locale);
}

export function formatDay(iso: string, locale: Locale) {
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "numeric",
    year: "numeric",
    timeZone: "Europe/Podgorica",
  }).format(new Date(iso));
}

export const LANGUAGES = [
  "sr-Latn-ME",
  "en",
  "ru",
  "de",
  "it",
  "fr",
  "tr",
  "sq",
  "uk",
];

const MONTENEGRIN: Record<Locale, string> = {
  "sr-Latn-ME": "crnogorski",
  en: "Montenegrin",
  ru: "черногорский",
};

export function languageName(code: string, locale: Locale) {
  if (code === "sr-Latn-ME") return MONTENEGRIN[locale];
  return new Intl.DisplayNames([locale], { type: "language" }).of(code) ?? code;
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
