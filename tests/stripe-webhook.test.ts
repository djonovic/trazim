// Signed Stripe test payloads for the sponsorship webhook planner.
// Run: pnpm test:stripe

import assert from "node:assert/strict";
import Stripe from "stripe";
import { SPONSOR_PRICES, SPONSOR_YEAR_MONTHS } from "../src/lib/site.ts";
import { sponsorChargeCents } from "../src/lib/sponsorship-pricing.ts";
import {
  planFromStripeEvent,
  type FulfillmentPlan,
} from "../src/lib/stripe/sponsorship-event.ts";
import { paymentsConfigured } from "../src/lib/stripe/keys.ts";

const stripe = new Stripe("sk_test_unit_only");
const secret = "whsec_test_secret";
const businessId = "11111111-1111-4111-8111-111111111111";
const now = new Date("2026-03-15T10:00:00.000Z");

function session(overrides: Record<string, unknown> = {}) {
  return {
    id: "cs_test_abc123",
    object: "checkout.session",
    mode: "subscription",
    payment_status: "paid",
    currency: "eur",
    amount_total: sponsorChargeCents("service_city", "month"),
    subscription: "sub_test_abc",
    customer: "cus_test_abc",
    metadata: {
      business_id: businessId,
      scope: "service_city",
      service_id: "12",
      city_id: "3",
      term: "month",
    },
    ...overrides,
  };
}

function invoice(overrides: Record<string, unknown> = {}) {
  return {
    id: "in_test_renew",
    object: "invoice",
    status: "paid",
    currency: "eur",
    amount_paid: sponsorChargeCents("service_city", "month"),
    billing_reason: "subscription_cycle",
    parent: {
      type: "subscription_details",
      subscription_details: {
        subscription: "sub_test_abc",
        metadata: {
          business_id: businessId,
          scope: "service_city",
          service_id: "12",
          city_id: "3",
          term: "month",
        },
      },
    },
    lines: {
      data: [
        {
          period: {
            end: Date.parse("2026-05-15T10:00:00.000Z") / 1000,
          },
        },
      ],
    },
    ...overrides,
  };
}

function payload(type: string, object: object) {
  return JSON.stringify({
    id: "evt_test_1",
    object: "event",
    type,
    data: { object },
  });
}

function signed(type: string, object: object, timestamp?: number) {
  const body = payload(type, object);
  const header = stripe.webhooks.generateTestHeaderString({
    payload: body,
    secret,
    ...(timestamp ? { timestamp } : {}),
  });
  return stripe.webhooks.constructEvent(body, header, secret);
}

let failures = 0;
const check = (name: string, ok: boolean, extra = "") => {
  console.log(`${ok ? "✓" : "✗"} ${name}${extra ? " — " + extra : ""}`);
  if (!ok) failures++;
};

function withEnv(values: Record<string, string | undefined>, run: () => void) {
  const previous = new Map<string, string | undefined>();
  for (const key of Object.keys(values)) {
    previous.set(key, process.env[key]);
    const value = values[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  try {
    run();
  } finally {
    for (const [key, value] of previous) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

function outcome(plan: FulfillmentPlan) {
  return plan.action === "skip" ? plan.reason : "insert";
}

check(
  "year costs SPONSOR_YEAR_MONTHS times the monthly price",
  sponsorChargeCents("home", "year") ===
    SPONSOR_PRICES.home * SPONSOR_YEAR_MONTHS * 100 &&
    sponsorChargeCents("service", "month") === SPONSOR_PRICES.other * 100,
);

const liveKeys = {
  secret: "sk_live_x",
  webhook: "whsec_x",
  publishable: "pk_live_x",
};

withEnv({ VERCEL_ENV: undefined }, () => {
  check(
    "live and incomplete keys keep payments off",
    paymentsConfigured({
      secret: "sk_test_x",
      webhook: "whsec_x",
      publishable: "pk_test_x",
    }) &&
      !paymentsConfigured({ ...liveKeys, publishable: "pk_test_x" }) &&
      !paymentsConfigured({ ...liveKeys, secret: "rk_live_x" }) &&
      !paymentsConfigured({
        secret: "sk_test_x",
        webhook: "whsec_x",
        publishable: "pk_live_x",
      }) &&
      !paymentsConfigured({ secret: "sk_test_x", webhook: "whsec_x" }) &&
      paymentsConfigured({
        secret: "rkcs_test_x",
        webhook: "whsec_x",
        publishable: "pk_test_x",
      }) &&
      paymentsConfigured({
        secret: "rk_test_x",
        webhook: "whsec_x",
        publishable: "pk_test_x",
      }),
  );
});

for (const vercelEnv of ["preview", "development"]) {
  withEnv({ VERCEL_ENV: vercelEnv, NODE_ENV: "production" }, () => {
    check(
      `${vercelEnv} rejects live keys even when NODE_ENV is production`,
      !paymentsConfigured(liveKeys) &&
        !paymentsConfigured({ ...liveKeys, secret: "rk_live_x" }),
    );
  });
}

withEnv({ VERCEL_ENV: "production" }, () => {
  check(
    "production accepts sk_live_ and rk_live_ with pk_live_",
    paymentsConfigured(liveKeys) &&
      paymentsConfigured({ ...liveKeys, secret: "rk_live_x" }) &&
      paymentsConfigured({
        secret: "sk_test_x",
        webhook: "whsec_x",
        publishable: "pk_test_x",
      }) &&
      !paymentsConfigured({ secret: "sk_live_x", webhook: "whsec_x" }),
  );
});

let badSignature = false;
try {
  const body = payload("checkout.session.completed", session());
  stripe.webhooks.constructEvent(body, "t=1,v1=deadbeef", secret);
} catch {
  badSignature = true;
}
check("bad signature is rejected", badSignature);

let stale = false;
try {
  signed(
    "checkout.session.completed",
    session(),
    Math.floor(Date.now() / 1000) - 60 * 60,
  );
} catch {
  stale = true;
}
check("stale signature is rejected", stale);

const paid = planFromStripeEvent(
  signed("checkout.session.completed", session()),
  now,
);
check(
  "paid month activates a service + city sponsorship",
  paid.action === "insert" &&
    paid.row.business_id === businessId &&
    paid.row.scope === "service_city" &&
    paid.row.service_id === 12 &&
    paid.row.city_id === 3 &&
    paid.row.payment_ref === "cs_test_abc123" &&
    paid.row.stripe_subscription_id === "sub_test_abc" &&
    paid.row.stripe_customer_id === "cus_test_abc" &&
    paid.row.status === "active" &&
    paid.row.ends_at === "2026-04-15T10:00:00.000Z",
);

const year = planFromStripeEvent(
  signed(
    "checkout.session.completed",
    session({
      id: "cs_test_year",
      amount_total: sponsorChargeCents("home", "year"),
      metadata: {
        business_id: businessId,
        scope: "home",
        service_id: "",
        city_id: "",
        term: "year",
      },
    }),
  ),
  now,
);
check(
  "yearly subscription is 12 months at the home price",
  year.action === "insert" &&
    year.row.scope === "home" &&
    year.row.service_id === null &&
    year.row.city_id === null &&
    year.row.ends_at === "2027-03-15T10:00:00.000Z",
);

const again = planFromStripeEvent(
  signed("checkout.session.completed", session()),
  now,
);
check(
  "the same signed event plans the same row",
  paid.action === "insert" &&
    again.action === "insert" &&
    again.row.payment_ref === paid.row.payment_ref,
);

check(
  "async success activates too",
  planFromStripeEvent(
    signed("checkout.session.async_payment_succeeded", session()),
    now,
  ).action === "insert",
);

check(
  "unpaid completed event does not activate",
  outcome(
    planFromStripeEvent(
      signed(
        "checkout.session.completed",
        session({ payment_status: "unpaid" }),
      ),
      now,
    ),
  ) === "unpaid",
);

check(
  "failed async payment does not activate",
  outcome(
    planFromStripeEvent(
      signed("checkout.session.async_payment_failed", session()),
      now,
    ),
  ) === "failed",
);

check(
  "wrong amount does not activate",
  outcome(
    planFromStripeEvent(
      signed("checkout.session.completed", session({ amount_total: 100 })),
      now,
    ),
  ) === "amount",
);

check(
  "non-euro currency does not activate",
  outcome(
    planFromStripeEvent(
      signed("checkout.session.completed", session({ currency: "usd" })),
      now,
    ),
  ) === "currency",
);

check(
  "home scope with a service id does not activate",
  outcome(
    planFromStripeEvent(
      signed(
        "checkout.session.completed",
        session({
          amount_total: sponsorChargeCents("home", "month"),
          metadata: {
            business_id: businessId,
            scope: "home",
            service_id: "12",
            city_id: "",
            term: "month",
          },
        }),
      ),
      now,
    ),
  ) === "metadata",
);

withEnv({ VERCEL_ENV: undefined }, () => {
  check(
    "a live-mode session id does not activate outside production",
    outcome(
      planFromStripeEvent(
        signed("checkout.session.completed", session({ id: "cs_live_abc" })),
        now,
      ),
    ) === "live",
  );
});

withEnv({ VERCEL_ENV: "preview", NODE_ENV: "production" }, () => {
  check(
    "a live-mode session id does not activate on preview",
    outcome(
      planFromStripeEvent(
        signed("checkout.session.completed", session({ id: "cs_live_abc" })),
        now,
      ),
    ) === "live",
  );
});

withEnv({ VERCEL_ENV: "production" }, () => {
  const live = planFromStripeEvent(
    signed("checkout.session.completed", session({ id: "cs_live_abc" })),
    now,
  );
  check(
    "production activates a paid live checkout session",
    live.action === "insert" && live.row.payment_ref === "cs_live_abc",
  );
});

check(
  "a one-time payment session does not activate",
  outcome(
    planFromStripeEvent(
      signed("checkout.session.completed", session({ mode: "payment" })),
      now,
    ),
  ) === "mode",
);

const renewal = planFromStripeEvent(signed("invoice.paid", invoice()), now);
check(
  "a renewal invoice extends the sponsorship to the paid period",
  renewal.action === "extend" &&
    renewal.subscriptionId === "sub_test_abc" &&
    renewal.endsAt === "2026-05-15T10:00:00.000Z",
);

check(
  "the first invoice does not extend the period checkout already opened",
  outcome(
    planFromStripeEvent(
      signed(
        "invoice.paid",
        invoice({ billing_reason: "subscription_create" }),
      ),
      now,
    ),
  ) === "initial",
);

check(
  "a failed renewal invoice does not extend",
  outcome(
    planFromStripeEvent(
      signed("invoice.payment_failed", invoice({ status: "open" })),
      now,
    ),
  ) === "failed",
);

check(
  "a renewal with the wrong amount does not extend",
  outcome(
    planFromStripeEvent(
      signed("invoice.paid", invoice({ amount_paid: 100 })),
      now,
    ),
  ) === "amount",
);

const ended = planFromStripeEvent(
  signed("customer.subscription.deleted", {
    id: "sub_test_abc",
    object: "subscription",
    status: "canceled",
  }),
  now,
);
check(
  "a deleted subscription ends the sponsorship",
  ended.action === "end" && ended.subscriptionId === "sub_test_abc",
);

withEnv({ VERCEL_ENV: undefined }, () => {
  check(
    "a live renewal invoice does not extend outside production",
    outcome(
      planFromStripeEvent(
        signed("invoice.paid", invoice({ id: "in_live_renew" })),
        now,
      ),
    ) === "live",
  );
});

assert.equal(failures, 0, `${failures} failed`);
console.log("stripe webhook checks passed");
