import "server-only";
import Stripe from "stripe";
import { isTestSecretKey, paymentsConfigured } from "./keys.ts";

/**
 * Hosted Checkout does not load Stripe.js. The publishable key still has to
 * be present and a test key before the buy button is enabled.
 */
export function paymentsEnabled() {
  const secret = process.env.STRIPE_SECRET_KEY;
  if (secret && !isTestSecretKey(secret)) {
    console.error("Stripe live keys are ignored. Set a test-mode key.");
  }
  return paymentsConfigured({
    secret,
    webhook: process.env.STRIPE_WEBHOOK_SECRET,
    publishable: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
  });
}

export function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!isTestSecretKey(key)) return null;
  return new Stripe(key);
}
