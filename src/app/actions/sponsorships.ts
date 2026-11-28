"use server";

import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { getPathname } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { tr } from "@/lib/i18n-fields";
import { absoluteUrl } from "@/lib/seo/metadata";
import { siteUrl } from "@/lib/env";
import { countOverlappingSponsorships } from "@/lib/sponsorship-capacity";
import {
  placementFields,
  sponsorChargeCents,
  sponsorSlotLimit,
  sponsorshipWindow,
  SPONSOR_SCOPES,
  SPONSOR_TERMS,
} from "@/lib/sponsorship-pricing";
import { getStripe, paymentsEnabled } from "@/lib/stripe/config";
import { createClient } from "@/lib/supabase/server";

type Result = { ok: true; url: string } | { ok: false; error: string };
const fail = (error: string): Result => ({ ok: false, error });

const schema = z.object({
  businessId: z.uuid(),
  scope: z.enum(SPONSOR_SCOPES),
  serviceId: z.number().int().positive().nullable(),
  cityId: z.number().int().positive().nullable(),
  term: z.enum(SPONSOR_TERMS),
  locale: z.enum(["sr-Latn-ME", "en", "ru"]),
});

function integrationIdentifier() {
  const alphabet = "abcdefghijklmnopqrstuvwxyz";
  let suffix = "";
  for (let i = 0; i < 8; i++) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `trazim_sponsor_${suffix}`;
}

/** Stripe Checkout for one sponsored placement. The webhook writes the row. */
export async function startSponsorshipCheckout(
  input: unknown,
): Promise<Result> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return fail("placement");
  if (!paymentsEnabled()) return fail("payments_off");
  const stripe = getStripe();
  if (!stripe) return fail("payments_off");

  const v = parsed.data;
  const fields = placementFields(v.scope, v.serviceId, v.cityId);
  if (!fields) return fail("placement");

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return fail("auth");

  const { data: business } = await supabase
    .from("businesses")
    .select(
      "id, name, status, business_services(service_id), business_cities(city_id)",
    )
    .eq("id", v.businessId)
    .eq("owner_id", auth.user.id)
    .maybeSingle();
  if (!business) return fail("auth");
  if (business.status !== "active") return fail("not_active");

  const serviceIds = new Set(
    business.business_services.map((s) => s.service_id),
  );
  const cityIds = new Set(business.business_cities.map((c) => c.city_id));
  if (fields.serviceId && !serviceIds.has(fields.serviceId))
    return fail("placement");
  if (fields.cityId && !cityIds.has(fields.cityId)) return fail("placement");

  const locale = v.locale as Locale;
  let serviceName: string | null = null;
  let cityName: string | null = null;
  if (fields.serviceId) {
    const { data: service } = await supabase
      .from("services")
      .select("name_me, name_en, name_ru")
      .eq("id", fields.serviceId)
      .maybeSingle();
    if (!service) return fail("placement");
    serviceName = tr(service, "name", locale);
  }
  if (fields.cityId) {
    const { data: city } = await supabase
      .from("cities")
      .select("name_me, name_en, name_ru")
      .eq("id", fields.cityId)
      .maybeSingle();
    if (!city) return fail("placement");
    cityName = tr(city, "name", locale);
  }

  const window = sponsorshipWindow(v.term);
  const taken = await countOverlappingSponsorships({
    scope: v.scope,
    serviceId: fields.serviceId,
    cityId: fields.cityId,
    startsAt: window.startsAt,
    endsAt: window.endsAt,
  });
  if (taken == null) return fail("generic");
  if (taken >= sponsorSlotLimit(v.scope)) return fail("full");

  const held = await countOverlappingSponsorships({
    scope: v.scope,
    serviceId: fields.serviceId,
    cityId: fields.cityId,
    startsAt: window.startsAt,
    endsAt: window.endsAt,
    businessId: business.id,
  });
  if (held == null) return fail("generic");
  if (held > 0) return fail("held");

  const t = await getTranslations({ locale, namespace: "Sponsor" });
  const where = [t(`scopes.${v.scope}`), serviceName, cityName]
    .filter(Boolean)
    .join(" · ");
  const panel = getPathname({ locale, href: "/panel" });
  const origin = siteUrl.replace(/\/$/, "");
  const termsUrl = absoluteUrl(
    getPathname({ locale, href: "/uslovi-placanja" }),
  );

  try {
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      client_reference_id: business.id,
      ...(auth.user.email ? { customer_email: auth.user.email } : {}),
      metadata: {
        business_id: business.id,
        scope: v.scope,
        service_id: fields.serviceId ? String(fields.serviceId) : "",
        city_id: fields.cityId ? String(fields.cityId) : "",
        term: v.term,
      },
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "eur",
            unit_amount: sponsorChargeCents(v.scope, v.term),
            product_data: {
              name: t("checkoutName", {
                where,
                term: t(v.term === "year" ? "yearShort" : "monthShort"),
              }).slice(0, 250),
              description: t("checkoutDescription").slice(0, 500),
            },
          },
        },
      ],
      success_url: `${origin}${panel}?sponsorship=paid`,
      cancel_url: `${origin}${panel}?sponsorship=cancelled`,
      custom_text: {
        submit: {
          message: t("checkoutTerms", { url: termsUrl }).slice(0, 1200),
        },
      },
      integration_identifier: integrationIdentifier(),
    });
    if (!session.url) return fail("generic");
    return { ok: true, url: session.url };
  } catch (e) {
    console.error(
      "checkout session failed",
      e instanceof Error ? e.message : "error",
    );
    return fail("generic");
  }
}
