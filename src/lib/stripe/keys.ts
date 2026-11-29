/**
 * Test keys work everywhere. Live keys (sk_live_, rk_live_, pk_live_) are
 * accepted only on Vercel production. Preview sets NODE_ENV=production, so
 * the guard is VERCEL_ENV. Dev and local stay on test keys.
 */

export function liveStripeKeysAllowed() {
  return process.env.VERCEL_ENV === "production";
}

export function isLiveSecretKey(key: string | undefined): boolean {
  return !!key && (key.startsWith("sk_live_") || key.startsWith("rk_live_"));
}

export function isSecretKey(key: string | undefined): key is string {
  if (!key || key.includes("_live_")) {
    return isLiveSecretKey(key) && liveStripeKeysAllowed();
  }
  // rkcs_test_ is the restricted key from `stripe sandboxes create`.
  return (
    key.startsWith("sk_test_") ||
    key.startsWith("rk_test_") ||
    key.startsWith("rkcs_test_")
  );
}

export function isPublishableKey(key: string | undefined): key is string {
  if (!key) return false;
  if (key.startsWith("pk_live_")) return liveStripeKeysAllowed();
  return key.startsWith("pk_test_") && !key.includes("_live_");
}

/** Signing secrets are whsec_ in both test and live mode. */
export function isWebhookSecret(key: string | undefined): key is string {
  return !!key && key.startsWith("whsec_");
}

export function paymentsConfigured(env: {
  secret?: string;
  webhook?: string;
  publishable?: string;
}) {
  return (
    isSecretKey(env.secret) &&
    isWebhookSecret(env.webhook) &&
    isPublishableKey(env.publishable)
  );
}
