import "server-only";
import { revalidatePath, revalidateTag, unstable_cache } from "next/cache";
import { dbError, fetchAll } from "@/lib/supabase/errors";
import { publicDb } from "@/lib/supabase/public";
import { getTaxonomy } from "@/lib/queries/taxonomy";

export type PublicInquiry = {
  id: string;
  service_id: number;
  city_id: number;
  body: string;
  urgent: boolean;
  preferred_time: string | null;
  budget_eur: number | null;
  created_at: string;
  response_count: number;
};

const COLUMNS =
  "id, service_id, city_id, body, urgent, preferred_time, budget_eur, created_at, response_count";

// The preview build runs before this migration is on the database Vercel uses.
function boardMissing(error: unknown) {
  const source = error instanceof Error && error.cause ? error.cause : error;
  return (
    typeof source === "object" &&
    source !== null &&
    "code" in source &&
    source.code === "PGRST205"
  );
}

async function loadInquiries(serviceId: number, cityKey: string) {
  const cityIds = cityKey ? cityKey.split(",").map(Number) : [];
  let query = publicDb
    .from("public_inquiries")
    .select(COLUMNS)
    .order("created_at", { ascending: false })
    .limit(60);
  if (serviceId) query = query.eq("service_id", serviceId);
  if (cityIds.length) query = query.in("city_id", cityIds);
  const { data, error } = await query;
  if (error) {
    if (boardMissing(error)) return [];
    throw dbError(error, "listPublicInquiries");
  }
  return (data ?? []).flatMap((row) =>
    row.id && row.service_id && row.city_id && row.body && row.created_at
      ? [
          {
            id: row.id,
            service_id: row.service_id,
            city_id: row.city_id,
            body: row.body,
            urgent: row.urgent ?? false,
            preferred_time: row.preferred_time,
            budget_eur: row.budget_eur,
            created_at: row.created_at,
            response_count: row.response_count ?? 0,
          } satisfies PublicInquiry,
        ]
      : [],
  );
}

const cachedInquiries = unstable_cache(loadInquiries, ["public-inquiries-v1"], {
  tags: ["inquiries"],
  revalidate: 60,
});

/** Open broadcast jobs. A municipality includes inquiries from its places. */
export function listPublicInquiries(filter?: {
  serviceId?: number;
  cityIds?: number[];
}) {
  const cityIds = [...(filter?.cityIds ?? [])].sort((a, b) => a - b);
  return cachedInquiries(filter?.serviceId ?? 0, cityIds.join(","));
}

const cachedKeys = unstable_cache(
  async () => {
    let rows;
    try {
      rows = await fetchAll(
        (from, to) =>
          publicDb
            .from("public_inquiries")
            .select("id, service_id, city_id, created_at")
            .order("id")
            .range(from, to),
        "public inquiry keys",
      );
    } catch (error) {
      if (boardMissing(error)) return [];
      throw error;
    }
    return rows.flatMap((row) =>
      row.service_id && row.city_id
        ? [
            {
              service_id: row.service_id,
              city_id: row.city_id,
              created_at: row.created_at,
            },
          ]
        : [],
    );
  },
  ["public-inquiry-keys-v1"],
  { tags: ["inquiries"], revalidate: 60 },
);

/** service/city pairs currently on the board, for facet links and the sitemap. */
export function listPublicInquiryKeys() {
  return cachedKeys();
}

/** The city itself, plus its places when it is a municipality. */
export async function boardCityIds(cityId: number) {
  const { cities } = await getTaxonomy();
  const city = cities.find((c) => c.id === cityId);
  if (!city || city.parent_city_id) return [cityId];
  return [
    city.id,
    ...cities.filter((c) => c.parent_city_id === city.id).map((c) => c.id),
  ];
}

/** Drop the cached board after a job is posted, answered, closed or moderated. */
export function revalidateJobBoard() {
  revalidateTag("inquiries", { expire: 0 });
  revalidatePath("/[locale]/poslovi", "page");
  revalidatePath("/[locale]/poslovi/[service]", "page");
  revalidatePath("/[locale]/poslovi/[service]/[city]", "page");
}
