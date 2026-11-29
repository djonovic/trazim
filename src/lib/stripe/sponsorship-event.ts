import type Stripe from "stripe";
import { z } from "zod";
import { liveStripeKeysAllowed } from "./keys.ts";
import {
  placementFields,
  sponsorChargeCents,
  sponsorshipWindow,
  SPONSOR_SCOPES,
  SPONSOR_TERMS,
  type SponsorScope,
  type SponsorTerm,
} from "../sponsorship-pricing.ts";

const metaSchema = z.object({
  business_id: z.uuid(),
  scope: z.enum(SPONSOR_SCOPES),
  service_id: z.string().max(12).optional().default(""),
  city_id: z.string().max(12).optional().default(""),
  term: z.enum(SPONSOR_TERMS),
});

export type SponsorshipInsert = {
  business_id: string;
  scope: SponsorScope;
  service_id: number | null;
  city_id: number | null;
  starts_at: string;
  ends_at: string;
  status: "active";
  payment_ref: string;
};

export type FulfillmentPlan =
  | { action: "skip"; reason: string }
  | { action: "insert"; row: SponsorshipInsert };

const PAID_EVENTS = new Set([
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
]);

function parseId(raw: string): number | null | "bad" {
  if (raw === "") return null;
  if (!/^[1-9]\d{0,8}$/.test(raw)) return "bad";
  return Number(raw);
}

/** What the webhook should do with one signed Stripe event. No I/O. */
export function planFromStripeEvent(
  event: Stripe.Event,
  now = new Date(),
): FulfillmentPlan {
  if (event.data.object.object !== "checkout.session") {
    return { action: "skip", reason: "ignored" };
  }
  const session = event.data.object;
  if (event.type === "checkout.session.async_payment_failed") {
    return { action: "skip", reason: "failed" };
  }
  if (!PAID_EVENTS.has(event.type)) {
    return { action: "skip", reason: "ignored" };
  }
  // Preview, dev, and local ignore live sessions even if a live event is signed.
  if (session.id.includes("_live_") && !liveStripeKeysAllowed()) {
    return { action: "skip", reason: "live" };
  }
  if (!session.id.startsWith("cs_")) {
    return { action: "skip", reason: "session" };
  }
  if (session.payment_status !== "paid") {
    return { action: "skip", reason: "unpaid" };
  }
  if (session.mode !== "payment") {
    return { action: "skip", reason: "mode" };
  }
  if (session.currency !== "eur") {
    return { action: "skip", reason: "currency" };
  }

  const parsed = metaSchema.safeParse(session.metadata ?? {});
  if (!parsed.success) return { action: "skip", reason: "metadata" };

  const serviceId = parseId(parsed.data.service_id);
  const cityId = parseId(parsed.data.city_id);
  if (serviceId === "bad" || cityId === "bad") {
    return { action: "skip", reason: "metadata" };
  }
  const fields = placementFields(parsed.data.scope, serviceId, cityId);
  if (!fields) return { action: "skip", reason: "metadata" };

  const term: SponsorTerm = parsed.data.term;
  if (session.amount_total !== sponsorChargeCents(parsed.data.scope, term)) {
    return { action: "skip", reason: "amount" };
  }

  const window = sponsorshipWindow(term, now);
  return {
    action: "insert",
    row: {
      business_id: parsed.data.business_id,
      scope: parsed.data.scope,
      service_id: fields.serviceId,
      city_id: fields.cityId,
      starts_at: window.startsAt,
      ends_at: window.endsAt,
      status: "active",
      payment_ref: session.id,
    },
  };
}
