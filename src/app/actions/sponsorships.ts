"use server";

import { revalidateTag } from "next/cache";
import { z } from "zod";
import { getPathname } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { siteUrl } from "@/lib/env";
import {
  placementFields,
  SPONSOR_SCOPES,
  SPONSOR_TERMS,
} from "@/lib/sponsorship-pricing";
import { getStripe } from "@/lib/stripe/config";
import { createSponsorshipCheckoutSession } from "@/lib/stripe/sponsorship-checkout";
import { createAdminClient } from "@/lib/supabase/admin";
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

/** Stripe Checkout for one sponsored subscription. The webhook writes the row. */
export async function startSponsorshipCheckout(
  input: unknown,
): Promise<Result> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return fail("placement");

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
  const panel = getPathname({ locale, href: "/panel" });
  const origin = siteUrl.replace(/\/$/, "");
  return createSponsorshipCheckoutSession({
    businessId: business.id,
    scope: v.scope,
    serviceId: fields.serviceId,
    cityId: fields.cityId,
    term: v.term,
    locale,
    customerEmail: auth.user.email ?? null,
    successUrl: `${origin}${panel}?sponsorship=paid`,
    cancelUrl: `${origin}${panel}?sponsorship=cancelled`,
  });
}

type CancelResult = { ok: true } | { ok: false; error: string };

/**
 * Stop the next charge. The placement stays until the period already paid
 * for ends; Stripe then sends customer.subscription.deleted.
 */
export async function cancelSponsorshipSubscription(
  id: string,
): Promise<CancelResult> {
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "auth" };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, error: "auth" };

  const { data: row } = await supabase
    .from("sponsorships")
    .select("id, stripe_subscription_id, cancel_at_period_end, status")
    .eq("id", id)
    .maybeSingle();
  if (!row?.stripe_subscription_id) return { ok: false, error: "auth" };
  if (row.cancel_at_period_end || row.status === "cancelled") {
    return { ok: true };
  }

  const stripe = getStripe();
  if (!stripe) return { ok: false, error: "payments_off" };

  try {
    await stripe.subscriptions.update(row.stripe_subscription_id, {
      cancel_at_period_end: true,
    });
  } catch (e) {
    console.error(
      "sponsorship cancel failed",
      e instanceof Error ? e.message : "error",
    );
    return { ok: false, error: "generic" };
  }

  const { error } = await createAdminClient()
    .from("sponsorships")
    .update({ cancel_at_period_end: true })
    .eq("id", row.id);
  if (error) {
    console.error("sponsorship cancel flag failed", error.message);
    return { ok: false, error: "generic" };
  }

  try {
    revalidateTag("sponsorships", { expire: 0 });
    revalidateTag("businesses", { expire: 0 });
  } catch (e) {
    console.error(
      "sponsorship revalidate failed",
      e instanceof Error ? e.message : "error",
    );
  }
  return { ok: true };
}
