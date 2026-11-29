/** Test-mode keys only. Live keys are rejected so a mis-set env cannot charge. */

export function isTestSecretKey(key: string | undefined): key is string {
  if (!key || key.includes("_live_")) return false;
  // rkcs_test_ is the restricted key from `stripe sandboxes create`.
  return (
    key.startsWith("sk_test_") ||
    key.startsWith("rk_test_") ||
    key.startsWith("rkcs_test_")
  );
}

export function isTestPublishableKey(key: string | undefined): key is string {
  return !!key && key.startsWith("pk_test_");
}

export function isTestWebhookSecret(key: string | undefined): key is string {
  return !!key && key.startsWith("whsec_");
}

export function paymentsConfigured(env: {
  secret?: string;
  webhook?: string;
  publishable?: string;
}) {
  return (
    isTestSecretKey(env.secret) &&
    isTestWebhookSecret(env.webhook) &&
    isTestPublishableKey(env.publishable)
  );
}
