-- One Stripe Checkout session (cs_…) activates one sponsorship. A retried
-- webhook hits this index and does nothing. Manual notes in payment_ref are
-- free text and may repeat. No new table: writes stay on the existing
-- admin-only policy, and the webhook uses the service role.

create unique index sponsorships_stripe_session_idx
  on public.sponsorships (payment_ref)
  where payment_ref ~ '^cs_[A-Za-z0-9_]+$';
