import "server-only";
import Stripe from "stripe";
import { isLiveSecretKey, isSecretKey, paymentsConfigured } from "./keys.ts";

/**
 * Hosted Checkout does not load Stripe.js. The publishable key still has to
 * be present (pk_test_, or pk_live_ on production) before the buy button
 * is enabled.
 */
export function paymentsEnabled() {
  const secret = process.env.STRIPE_SECRET_KEY;
  if (secret && !isSecretKey(secret)) {
    console.error(
      isLiveSecretKey(secret)
        ? "Stripe live keys are ignored outside production."
        : "Stripe secret key is not a valid test or live key.",
    );
  }
  return paymentsConfigured({
    secret,
    webhook: process.env.STRIPE_WEBHOOK_SECRET,
    publishable: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
  });
}

export function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!isSecretKey(key)) return null;
  return new Stripe(key);
}
