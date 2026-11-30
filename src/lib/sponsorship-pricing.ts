import { SPONSOR_PRICES, SPONSOR_SLOTS, SPONSOR_YEAR_MONTHS } from "./site.ts";

export const SPONSOR_SCOPES = [
  "home",
  "service",
  "city",
  "service_city",
] as const;
export type SponsorScope = (typeof SPONSOR_SCOPES)[number];

export const SPONSOR_TERMS = ["month", "year"] as const;
export type SponsorTerm = (typeof SPONSOR_TERMS)[number];

export function monthlySponsorEur(scope: SponsorScope) {
  return scope === "home" ? SPONSOR_PRICES.home : SPONSOR_PRICES.other;
}

/** EUR cents for one billing period. A year is interval `year` at SPONSOR_YEAR_MONTHS times the monthly price. */
export function sponsorChargeCents(scope: SponsorScope, term: SponsorTerm) {
  const monthly = monthlySponsorEur(scope);
  const eur = term === "year" ? monthly * SPONSOR_YEAR_MONTHS : monthly;
  return eur * 100;
}

export function sponsorSlotLimit(scope: SponsorScope) {
  return scope === "home" ? SPONSOR_SLOTS.home : SPONSOR_SLOTS.page;
}

/** Null when the scope doesn't match which of service and city are set. */
export function placementFields(
  scope: SponsorScope,
  serviceId: number | null,
  cityId: number | null,
) {
  const needsService = scope === "service" || scope === "service_city";
  const needsCity = scope === "city" || scope === "service_city";
  if (needsService !== (serviceId != null)) return null;
  if (needsCity !== (cityId != null)) return null;
  return {
    serviceId: needsService ? serviceId : null,
    cityId: needsCity ? cityId : null,
  };
}

export type SponsorshipPhase =
  "active" | "upcoming" | "paused" | "past" | "cancelled";

/** Where a sponsorship sits relative to `now` (defaults to the current time). */
export function sponsorshipPhase(
  row: { status: string; startsAt: string; endsAt: string },
  now = Date.now(),
): SponsorshipPhase {
  if (row.status === "cancelled") return "cancelled";
  if (row.status === "expired" || new Date(row.endsAt).getTime() < now) {
    return "past";
  }
  if (row.status === "paused") return "paused";
  if (new Date(row.startsAt).getTime() > now) return "upcoming";
  return "active";
}

/** Placement window starting at `now`. A year lasts 12 calendar months. */
export function sponsorshipWindow(term: SponsorTerm, now = new Date()) {
  const ends = new Date(now.getTime());
  ends.setUTCMonth(ends.getUTCMonth() + (term === "year" ? 12 : 1));
  return { startsAt: now.toISOString(), endsAt: ends.toISOString() };
}
