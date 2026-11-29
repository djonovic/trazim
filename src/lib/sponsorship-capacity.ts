import "server-only";
import type { SponsorScope } from "@/lib/sponsorship-pricing";
import { createAdminClient } from "@/lib/supabase/admin";

/** Active or paused sponsorships whose period overlaps the given window. */
export async function countOverlappingSponsorships(input: {
  scope: SponsorScope;
  serviceId: number | null;
  cityId: number | null;
  startsAt: string;
  endsAt: string;
  businessId?: string;
}): Promise<number | null> {
  try {
    let query = createAdminClient()
      .from("sponsorships")
      .select("id", { count: "exact", head: true })
      .eq("scope", input.scope)
      .in("status", ["active", "paused"])
      .lte("starts_at", input.endsAt)
      .gte("ends_at", input.startsAt);
    query = input.serviceId
      ? query.eq("service_id", input.serviceId)
      : query.is("service_id", null);
    query = input.cityId
      ? query.eq("city_id", input.cityId)
      : query.is("city_id", null);
    if (input.businessId) query = query.eq("business_id", input.businessId);
    const { count, error } = await query;
    if (error) {
      console.error("sponsorship count failed", error.message);
      return null;
    }
    return count ?? 0;
  } catch (e) {
    console.error(
      "sponsorship count failed",
      e instanceof Error ? e.message : "error",
    );
    return null;
  }
}
