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
  stripe_subscription_id: string;
  stripe_customer_id: string;
};

export type FulfillmentPlan =
  | { action: "skip"; reason: string }
  | { action: "insert"; row: SponsorshipInsert }
  | { action: "extend"; subscriptionId: string; endsAt: string }
  | { action: "end"; subscriptionId: string };

const PAID_EVENTS = new Set([
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
]);

function parseId(raw: string): number | null | "bad" {
  if (raw === "") return null;
  if (!/^[1-9]\d{0,8}$/.test(raw)) return "bad";
  return Number(raw);
}

function stripeId(value: unknown): string | null {
  if (typeof value === "string" && value.length > 0) return value;
  if (
    value &&
    typeof value === "object" &&
    "id" in value &&
    typeof value.id === "string"
  ) {
    return value.id;
  }
  return null;
}

function blockedLive(id: string) {
  return id.includes("_live_") && !liveStripeKeysAllowed();
}

function placementFromMeta(metadata: Stripe.Metadata | null | undefined) {
  const parsed = metaSchema.safeParse(metadata ?? {});
  if (!parsed.success) return null;
  const serviceId = parseId(parsed.data.service_id);
  const cityId = parseId(parsed.data.city_id);
  if (serviceId === "bad" || cityId === "bad") return null;
  const fields = placementFields(parsed.data.scope, serviceId, cityId);
  if (!fields) return null;
  return { ...parsed.data, ...fields, term: parsed.data.term as SponsorTerm };
}

/** What the webhook should do with one signed Stripe event. No I/O. */
export function planFromStripeEvent(
  event: Stripe.Event,
  now = new Date(),
): FulfillmentPlan {
  const object = event.data.object;
  if (object.object === "checkout.session") {
    return planCheckout(event.type, object, now);
  }
  if (object.object === "invoice") return planInvoice(event.type, object);
  if (object.object === "subscription") {
    return planSubscription(event.type, object);
  }
  return { action: "skip", reason: "ignored" };
}

function planCheckout(
  type: string,
  session: Stripe.Checkout.Session,
  now: Date,
): FulfillmentPlan {
  if (type === "checkout.session.async_payment_failed") {
    return { action: "skip", reason: "failed" };
  }
  if (!PAID_EVENTS.has(type)) return { action: "skip", reason: "ignored" };
  if (!session.id.startsWith("cs_")) {
    return { action: "skip", reason: "session" };
  }
  const subscriptionId = stripeId(session.subscription);
  const customerId = stripeId(session.customer);
  if (
    blockedLive(session.id) ||
    (subscriptionId != null && blockedLive(subscriptionId)) ||
    (customerId != null && blockedLive(customerId))
  ) {
    return { action: "skip", reason: "live" };
  }
  if (session.payment_status !== "paid") {
    return { action: "skip", reason: "unpaid" };
  }
  if (session.mode !== "subscription") {
    return { action: "skip", reason: "mode" };
  }
  if (session.currency !== "eur") {
    return { action: "skip", reason: "currency" };
  }
  if (!subscriptionId?.startsWith("sub_")) {
    return { action: "skip", reason: "subscription" };
  }
  if (!customerId?.startsWith("cus_")) {
    return { action: "skip", reason: "customer" };
  }

  const placement = placementFromMeta(session.metadata);
  if (!placement) return { action: "skip", reason: "metadata" };
  if (
    session.amount_total !== sponsorChargeCents(placement.scope, placement.term)
  ) {
    return { action: "skip", reason: "amount" };
  }

  const window = sponsorshipWindow(placement.term, now);
  return {
    action: "insert",
    row: {
      business_id: placement.business_id,
      scope: placement.scope,
      service_id: placement.serviceId,
      city_id: placement.cityId,
      starts_at: window.startsAt,
      ends_at: window.endsAt,
      status: "active",
      payment_ref: session.id,
      stripe_subscription_id: subscriptionId,
      stripe_customer_id: customerId,
    },
  };
}

function planInvoice(type: string, invoice: Stripe.Invoice): FulfillmentPlan {
  if (type === "invoice.payment_failed") {
    return { action: "skip", reason: "failed" };
  }
  if (type !== "invoice.paid") return { action: "skip", reason: "ignored" };

  const details = invoice.parent?.subscription_details;
  const subscriptionId = stripeId(details?.subscription);
  if (!invoice.id.startsWith("in_")) {
    return { action: "skip", reason: "invoice" };
  }
  if (!subscriptionId?.startsWith("sub_")) {
    return { action: "skip", reason: "subscription" };
  }
  if (blockedLive(invoice.id) || blockedLive(subscriptionId)) {
    return { action: "skip", reason: "live" };
  }
  // The checkout session already opened the first period.
  if (invoice.billing_reason === "subscription_create") {
    return { action: "skip", reason: "initial" };
  }
  if (invoice.billing_reason !== "subscription_cycle") {
    return { action: "skip", reason: "ignored" };
  }
  if (invoice.currency !== "eur") {
    return { action: "skip", reason: "currency" };
  }
  if (invoice.status !== "paid") {
    return { action: "skip", reason: "unpaid" };
  }

  const placement = placementFromMeta(details?.metadata);
  if (!placement) return { action: "skip", reason: "metadata" };
  if (
    invoice.amount_paid !== sponsorChargeCents(placement.scope, placement.term)
  ) {
    return { action: "skip", reason: "amount" };
  }

  const ends = invoicePeriodEnd(invoice);
  if (!ends) return { action: "skip", reason: "period" };
  return { action: "extend", subscriptionId, endsAt: ends };
}

function invoicePeriodEnd(invoice: Stripe.Invoice): string | null {
  let end = 0;
  for (const line of invoice.lines?.data ?? []) {
    const value = line.period?.end;
    if (typeof value === "number" && value > end) end = value;
  }
  if (end < 1_000_000_000) return null;
  return new Date(end * 1000).toISOString();
}

function planSubscription(
  type: string,
  subscription: Stripe.Subscription,
): FulfillmentPlan {
  if (type !== "customer.subscription.deleted") {
    return { action: "skip", reason: "ignored" };
  }
  if (!subscription.id.startsWith("sub_")) {
    return { action: "skip", reason: "subscription" };
  }
  if (blockedLive(subscription.id)) {
    return { action: "skip", reason: "live" };
  }
  return { action: "end", subscriptionId: subscription.id };
}
