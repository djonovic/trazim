import "server-only";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { getPathname } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { siteUrl } from "@/lib/env";
import { createSponsorshipCheckoutSession } from "@/lib/stripe/sponsorship-checkout";
import type { SponsorScope, SponsorTerm } from "@/lib/sponsorship-pricing";
import { createAdminClient } from "@/lib/supabase/admin";

export const PAYMENT_SCOPES = ["home", "service", "city"] as const;
export type PaymentScope = (typeof PAYMENT_SCOPES)[number];

const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;

export function paymentLinkUrl(token: string) {
  return `${siteUrl.replace(/\/$/, "")}/plati/${token}`;
}

function newToken() {
  return randomBytes(32).toString("base64url");
}

type LinkResult =
  { ok: true; url: string; token: string } | { ok: false; error: string };

/**
 * Unguessable URL that opens Checkout for this business. Reuses the latest
 * link for the same placement so copying twice doesn't mint a new token.
 */
export async function ensurePaymentLink(input: {
  businessId: string;
  scope: PaymentScope;
  term: SponsorTerm;
  createdBy: string;
}): Promise<LinkResult> {
  const db = createAdminClient();
  const { data: business, error } = await db
    .from("businesses")
    .select("id, status, city_id, business_services(service_id, is_primary)")
    .eq("id", input.businessId)
    .maybeSingle();
  if (error || !business) return { ok: false, error: "generic" };
  if (business.status !== "active") return { ok: false, error: "not_active" };

  const primary =
    business.business_services.find((s) => s.is_primary) ??
    business.business_services[0];
  if (input.scope === "service" && !primary)
    return { ok: false, error: "service" };

  const serviceId = input.scope === "service" ? primary!.service_id : null;
  const cityId = input.scope === "city" ? business.city_id : null;

  let existing = db
    .from("payment_links")
    .select("token")
    .eq("business_id", business.id)
    .eq("scope", input.scope)
    .eq("term", input.term)
    .order("created_at", { ascending: false })
    .limit(1);
  existing = serviceId
    ? existing.eq("service_id", serviceId)
    : existing.is("service_id", null);
  existing = cityId
    ? existing.eq("city_id", cityId)
    : existing.is("city_id", null);
  const { data: prior } = await existing.maybeSingle();
  if (prior && TOKEN_RE.test(prior.token)) {
    return { ok: true, token: prior.token, url: paymentLinkUrl(prior.token) };
  }

  const token = newToken();
  const { error: insertError } = await db.from("payment_links").insert({
    token,
    business_id: business.id,
    scope: input.scope,
    term: input.term,
    service_id: serviceId,
    city_id: cityId,
    created_by: input.createdBy,
  });
  if (insertError) {
    console.error("payment link insert failed", insertError.message);
    return { ok: false, error: "generic" };
  }
  return { ok: true, token, url: paymentLinkUrl(token) };
}

const scopeSchema = z.enum(PAYMENT_SCOPES);
const termSchema = z.enum(["month", "year"]);

/** Public /plati/<token> page. Same Checkout metadata as an in-panel purchase. */
export async function checkoutForPaymentToken(
  token: string,
  locale: Locale,
): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  if (!TOKEN_RE.test(token)) return { ok: false, error: "missing" };
  const db = createAdminClient();
  const { data: link } = await db
    .from("payment_links")
    .select("business_id, scope, term, service_id, city_id")
    .eq("token", token)
    .maybeSingle();
  if (!link) return { ok: false, error: "missing" };

  const scope = scopeSchema.safeParse(link.scope);
  const term = termSchema.safeParse(link.term);
  if (!scope.success || !term.success) return { ok: false, error: "generic" };

  const { data: business } = await db
    .from("businesses")
    .select(
      "id, status, city_id, business_services(service_id), business_cities(city_id)",
    )
    .eq("id", link.business_id)
    .maybeSingle();
  if (!business) return { ok: false, error: "missing" };
  if (business.status !== "active") return { ok: false, error: "not_active" };

  const serviceIds = new Set(
    business.business_services.map((s) => s.service_id),
  );
  const cityIds = new Set(business.business_cities.map((c) => c.city_id));
  if (link.service_id && !serviceIds.has(link.service_id))
    return { ok: false, error: "placement" };
  if (link.city_id && !cityIds.has(link.city_id))
    return { ok: false, error: "placement" };

  const origin = siteUrl.replace(/\/$/, "");
  const thanks = getPathname({ locale, href: "/plati/hvala" });
  const back = getPathname({
    locale,
    href: { pathname: "/plati/[token]", params: { token } },
  });
  return createSponsorshipCheckoutSession({
    businessId: business.id,
    scope: scope.data as SponsorScope,
    serviceId: link.service_id,
    cityId: link.city_id,
    term: term.data as SponsorTerm,
    locale,
    customerEmail: null,
    successUrl: `${origin}${thanks}`,
    cancelUrl: `${origin}${back}?otkazano=1`,
  });
}
