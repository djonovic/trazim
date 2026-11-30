-- Sponsorship checkout is a Stripe subscription. The checkout session id
-- stays in payment_ref (one session, one row). Renewals and cancellation
-- find that row by stripe_subscription_id. Manual rows leave both null.

alter table public.sponsorships
  add column stripe_subscription_id text,
  add column stripe_customer_id text,
  add column cancel_at_period_end boolean not null default false;

alter table public.sponsorships
  add constraint sponsorships_stripe_subscription_id_check
    check (
      stripe_subscription_id is null
      or stripe_subscription_id ~ '^sub_[A-Za-z0-9_]+$'
    ),
  add constraint sponsorships_stripe_customer_id_check
    check (
      stripe_customer_id is null
      or stripe_customer_id ~ '^cus_[A-Za-z0-9_]+$'
    );

create unique index sponsorships_stripe_subscription_idx
  on public.sponsorships (stripe_subscription_id)
  where stripe_subscription_id is not null;
