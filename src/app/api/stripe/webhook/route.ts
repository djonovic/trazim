import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { planFromStripeEvent } from "@/lib/stripe/sponsorship-event";
import { getStripe } from "@/lib/stripe/config";
import { isWebhookSecret } from "@/lib/stripe/keys";
import { createAdminClient } from "@/lib/supabase/admin";

const QUIET = new Set(["ignored", "unpaid", "failed", "initial"]);

function fresh() {
  try {
    revalidateTag("sponsorships", { expire: 0 });
    revalidateTag("businesses", { expire: 0 });
  } catch (e) {
    console.error(
      "sponsorship revalidate failed",
      e instanceof Error ? e.message : "error",
    );
  }
}

/** Stripe signs the body. The return page never activates a sponsorship. */
export async function POST(request: Request) {
  const stripe = getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !isWebhookSecret(secret)) {
    return NextResponse.json({ error: "payments_off" }, { status: 503 });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "signature" }, { status: 400 });
  }

  let event;
  try {
    event = stripe.webhooks.constructEvent(
      await request.text(),
      signature,
      secret,
    );
  } catch {
    return NextResponse.json({ error: "signature" }, { status: 400 });
  }

  const plan = planFromStripeEvent(event);
  if (plan.action === "skip") {
    if (!QUIET.has(plan.reason)) {
      console.error("sponsorship webhook skipped", plan.reason);
    }
    return NextResponse.json({ received: true });
  }

  const db = createAdminClient();
  if (plan.action === "insert") {
    const { error } = await db.from("sponsorships").insert(plan.row);
    if (error) {
      // 23505: this checkout session already activated a row (Stripe retry).
      if (error.code === "23505") {
        return NextResponse.json({ received: true });
      }
      if (error.code === "23503") {
        console.error("sponsorship webhook missing target", error.message);
        return NextResponse.json({ received: true });
      }
      console.error("sponsorship webhook failed", error.message);
      return NextResponse.json({ error: "insert" }, { status: 500 });
    }
    fresh();
    return NextResponse.json({ received: true });
  }

  if (plan.action === "extend") {
    const { data, error } = await db
      .from("sponsorships")
      .update({ ends_at: plan.endsAt })
      .eq("stripe_subscription_id", plan.subscriptionId)
      .select("id");
    if (error) {
      console.error("sponsorship renewal failed", error.message);
      return NextResponse.json({ error: "extend" }, { status: 500 });
    }
    // Checkout may not have landed yet. A 500 makes Stripe retry.
    if (!data?.length) {
      console.error("sponsorship renewal has no row", plan.subscriptionId);
      return NextResponse.json({ error: "extend" }, { status: 500 });
    }
    fresh();
    return NextResponse.json({ received: true });
  }

  const { error } = await db
    .from("sponsorships")
    .update({ status: "cancelled" })
    .eq("stripe_subscription_id", plan.subscriptionId);
  if (error) {
    console.error("sponsorship cancel failed", error.message);
    return NextResponse.json({ error: "end" }, { status: 500 });
  }
  fresh();
  return NextResponse.json({ received: true });
}
