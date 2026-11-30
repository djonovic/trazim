import "server-only";
import { getTranslations } from "next-intl/server";
import { isUsernameEmail } from "@trazim/shared";
import type { Locale } from "@/i18n/routing";
import { tr } from "@/lib/i18n-fields";
import { absoluteUrl } from "@/lib/seo/metadata";
import { getPathname } from "@/i18n/navigation";
import { countOverlappingSponsorships } from "@/lib/sponsorship-capacity";
import {
  placementFields,
  sponsorChargeCents,
  sponsorSlotLimit,
  sponsorshipWindow,
  type SponsorScope,
  type SponsorTerm,
} from "@/lib/sponsorship-pricing";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripe, paymentsEnabled } from "./config.ts";

type Result = { ok: true; url: string } | { ok: false; error: string };

function integrationIdentifier() {
  const alphabet = "abcdefghijklmnopqrstuvwxyz";
  let suffix = "";
  for (let i = 0; i < 8; i++) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `trazim_sponsor_${suffix}`;
}

/**
 * Hosted Checkout for one recurring placement. The webhook inserts the
 * sponsorship from the session metadata, whether the buyer is logged in or not.
 */
export async function createSponsorshipCheckoutSession(input: {
  businessId: string;
  scope: SponsorScope;
  serviceId: number | null;
  cityId: number | null;
  term: SponsorTerm;
  locale: Locale;
  customerEmail: string | null;
  successUrl: string;
  cancelUrl: string;
}): Promise<Result> {
  if (!paymentsEnabled()) return { ok: false, error: "payments_off" };
  const stripe = getStripe();
  if (!stripe) return { ok: false, error: "payments_off" };

  const fields = placementFields(input.scope, input.serviceId, input.cityId);
  if (!fields) return { ok: false, error: "placement" };

  const locale = input.locale;
  let serviceName: string | null = null;
  let cityName: string | null = null;
  const db = createAdminClient();
  if (fields.serviceId) {
    const { data: service } = await db
      .from("services")
      .select("name_me, name_en, name_ru")
      .eq("id", fields.serviceId)
      .maybeSingle();
    if (!service) return { ok: false, error: "placement" };
    serviceName = tr(service, "name", locale);
  }
  if (fields.cityId) {
    const { data: city } = await db
      .from("cities")
      .select("name_me, name_en, name_ru")
      .eq("id", fields.cityId)
      .maybeSingle();
    if (!city) return { ok: false, error: "placement" };
    cityName = tr(city, "name", locale);
  }

  const window = sponsorshipWindow(input.term);
  const taken = await countOverlappingSponsorships({
    scope: input.scope,
    serviceId: fields.serviceId,
    cityId: fields.cityId,
    startsAt: window.startsAt,
    endsAt: window.endsAt,
  });
  if (taken == null) return { ok: false, error: "generic" };
  if (taken >= sponsorSlotLimit(input.scope))
    return { ok: false, error: "full" };

  const held = await countOverlappingSponsorships({
    scope: input.scope,
    serviceId: fields.serviceId,
    cityId: fields.cityId,
    startsAt: window.startsAt,
    endsAt: window.endsAt,
    businessId: input.businessId,
  });
  if (held == null) return { ok: false, error: "generic" };
  if (held > 0) return { ok: false, error: "held" };

  const t = await getTranslations({ locale, namespace: "Sponsor" });
  const where = [t(`scopes.${input.scope}`), serviceName, cityName]
    .filter(Boolean)
    .join(" · ");
  const termsUrl = absoluteUrl(
    getPathname({ locale, href: "/uslovi-placanja" }),
  );
  const email =
    input.customerEmail && !isUsernameEmail(input.customerEmail)
      ? input.customerEmail
      : null;

  const metadata = {
    business_id: input.businessId,
    scope: input.scope,
    service_id: fields.serviceId ? String(fields.serviceId) : "",
    city_id: fields.cityId ? String(fields.cityId) : "",
    term: input.term,
  };

  try {
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      client_reference_id: input.businessId,
      ...(email ? { customer_email: email } : {}),
      metadata,
      subscription_data: { metadata },
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "eur",
            unit_amount: sponsorChargeCents(input.scope, input.term),
            recurring: {
              interval: input.term === "year" ? "year" : "month",
            },
            product_data: {
              name: t("checkoutName", {
                where,
                term: t(input.term === "year" ? "yearShort" : "monthShort"),
              }).slice(0, 250),
              description: t("checkoutDescription").slice(0, 500),
            },
          },
        },
      ],
      success_url: input.successUrl,
      cancel_url: input.cancelUrl,
      custom_text: {
        submit: {
          message: t("checkoutTerms", { url: termsUrl }).slice(0, 1200),
        },
      },
      integration_identifier: integrationIdentifier(),
    });
    if (!session.url) return { ok: false, error: "generic" };
    return { ok: true, url: session.url };
  } catch (e) {
    console.error(
      "checkout session failed",
      e instanceof Error ? e.message : "error",
    );
    return { ok: false, error: "generic" };
  }
}
