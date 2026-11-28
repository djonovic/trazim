# Košnica feature map and trazim.me gap checklist

**Research date:** 28 November 2026, Europe/Podgorica  
**Purpose:** Record Košnica (kosnica.net) features in our own words, then mark what already exists in Pasko’s `djonovic/trazim` web app so we extend that repo rather than starting over.  
**Method:** Public web pages, sitemap structure, App Store and Google Play listings, legal/help pages, and a read-only inspection of `github.com/djonovic/trazim`. No listings, reviews, logos, or images were copied. No features were invented.

**Important geography note:** Košnica is a **Serbia-only** classifieds marketplace (the site itself says “cela Srbija”, 152 Serbian cities, Gradoid DOO Novi Sad). It is not a Montenegrin or regional product. trazim.me is the planned Montenegro counterpart.

**Legend**

| Field      | Meaning                                                                                                                                                                              |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Who        | visitor (no account), user (seeker account), business, admin                                                                                                                         |
| Confidence | **seen** on a public page or store listing; **inferred** from legal text, changelogs, or technical traces                                                                            |
| Gap        | **exists** / **partial** / **missing** in `djonovic/trazim`; **n/a** = not observed on Košnica, so not a parity item; **different** = trazim already solves the same job another way |

File pointers are relative to the `djonovic/trazim` repo root, branch `main`.

---

## 1. Existing repo (read this first)

Only one trazim-related repository was found under [github.com/djonovic](https://github.com/djonovic) (15 repos visible to the connected GitHub account, including private ones). There is no second candidate.

|                            |                                                                                                                                                                                                                                                                                                  |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Name                       | **trazim**                                                                                                                                                                                                                                                                                       |
| URL                        | https://github.com/djonovic/trazim                                                                                                                                                                                                                                                               |
| Visibility                 | Public                                                                                                                                                                                                                                                                                           |
| Description                | Katalog lokalnih usluga u Crnoj Gori                                                                                                                                                                                                                                                             |
| Homepage                   | https://trazim-two.vercel.app                                                                                                                                                                                                                                                                    |
| Default branch             | `main`                                                                                                                                                                                                                                                                                           |
| Last push                  | 19 November 2026, 02:10 Europe/Podgorica (`d277367`, merge of PR #2, local listing indexability)                                                                                                                                                                                                 |
| Created                    | 25 September 2026                                                                                                                                                                                                                                                                                |
| Language / package manager | TypeScript, pnpm 10                                                                                                                                                                                                                                                                              |
| Stack                      | **Next.js 16.3** (App Router, RSC, `src/proxy.ts`), React 19, Tailwind CSS 4, shadcn/Radix, next-intl (locales `sr-Latn-ME` default, `en`, `ru`), **Supabase** (Postgres + RLS + Storage, `@supabase/ssr`), Leaflet maps, Zod, react-hook-form, Vercel Analytics, Puppeteer e2e, pglite DB tests |
| Mobile                     | **No Expo (or other) app in this repo.** `package.json` has no Expo/React Native dependency.                                                                                                                                                                                                     |
| Payments                   | **No Stripe (or other) billing package.** Sponsorships are priced in code and entered by an admin.                                                                                                                                                                                               |

### Data model (Supabase)

Core schema and later migrations live in `supabase/migrations/` (14 files, starting `20260924120000_core_schema.sql`).

**Enums:** `user_role` (user/business/admin), `business_status` (pending/active/rejected/suspended), `response_time_bucket`, `price_unit`, `price_kind`, `review_status`, `report_*`, `contact_kind` (phone, viber, whatsapp, email, website, instagram), `sponsorship_scope` / `sponsorship_status`, `inquiry_status`.

**Tables:** `profiles`, `regions`, `cities` (municipalities + settlements via `parent_city_id`), `service_groups`, `services` (localized slugs/names), `service_price_items`, `businesses`, `business_services`, `business_cities`, `business_hours`, `business_photos`, `price_list_items`, `reviews`, `review_photos`, `reports`, `business_daily_stats`, `sponsorships`, `inquiries`, `inquiry_reveals`, `admin_actions`, `banners`, `rate_limits`.

**Views / functions of note:** `public_reviews`, `business_contact_channels`, `price_stats` / `price_item_stats` (materialized), contact and inquiry reveal functions, search (`search_services`, `search_cities`, `search_business_ids` with `pg_trgm` / unaccent), rating and view/contact tracking, admin RLS helpers.

Seed taxonomy: **15 groups, 187 services** (14 Košnica-like groups plus a Montenegro tourism group) in `supabase/seed/data/services.ts`; **3 regions, 25 municipalities, 43 settlements** (68 places) in `supabase/seed/data/cities.ts`.

### Already built on the web (not stubs)

Public catalog, search, service/city/profile SEO pages, price guides, market stats, static/legal pages, language switcher, sponsored slots, filters/sort, contact reveal (phone, Viber, WhatsApp, email, website, Instagram), “Pošalji upit” (describe a job; matching businesses see it; draft survives login), reviews with photos, report flow, account page, 3-step business wizard, business panel, admin moderation, manual sponsorships and banners, “Recommended on Tražim” badge + QR, sitemaps / robots / IndexNow / JSON-LD / OG images.

Auth already implemented: **Google + email magic link** (`src/components/auth/login-form.tsx`). Apple is still outstanding (called out in `docs/PLAN.md`). Email/password is **not** the trazim login model.

Product plan (phases, many marked done): `docs/PLAN.md`. Earlier Košnica notes already exist at `docs/research/kosnica-net.md`; this file is a fresh public-page survey plus a gap checklist against the current code.

### Stubbed, later, or absent in trazim

- Stripe Checkout/Billing for self-serve Pro or sponsorships (`docs/PLAN.md` “Kasnije”; no Stripe code).
- Public `/poslovi` jobs board (schema + inquiry UI exist; no route).
- In-app chat / direct messages.
- Dukati (virtual currency) and pay-to-reply.
- Košnica Pro / Premium entitlements (15-minute inquiry head start, paid “top of list” subscription sold in the apps).
- Push or transactional email implementation (no Resend/SMTP/FCM code under `src/`).
- Expo / iOS / Android apps.
- SMS OTP (planned later).
- Cookie consent banner / Google Consent Mode component (cookie policy page exists; no banner component found).
- A separate `/uslovi-placanja` billing-terms page (Košnica has `/uslovi-naplate`).
- Consumer/business native apps and store listings.

---

## 2. Categories and cities (Košnica, high level)

**Services:** The homepage counter and `/usluge` both show **178 services in 14 groups**. Group structure (counts from the public index, not copied names of listings):

| Group (our wording)              | Count   |
| -------------------------------- | ------- |
| Home / household trades          | 34      |
| Beauty and health                | 15      |
| Repairs and appliance service    | 8       |
| Pets                             | 4       |
| Traditional crafts               | 11      |
| Events and entertainment         | 14      |
| Vehicles and transport           | 13      |
| Lessons and education            | 25      |
| Lifestyle                        | 14      |
| Design                           | 8       |
| Marketing                        | 4       |
| Software development             | 4       |
| Professional / business services | 21      |
| Other                            | 3       |
| **Total**                        | **178** |

The sitemap lists **137** `/usluge/{slug}` pages. The remaining services appear in the directory and in combination URLs even if they lack a standalone category page.

**Cities:** The site and `/gradovi` both state **152 cities in Serbia**, listed A–Z. The sitemap has only **69** `/gradovi/{slug}` city pages (larger cities are included). Combination pages cover the rest.

**SEO URL inventory** (sitemap, 11,973 URLs on 28 Nov 2026):

- `/{service}-{city}` — ~9,435 combination listing pages (main SEO surface)
- `/b/{slug}-{id}` — 2,200 business profiles (slug plus a long opaque id)
- `/usluge/{slug}` — 137 category pages
- `/gradovi/{slug}` — 69 city pages
- `/cena/{service}` and `/cena/{service}/{item}` — 48 + 36 price-guide pages
- `/{service}-{city}/{district}` — 24 Belgrade district pages (e.g. category + city + municipality)
- `/poslovi`, `/poslovi/{service}`, `/poslovi/{service}/{city}` — public inquiry board
- Static: `/`, `/usluge`, `/gradovi`, `/cena`, `/statistika`, `/kako-funkcionise`, `/pomoc`, `/bezbednost`, `/privatnost`, `/uslovi`, `/uslovi-naplate`, `/kolacici`, `/o-nama`, `/za-biznise`, `/kontakt`, plus `/preuzmi`, `/app`, `/biz`, `/biz/plan`

The site is Next.js (response header `x-fah-adapter: nextjs-14.0.21`). Image hosting traces to Firebase Storage (`kosnica-7aba8.appspot.com`) — infrastructure, not a user feature.

---

## 3. Gap checklist by area

Each item is one checkbox row: Košnica feature → gap in trazim.

### A. Home and discovery (web)

1. **Home hero “what do you need today?” with searchable service + city comboboxes.** Visitor. Source: https://kosnica.net/ — **seen**.  
   **Gap: exists** — `src/app/[locale]/page.tsx`, `src/components/search/search-bar.tsx`, `src/components/search/search-dialog.tsx`.

2. **Homepage counters** (cities / services / businesses). Visitor. https://kosnica.net/ — **seen** (152 / 178 / 3,771 on this date).  
   **Gap: exists** — same home page (trazim uses its own Montenegro totals).

3. **Sponsored block on the home page**, labelled as sponsored, with ratings. Visitor / business (payer). https://kosnica.net/ — **seen**.  
   **Gap: exists** — `listSponsored` on the home page, `sponsorships` table, `SPONSOR_SLOTS` in `src/lib/site.ts`. Self-serve payment is still missing (see Pricing).

4. **Popular businesses / popular services / “available across the country” city links.** Visitor. https://kosnica.net/ — **seen**.  
   **Gap: exists** — home sections in `src/app/[locale]/page.tsx`, `src/lib/popular.ts`.

5. **Latest activity feed of recent public reviews.** Visitor. https://kosnica.net/ — **seen**.  
   **Gap: exists** — `latestActivity` section on the home page.

6. **“How it works” + homepage FAQ** (JSON-LD `FAQPage`). Visitor. https://kosnica.net/ — **seen**.  
   **Gap: exists** — home + `/kako-funkcionise`.

7. **Price teaser “how much does it cost?” linking to price guides.** Visitor. https://kosnica.net/ and https://kosnica.net/cena — **seen**.  
   **Gap: exists** — home + `/cijene` (`src/app/[locale]/cijene/`).

8. **Popular searches by city** (tabbed city chips). Visitor. https://kosnica.net/ — **seen**.  
   **Gap: exists** — `popularSearches` on the home page.

9. **App download CTAs** (App Store / Google Play, plus `/preuzmi`; `/app` is a UA-based redirect). Visitor. https://kosnica.net/preuzmi, https://kosnica.net/app — **seen**.  
   **Gap: missing** — no mobile apps and no `/preuzmi` route. Add when Expo apps exist.

10. **Footer: legal, help, social (Facebook, Instagram), language, cookie settings.** Visitor. https://kosnica.net/ — **seen**.  
    **Gap: partial** — `src/components/layout/site-footer.tsx` has legal/help links; `SITE.sameAs` is still an empty array; no cookie-settings banner (see Cookies).

**Area count:** 10 Košnica features — exists 8, partial 1, missing 1.

### B. Search, category, city, and SEO listing pages

11. **All-services directory** grouped by category. Visitor. https://kosnica.net/usluge — **seen**.  
    **Gap: exists** — `src/app/[locale]/usluge/`.

12. **All-cities directory** (A–Z). Visitor. https://kosnica.net/gradovi — **seen**.  
    **Gap: exists** — `src/app/[locale]/gradovi/`.

13. **Category-wide listing** (`/usluge/{slug}`): businesses, sponsored, ratings, reviews of that service, “about the service”, FAQ, how-to-choose, links to more cities. Visitor. e.g. `/usluge/ciscenje` — **seen**.  
    **Gap: exists** — `src/app/[locale]/usluge/[service]/`.

14. **City hub** (`/gradovi/{slug}`): popular services in that city, local reviews, sponsored, profile counts in the title. Visitor. e.g. `/gradovi/beograd` — **seen**.  
    **Gap: exists** — `src/app/[locale]/gradovi/`.

15. **Service + city listing** (`/{service}-{city}`): main SEO page, sponsored, reviews, FAQ, how to choose, links to other cities / nearby, pagination (`/…/2`). Visitor. e.g. `/ciscenje-beograd` — **seen**.  
    **Gap: exists** — `src/app/[locale]/[slug]/`, `[slug]/listing.tsx`. Pagination is implemented.

16. **District / neighbourhood filter** on large-city combination pages (“part of the city” / “choose area”) and some `/ {service}-{city}/{district}` URLs. Visitor. Belgrade combination pages; 24 sitemap URLs — **seen**.  
    **Gap: partial** — cities support settlements via `parent_city_id` and are only indexed when a business lists that settlement (`docs/PLAN.md`, `src/lib/seo/indexable.ts`). A Košnica-style “Deo grada” control on a parent city page was not verified as the same UX.

17. **Free-text job-style search** (type a job, e.g. painting or a boiler, not only a category name). User/visitor, especially in the apps. iOS consumer 1.4.3 notes — **seen** (apps); web search is category + city comboboxes with typeahead — **seen**.  
    **Gap: partial** — trigram / unaccent search in `search_services` / `search_cities` / `search_business_ids`. Not confirmed as “type a job and land on a matching category” at Košnica’s depth.

18. **Listing filters and sort** (rating, verified, open now, online, emergency; sort recommended / rating / reviews). Visitor. **Not clearly present** as visible controls on the Košnica pages sampled (shared JS bundles mention many strings; visible UI on category/city pages did not show a filter bar).  
    **Gap: n/a as Košnica parity; exists in trazim as an intended improvement** — `src/components/business/results-list.tsx`.

19. **Sitemap + robots + structured data** (WebSite, Organization, LocalBusiness subtypes, AggregateRating, FAQPage, Offer/PriceSpecification, breadcrumbs). Visitor / search engines. https://kosnica.net/sitemap.xml, https://kosnica.net/robots.txt, page JSON-LD — **seen**.  
    **Gap: exists** — `src/app/sitemaps/`, `src/app/robots.ts`, `src/lib/seo/`, IndexNow, dynamic OG images. trazim also has `/kako-rangiramo` (ranking disclosure), which Košnica does not.

**Area count:** 9 items — exists 6, partial 2, n/a-plus-improvement 1.

### C. Business profile page

Sampled a public `/b/{slug}-{id}` page for **section structure only** (no review or listing text reused here).

20. **Public profile with name, services, location, photos, price list, reviews, related/similar links, breadcrumbs.** Visitor. `/b/…`, JSON-LD — **seen**.  
    **Gap: exists** — `src/app/[locale]/b/`, `gallery.tsx`, price list, `review-list.tsx`, map (`leaflet-map.tsx`).

21. **Call CTA; phone not pre-rendered as `tel:` in HTML** (likely revealed on click). Visitor/user. Profile buttons “Pozovi”; no raw `tel:` in the fetched HTML — **seen** button, **inferred** reveal-on-click.  
    **Gap: exists** — `src/components/business/contact-buttons.tsx` + `reveal_business_contact` / `src/app/actions/contact.ts`.

22. **In-platform message CTA (“Pošalji poruku”) on the profile**, with messaging described as happening in the app. User. Profile button + https://kosnica.net/pomoc — **seen**.  
    **Gap: missing** — no chat/inbox. trazim’s contact model is reveal-and-call/Viber/WhatsApp/email (`contact-buttons.tsx`). This is the largest product gap for “same-featured” contact.

23. **Generic “contact” CTA** in addition to call/message. Visitor. Profile button — **seen**.  
    **Gap: partial** — combined contact bar exists; no separate generic contact form besides inquiry.

24. **Share profile.** Visitor. Visible “Podeli” on the profile — **seen**.  
    **Gap: exists** — `src/components/business/share-button.tsx`; panel Share tab also issues a public link, badge, and QR (`src/components/panel/business-editor.tsx`, `src/app/api/badge`, `src/app/api/qr`).

25. **Work gallery and price list (RSD or EUR).** Visitor / business. Profile sections; Biz app 1.2.2–1.2.3 notes — **seen**.  
    **Gap: exists** — `price_list_items`, Photos and Prices tabs in the panel. Currency in trazim is EUR-oriented (Montenegro).

26. **Profile FAQ on the business profile** (Biz Play listing mentions adding FAQ to the profile). Business / visitor. Play Biz listing — **seen** (store text). Not verified as a section on the sample web profile.  
    **Gap: missing** — no per-business FAQ entity in the schema.

27. **Opening hours, map, service area, online / 24h flags.** Visitor. Not clearly visible on the sampled Košnica profile (hours/map not in the heading list).  
    **Gap: n/a as confirmed Košnica parity; exists in trazim** — `business_hours`, Leaflet map, `offers_online`, `emergency_24h`, `open-now-badge.tsx`.

28. **“Verified” and “fast responder” badges.** Visitor. Fast-responder badge: iOS consumer changelog 1.4.x — **seen** (apps). Košnica help/terms state they do **not** verify businesses — so a “verified identity” badge is **not** a Košnica feature.  
    **Gap: n/a for identity verification** (Košnica explicitly does not verify). **exists in trazim as an improvement** — `verified_at`, card badge, `response_time_bucket` on `business-card.tsx`.

**Area count:** 9 items — exists 4, partial 1, missing 2, n/a/improvement 2.

### D. Reviews and ratings

29. **Public star ratings and review text, with author name, on profiles, lists, and the home activity feed.** Visitor. Home, listings, profiles, privacy policy 5.1 — **seen**.  
    **Gap: exists**.

30. **Users leave a 1–5 star review with text after a job; editing later is allowed.** User. Help FAQ; iOS consumer notes (“edit your review anytime”) — **seen**. Help says this is done **in the app** on the profile. A review form was **not** seen as a visible button on the sampled web profile.  
    **Gap: exists (web)** — `src/components/reviews/review-composer.tsx`, `src/app/actions/reviews.ts` (create/edit/delete, draft survives login). This is ahead of Košnica’s app-centric flow.

31. **Review photos (up to a small number).** User. Not confirmed on Košnica public pages or store notes.  
    **Gap: n/a for Košnica; exists in trazim** — `review_photos`, up to 4 photos (`docs/PLAN.md`, `src/components/reviews/review-photos.tsx`).

32. **Business can reply publicly to a review; cannot delete or edit the customer’s review; can report rule-breaking reviews.** Business / admin. Help FAQ; Biz app 1.3.4 notes — **seen**.  
    **Gap: exists** — Reviews tab in `business-editor.tsx`, `replyToReview`, reports + admin reviews queue.

33. **Report a business, a review, or a fake user**; team reviews reports; disagreement with a rating is not grounds for removal. User / business / admin. Help, https://kosnica.net/bezbednost, terms §4.3 and §6 — **seen**.  
    **Gap: exists** — `src/components/reviews/report-button.tsx`, `reports` table, `src/app/[locale]/admin/prijave/`.

**Area count:** 5 items — exists 4, n/a 1.

### E. Contact, inquiries (“upiti”), and jobs board

34. **Direct phone call from the profile (and, in apps, tap-to-call from messages or the profile).** User. Help, profile, app changelogs — **seen**.  
    **Gap: exists** for profile call; **missing** for in-message tap-to-call (no messenger).

35. **One-to-one in-app messages** from a profile (free for the business; goes only to that business). Images in threads; timestamps; archive/unarchive conversations; notifications. User / business. Help; “how it works”; Biz 1.2.2, 1.3.10, 1.3.12 notes — **seen**.  
    **Gap: missing** — no message threads, image chat, or archive. Largest functional gap vs Košnica.

36. **Broadcast inquiry (“upit”): seeker describes a job in a few steps; it is shown to all matching businesses (service + city); responding businesses then see the name/phone; seeker is notified and picks.** User / business. Help FAQ; privacy 5.1; iOS consumer notes — **seen**. Sending an inquiry is free for the seeker.  
    **Gap: partial** — `inquiries` + `inquiry_reveals`, `src/components/inquiries/inquiry-button.tsx`, panel Inquiries tab, `/moj-nalog` “my inquiries”, `/admin/upiti`. Matching businesses see the inquiry and can reveal contact. **Missing vs Košnica:** pay-to-reply with dukati, closing when “enough” businesses have replied, 15-minute Pro head start, public `/poslovi` board, inquiry status filters as in the Biz app.

37. **Public jobs board** `/poslovi` listing recent inquiries by service and city (visible even before a business creates a profile). Visitor / business. https://kosnica.net/poslovi (title included a live inquiry count); help “can I see inquiries before I have a profile?” — **seen**.  
    **Gap: missing** — no `/poslovi` route. Data model could feed one.

38. **Inquiry reply costs “dukati”; viewing is free; price is shown on each inquiry; purchased dukati do not expire; Pro-bundled dukati expire at period end and are spent first; no refund if the customer does not write back; inquiry closes after enough replies.** Business. Help + https://kosnica.net/uslovi-naplate — **seen**.  
    **Gap: missing** — no dukati wallet, no per-reply pricing. trazim inquiry reveal is not a paid action (`src/app/actions/inquiries.ts`).

**Area count:** 5 items — exists 1, partial 1, missing 3 (messaging counted in 35).

### F. Accounts, login, notifications

39. **Header “Sign in” on the public website.** Visitor. Visible on all sampled marketing/listing pages — **seen**. There is no `/prijava` or `/login` URL (404); it is almost certainly a modal. The modal itself was not fully opened, so consumer-web providers are **inferred** from `/biz` and the privacy policy.  
    **Gap: exists** — `/prijava` + header user menu (`src/components/auth/`).

40. **Login methods: email (and password on `/biz`), Google, password reset; privacy policy also names Apple and “accounts on another platform.”** User / business. `/biz` and `/biz/plan` show Google + email/password + “forgot password”; privacy §2.1 / §5.2 — **seen** (Google, email/password, reset); Apple **inferred** from the privacy policy and client strings, not seen as a visible button on `/biz`. Minimum age 18. One account per person (terms §3).  
    **Gap: partial** — Google + magic link exist; **no email/password** (intentional); **Apple not implemented**; SMS OTP planned later (`docs/PLAN.md`).

41. **Registration data: name, email, phone; businesses also add business details.** User / business. Terms §3.2, privacy §2.1, `/biz` onboarding strings — **seen**.  
    **Gap: exists** — `src/components/auth/name-form.tsx`, business wizard `src/components/panel/business-wizard.tsx`.

42. **Deactivate account in app settings (profile hidden, reviews/messages anonymized, business profiles hidden; can reactivate by signing in again; permanent deletion via email).** User / business. Terms §3.4, privacy §9, help — **seen**.  
    **Gap: partial** — `src/app/actions/account.ts` exists; confirm how close it is to Košnica’s deactivate/reactivate vs hard delete before calling it complete.

43. **Notification preferences in the app; account/legal emails cannot be fully opted out; marketing can.** User / business. Terms §3.5, privacy §3.2 — **seen** (described). App review also discusses toggling notifications for contacts vs promotions — **seen**.  
    **Gap: missing** — no notification preference UI and no mail/push sender under `src/`. PLAN notes email notifications waiting on SMTP.

44. **In-app and email notifications** for messages, inquiry replies, new inquiries, and support. User / business. Help (“you get a notification in the app”); privacy names Resend for email — **seen**.  
    **Gap: missing**.

**Area count:** 6 items — exists 2, partial 2, missing 2.

### G. Business sign-up, onboarding, and dashboard

45. **Free business profile; paid only for extra visibility and inquiry replies.** Business. `/za-biznise`, help — **seen**.  
    **Gap: exists** for free profiles and web signup (an explicit improvement: Košnica often pushes the Biz app). `/panel/novi` wizard. Paid visibility is admin-manual only (see Pricing).

46. **Onboarding: register, basic details, choose categories and city, add description and photos, publish.** Business. Help “how do I create a profile?” (steps name the Biz app); `/biz` web onboarding also exists (email/password or Google) — **seen**.  
    **Gap: exists** — `business-wizard.tsx` (services → cities → contact/photos). Profiles can go live pending moderation (`business_status`).

47. **Business dashboard (primarily the Biz app; `/biz` is a web login/plan entry):** edit profile, gallery, price list, services and cities, review replies, messages inbox, inquiry inbox with status filters and reply history, archive chats, profile preview on web and consumer app, monthly view stats and “what Pro brought you”, invoice request. Business. Store changelogs 1.2.x–1.3.13; `/biz`, `/biz/plan` — **seen** (app-centric).  
    **Gap: partial** — `src/app/[locale]/panel/[id]/` tabs: profile, services, hours, prices, photos, reviews, inquiries, share. Panel index shows **30-day views and contact clicks** (`src/lib/queries/panel.ts`, `panel/page.tsx`). **Missing vs Biz app:** messaging inbox, inquiry pay/status/history like Košnica, Pro attribution stats, in-app purchase / invoice request UI, “preview in the consumer app.”

**Area count:** 3 items — exists 2, partial 1.

### H. Pricing, Pro, Premium, dukati

48. **Košnica Pro: paid subscription that puts the profile at the top of relevant search lists; monthly and discounted annual; auto-renew via App Store / Play; cancel in the store.** Business. Help, `/kako-funkcionise`, `/uslovi-naplate`, Biz 1.3.2–1.3.12, IAP list — **seen**. Public help does **not** publish a single RSD/EUR sticker price (price is shown at checkout). iOS IAP list (RS store, this date): Pro at 4.99 / 9.99 / 19.99 / 49.99 / 99.99 / 199.99 EUR — **seen** as SKU prices, **inferred** as a mix of monthly/annual and maybe scopes (not labelled on the listing).  
    **Gap: missing** as a self-serve subscription. **Partial substitute:** admin-managed `sponsorships` with public prices on `/za-biznise` (`SPONSOR_PRICES`: home 99 EUR/month, other placements 49 EUR/month; year = 10 months) in `src/lib/site.ts`, `src/components/common/sponsor-pricing.tsx`, `src/app/[locale]/admin/sponzorstva/`.

49. **Pro perk: see new inquiries 15 minutes earlier than others.** Business. Biz 1.3.12 notes — **seen**.  
    **Gap: missing**.

50. **Košnica Premium: a higher paid tier “above Pro and everyone else.”** Business. Biz 1.3.13 notes (22 Oct 2026) and iOS IAP “Košnica Premium 49,99 €” — **seen**. Website help still explains Pro, not Premium, so extra Premium perks beyond ranking are **inferred**/undocumented on the site.  
    **Gap: missing**.

51. **Dukati packs** (virtual currency, mainly to reply to inquiries); also bundled with subscriptions; legal entities can pay by pro-forma invoice on the site (“Plan i dukati”). Business. Help, `/uslovi-naplate`, `/biz/plan` (login wall), iOS IAP dukati 4.99 / 19.99 / 49.99 EUR — **seen**.  
    **Gap: missing**.

52. **Restore purchases / invoice payment / no card data held by Košnica; DinaCard called out as unsupported because stores bill from abroad.** Business. Help, `/uslovi-naplate` — **seen**.  
    **Gap: missing** (no IAP or invoice checkout). Bank-transfer sponsorships are already the intended trazim path (`site.ts` comments).

**Area count:** 5 items — missing 4, partial substitute 1 (counted under 48 as missing+substitute).

### I. Content, languages, legal, SEO extras, cookies

53. **Languages: Serbian Latin (default), Serbian Cyrillic (UI switcher; `/sr-Cyrl` is 404; `/sr-Latn` redirects to `/`), English (`/en`), Russian (`/ru`).** Visitor. Header language menu; `/en` homepage is a full English UI — **seen**. App store metadata lists “English”; Biz 1.2.2 added Russian in the app — **seen**. Legal text says Latin Serbian prevails over Cyrillic.  
    **Gap: partial** — next-intl locales `sr-Latn-ME` (default, no prefix), `en`, `ru` with localized slugs (`src/i18n/`, `messages/`). **No Cyrillic locale** (reasonable for Montenegro; not a must-have parity item).

54. **Help center, how-it-works, safety tips, about, contact form (24h response target).** Visitor. `/pomoc`, `/kako-funkcionise`, `/bezbednost`, `/o-nama`, `/kontakt` — **seen**.  
    **Gap: exists** — same set (Montenegrin spelling `/bezbjednost`), plus `/kako-rangiramo`. `src/content/static-pages.ts`, `src/app/[locale]/kontakt/`.

55. **Legal: terms, privacy, cookies, billing terms.** Visitor / business. `/uslovi` (updated 16 Oct 2026), `/privatnost` (17 Nov 2026), `/kolacici`, `/uslovi-naplate` (18 Nov 2026) — **seen**.  
    **Gap: partial** — `/uslovi`, `/privatnost`, `/kolacici` exist (`SITE.legalReviewed: true`). **No** `/uslovi-placanja` (or similar) billing-terms page yet; needed before Stripe/IAP.

56. **Cookie banner with necessary / analytics / marketing categories** (Mixpanel, Meta, Google named in privacy). Visitor. Cookie policy + “Podešavanja kolačića” — **seen**.  
    **Gap: missing** as a consent banner component (policy page only). PLAN mentioned Consent Mode; no component found under `src/`.

57. **Market statistics page** (median hourly, per-job, per-m² prices from business price lists, updated monthly). Visitor. https://kosnica.net/statistika — **seen**.  
    **Gap: exists** — `src/app/[locale]/statistika/`, `price_stats`, CSV under `src/app/data/cijene/`.

58. **Per-service (and sub-service) price guides**, including “prices by city”, FAQ, and a “describe what you need” inquiry CTA. Visitor. `/cena`, `/cena/servis-klima` — **seen**.  
    **Gap: exists** — `/cijene`, `/cijene/{usluga}`, city breakdowns.

59. **Blog or news section.** Visitor. `/blog` and `/novosti` are 404; not in the sitemap — **not observed**.  
    **Gap: n/a**.

60. **Favorites / saved businesses.** User. No `/omiljeni` route; “omiljen” on a category page was only a word inside a business description, not a save control; store listings do not mention favorites — **not observed**.  
    **Gap: n/a**. Do not treat this as a missing Košnica feature.

**Area count:** 8 items — exists 3, partial 2, missing 1, n/a 2.

### J. Admin and moderation (publicly inferred)

61. **Human moderation of reports, reviews, and accounts**; measures from a warning up to a permanent ban; no obligation to act on every report; appeal process in the terms; ability to read messages when investigating. Admin. Safety page, terms §§4.3, 6.3, 10, privacy 5.1 — **inferred** (no public admin UI).  
    **Gap: exists** — `/admin` (overview, `profili`, `recenzije`, `prijave`, `upiti`, `sponzorstva`, `baneri`), `src/app/actions/admin.ts`, `admin_actions` log, `pnpm admin:set`. 404 for non-admins. This is further along than what Košnica exposes publicly.

**Area count:** 1 item — exists 1.

---

## 4. iOS and Android apps (Košnica)

Two apps, same developer: **Gradoid DOO Novi Sad**. Support: kosnica@gradoid.com. Terms/privacy URLs as above. Store language field says English; product copy is Serbian; in-app Russian was added (Biz 1.2.2). No sufficient screenshot captions were returned in the fetched listing pages, so screenshot contents are not inventoriied.

### Consumer app — “find a service”

|                             | iOS                                        | Android                                                                                                 |
| --------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| Name                        | Košnica: majstor,frizer,časovi             | Košnica: Usluge u tvom gradu                                                                            |
| URL                         | https://apps.apple.com/rs/app/id6503902420 | https://play.google.com/store/apps/details?id=com.gradoid.kosnica.android                               |
| Category / age              | Lifestyle, 4+, messaging/chat UGC          | Lifestyle, PEGI 3                                                                                       |
| Price                       | Free, no IAP mentioned                     | Free; third-party mirrors said no IAP                                                                   |
| Version / last update       | **1.4.3**, 7 October 2026 (copyright 2026) | **1.4.3**, updated **3 October 2026**                                                                   |
| Size                        | **62.3 MB**; iOS 16+                       | **~33.93 MB** (Chrome-Stats snapshot 15 Oct 2026; official Play page did not include size in the fetch) |
| Rating                      | **5.0 / 6** ratings (RS store)             | **4.9 / 26** reviews; **5,000+** downloads                                                              |
| First release (third party) | —                                          | 3 September 2024                                                                                        |

**Features (store text + changelogs, seen):** free for seekers; browse 150+ categories; profiles, ratings, descriptions; contact with no commission; type-a-job search; in-app chat with timestamps; tap-to-call; send a broadcast inquiry by answering a few questions; edit reviews; see which inquiries have new replies; fast-responder badge on businesses that reply quickly; deep link from the website.

**Gap: missing** — no Expo/consumer app in `djonovic/trazim`.

### Business app — “Košnica Biz”

|                       | iOS                                               | Android                                                                                                            |
| --------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Name                  | Košnica Biz                                       | Košnica Biz (older pages: “Košnica za biznise”)                                                                    |
| URL                   | https://apps.apple.com/rs/app/id6503895840        | https://play.google.com/store/apps/details?id=com.gradoid.kosnica.business.android                                 |
| Category / age        | Business, 4+, messaging UGC, **in-app purchases** | Business, PEGI 3                                                                                                   |
| Version / last update | **1.3.13**, 22 October 2026                       | Updated **22 October 2026** (same “What’s new” as iOS 1.3.13)                                                      |
| Size                  | **66.4 MB**; iOS 16+                              | Official size not in the fetch; an older third-party page is stale                                                 |
| Rating                | **4.8 / 12** ratings (RS store)                   | **4.9 / 183** reviews; download count **not confirmed** on the official page this turn (older mirrors said 1,000+) |

**iOS IAP (seen, unlabelled as to period/scope):** dukati 4.99 / 19.99 / 49.99 EUR; Pro 4.99 / 9.99 / 19.99 / 49.99 / 99.99 / 199.99 EUR; Premium 49.99 EUR.

**Features from listing + version history (seen):** free profile; pick services and city; inquiries from people who want work done; no commission; profile description, photos, FAQ, prices (RSD or EUR); ratings; unified inbox; Pro (top of list); Premium (above Pro); see inquiries 15 minutes early with Pro; monthly stats including Pro attribution; switch monthly → annual Pro and save; inquiry inbox with status filters; archive chats; reply counts on inquiries; tap-to-call numbers in messages; public review replies; profile view counts; preview how the profile looks on the website and consumer app; images in messages; Russian language; invoice/pro-forma path described on the website.

**Gap: missing** — no Expo/business app. Closest web equivalent is `/panel` (partial; see item 47).

---

## 5. Only inferred, or not observed

Treat these carefully; do not implement from guesswork alone:

- Apple Sign-In on Košnica (privacy policy + JS strings; not a visible `/biz` button).
- Exact mapping of IAP price points to monthly vs annual vs scoped Pro.
- Exact dukati price per inquiry (shown in-app per inquiry, not published as a fixed web price).
- Full Premium perk list beyond “ranks above Pro.”
- Consumer-web login modal providers (button exists; `/prijava` 404).
- Admin console internals (existence is inferred; UI is not public).
- Firebase as the Košnica backend (storage URL only).
- Favorites, blog — **not observed**.
- Opening hours / map on Košnica profiles — not confirmed on the sample page.
- Screenshot contents — captions not available in the fetched store pages.

---

## 6. Suggested first build slices

Build **on `djonovic/trazim`**, in this order. The catalog, SEO pages, auth, panel, reviews, admin, and inquiry schema are already there. These slices close the real Košnica gaps (or the monetization path already designed in `docs/PLAN.md`).

1. **Inquiry marketplace completion (web).** Add a public `/poslovi` board (and category/city facets) on top of `inquiries`; tighten the seeker form and business Inquiries tab (status, reply history, close reasons). Files to extend: `src/components/inquiries/`, `src/app/actions/inquiries.ts`, `src/app/[locale]/panel/`, new `src/app/[locale]/poslovi/`. Skip dukati in this slice.

2. **Transactional notifications.** Wire SMTP (Resend or Supabase Auth’s custom SMTP) for inquiry received/replied, review posted, and report updates. This makes slice 1 usable. No mailer exists under `src/` today.

3. **Self-serve paid placement (Stripe).** The data model and admin UI for `sponsorships` (and banners) already work; `/za-biznise` already publishes prices. Add Checkout/Billing + webhook → `sponsorships`, Customer Portal, and a short `/uslovi-placanja`. Do not port dukati unless you explicitly want Košnica’s pay-to-reply model (the current plan was Stripe-paid “top of list” / sponsorships in EUR).

4. **Expo consumer app (and then Biz).** Shared Supabase backend; first ship seeker flows already on the web (search, profile, call/Viber/WhatsApp, inquiry, reviews). Then a business app that wraps `/panel` capabilities (profile, inquiries, review replies, stats). Messaging (slice 5) can land on web first or in this app.

5. **Direct messaging** (the remaining Košnica-shaped gap): threads from a profile, image messages, archive, and notifications. This is a new domain (no chat tables today). Only start it once inquiries + notifications are live, unless a 1:1 inbox is a launch blocker.

Optional later, not launch-blocking: Apple Sign-In, cookie consent banner, Cyrillic locale, dukati / Premium / 15-minute inquiry head start, SMS OTP, profile-level FAQ.

---

## 7. Source list (public)

- https://kosnica.net/ and the paths listed in §2
- https://kosnica.net/sitemap.xml and https://kosnica.net/robots.txt
- App Store: consumer id 6503902420, Biz id 6503895840
- Google Play: `com.gradoid.kosnica.android`, `com.gradoid.kosnica.business.android`
- Repo (read-only): https://github.com/djonovic/trazim

Third-party Play size/download mirrors were used only where the official page fetch omitted a field, and are labelled above.
