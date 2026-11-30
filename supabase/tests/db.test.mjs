// Runs all migrations + seed in PGlite (in-process Postgres) with minimal
// Supabase stubs (auth, storage, cron, roles) and checks RLS, triggers,
// search and price stats. Run: pnpm test:db

import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { unaccent } from "@electric-sql/pglite/contrib/unaccent";
import { readFileSync, readdirSync } from "node:fs";

const ROOT = new URL("..", import.meta.url).pathname.replace(/\/$/, "");
const db = new PGlite({ extensions: { pg_trgm, unaccent } });

// --- Minimal Supabase stubs -------------------------------------------------
await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema extensions; grant usage on schema extensions to anon, authenticated, service_role;
  create schema auth;
  create table auth.users (
    id uuid primary key default gen_random_uuid(),
    email text,
    raw_user_meta_data jsonb default '{}'
  );
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated, service_role;
  grant execute on function auth.uid() to anon, authenticated, service_role;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as
    $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
  grant usage on schema storage to anon, authenticated;
  grant all on storage.objects to anon, authenticated;
  create schema cron;
  create table cron.job (name text, schedule text, command text);
  create function cron.schedule(n text, s text, c text) returns bigint language sql as
    $$ insert into cron.job values (n, s, c); select 1::bigint $$;
  grant usage on schema public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
  alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
`);

for (const f of readdirSync(`${ROOT}/migrations`).sort()) {
  let sql = readFileSync(`${ROOT}/migrations/${f}`, "utf8");
  sql = sql.replace("create extension if not exists pg_cron;", "");
  try {
    await db.exec(sql);
    console.log("✓ migration", f);
  } catch (e) {
    console.error(
      "✗ migration",
      f,
      e.message,
      e.position
        ? `at ${e.position}: ${sql.slice(e.position - 80, Number(e.position) + 80)}`
        : "",
    );
    process.exit(1);
  }
}
await db.exec(readFileSync(`${ROOT}/seed.sql`, "utf8"));
console.log("✓ seed");

// --- Helpers ------------------------------------------------------------------
let failures = 0;
const check = (name, ok, extra = "") => {
  console.log(`${ok ? "✓" : "✗"} ${name}${extra ? " — " + extra : ""}`);
  if (!ok) failures++;
};
const as = async (role, uid, fn) => {
  await db.exec(
    `set role ${role}; select set_config('request.jwt.claim.sub', '${uid ?? ""}', false);`,
  );
  try {
    return await fn();
  } finally {
    await db.exec(
      `reset role; select set_config('request.jwt.claim.sub', '', false);`,
    );
  }
};
const fails = async (p) => {
  try {
    await p;
    return false;
  } catch {
    return true;
  }
};
const one = async (sql, params) => (await db.query(sql, params)).rows[0];

// --- Seed counts ----------------------------------------------------------------
const counts =
  await one(`select (select count(*) from cities)::int c, (select count(*) from services)::int s,
  (select count(*) from cities where parent_city_id is not null)::int st`);
check(
  "seed counts",
  counts.c === 68 && counts.s === 187 && counts.st === 43,
  JSON.stringify(counts),
);

// --- Search ---------------------------------------------------------------------
for (const [term, expected] of [
  ["elektricar", "Električar"],
  ["santehnik", "Vodoinstalater"],
  ["vodoinst", "Vodoinstalater"],
  ["plumber", "Vodoinstalater"],
  ["ciscenje apar", "Čišćenje apartmana"],
  ["engleski", "Časovi engleskog jezika"],
]) {
  const rows = (
    await db.query(`select name_me from search_services($1)`, [term])
  ).rows.map((r) => r.name_me);
  check(`search "${term}"`, rows[0] === expected, rows.slice(0, 3).join(", "));
}
const city = (await db.query(`select name_me from search_cities('niksic')`))
  .rows[0]?.name_me;
check(`search city "niksic"`, city === "Nikšić", city);
const hn = (await db.query(`select name_me from search_cities('herceg')`))
  .rows[0]?.name_me;
check(`search city "herceg"`, hn === "Herceg Novi", hn);

// --- Users ----------------------------------------------------------------------
const owner = (
  await one(
    `insert into auth.users (raw_user_meta_data) values ('{"full_name":"Marko Vlasnik"}') returning id`,
  )
).id;
const user2 = (await one(`insert into auth.users default values returning id`))
  .id;
const admin = (await one(`insert into auth.users default values returning id`))
  .id;
await db.query(`update profiles set role = 'admin' where id = $1`, [admin]);
check(
  "profile created by trigger",
  (await one(`select full_name from profiles where id = $1`, [owner]))
    .full_name === "Marko Vlasnik",
);
check(
  "user can't promote self",
  await fails(
    as("authenticated", user2, () =>
      db.query(`update profiles set role='admin' where id=$1`, [user2]),
    ),
  ),
);

const pg = (await one(`select id from cities where slug='podgorica'`)).id;
const plumber = (
  await one(`select id from services where slug_me='vodoinstalater'`)
).id;

// --- Businesses -----------------------------------------------------------------
const biz = await as(
  "authenticated",
  owner,
  async () =>
    (
      await one(
        `insert into businesses (owner_id, slug, name, city_id, phone) values ($1, 'marko-vodoinstalater', 'Marko Vodoinstalater', $2, '+38267111222') returning id`,
        [owner, pg],
      )
    ).id,
);
check("owner creates business", Boolean(biz));
// Owners can't pre-fill verification, ratings or counters: they're reset.
const forged = await as("authenticated", owner, () =>
  one(
    `insert into businesses (owner_id, slug, name, city_id, verified_at, rating_avg, rating_count, views_count)
     values ($1, 'x-y', 'X', $2, now(), 5, 900, 50000)
     returning id, verified_at, rating_avg, rating_count, views_count`,
    [owner, pg],
  ),
);
check(
  "owner can't create verified or pre-rated business",
  forged.verified_at === null &&
    Number(forged.rating_avg) === 0 &&
    forged.rating_count === 0 &&
    forged.views_count === 0,
);
await db.query(`delete from businesses where id=$1`, [forged.id]);
check(
  "can't create business for someone else",
  await fails(
    as("authenticated", user2, () =>
      db.query(
        `insert into businesses (owner_id, slug, name, city_id) values ($1, 'z-z', 'Z', $2)`,
        [owner, pg],
      ),
    ),
  ),
);

await as("authenticated", owner, () =>
  db.query(
    `update businesses set verified_at = now(), status='active', name='Marko V.' where id=$1`,
    [biz],
  ),
);
const b1 = await one(`select verified_at, name from businesses where id=$1`, [
  biz,
]);
check(
  "owner can't self-verify but can rename",
  b1.verified_at === null && b1.name === "Marko V.",
);

const upd = await as("authenticated", user2, () =>
  db.query(`update businesses set name='Hacked' where id=$1`, [biz]),
);
check(
  "other user can't update business",
  upd.affectedRows === 0 &&
    (await one(`select name from businesses where id=$1`, [biz])).name ===
      "Marko V.",
);

await as("authenticated", owner, () =>
  db.query(
    `insert into business_services (business_id, service_id, is_primary) values ($1, $2, true)`,
    [biz, plumber],
  ),
);
check(
  "main city synced into service area",
  (
    await db.query(
      `select 1 from business_cities where business_id=$1 and city_id=$2`,
      [biz, pg],
    )
  ).rows.length === 1,
);
const fourPrimary = await fails(
  as("authenticated", owner, async () => {
    for (const slug of ["elektricar", "kucni-majstor", "moler"]) {
      await db.query(
        `insert into business_services (business_id, service_id, is_primary) select $1, id, true from services where slug_me=$2`,
        [biz, slug],
      );
    }
  }),
);
check("max 3 primary services", fourPrimary);

check(
  "anon sees active business",
  (
    await as("anon", null, () =>
      db.query(`select id from businesses where id=$1`, [biz]),
    )
  ).rows.length === 1,
);
await as("authenticated", admin, () =>
  db.query(`update businesses set status='suspended' where id=$1`, [biz]),
);
check(
  "anon doesn't see suspended business",
  (
    await as("anon", null, () =>
      db.query(`select id from businesses where id=$1`, [biz]),
    )
  ).rows.length === 0,
);
check(
  "anon doesn't see its services either",
  (
    await as("anon", null, () =>
      db.query(`select * from business_services where business_id=$1`, [biz]),
    )
  ).rows.length === 0,
);
check(
  "owner still sees suspended business",
  (
    await as("authenticated", owner, () =>
      db.query(`select id from businesses where id=$1`, [biz]),
    )
  ).rows.length === 1,
);
await as("authenticated", admin, () =>
  db.query(
    `update businesses set status='active', verified_at=now() where id=$1`,
    [biz],
  ),
);
check(
  "admin verifies",
  (await one(`select verified_at from businesses where id=$1`, [biz]))
    .verified_at !== null,
);

// --- Reviews --------------------------------------------------------------------
check(
  "owner can't review own business",
  await fails(
    as("authenticated", owner, () =>
      db.query(
        `insert into reviews (business_id, user_id, rating) values ($1, $2, 5)`,
        [biz, owner],
      ),
    ),
  ),
);
const rev = await as(
  "authenticated",
  user2,
  async () =>
    (
      await one(
        `insert into reviews (business_id, user_id, rating, body) values ($1, $2, 4, 'Brzo i korektno') returning id`,
        [biz, user2],
      )
    ).id,
);
check(
  "second review by same user fails",
  await fails(
    as("authenticated", user2, () =>
      db.query(
        `insert into reviews (business_id, user_id, rating) values ($1, $2, 5)`,
        [biz, user2],
      ),
    ),
  ),
);
let r = await one(
  `select rating_avg::float, rating_count from businesses where id=$1`,
  [biz],
);
check(
  "rating aggregated",
  r.rating_avg === 4 && r.rating_count === 1,
  JSON.stringify(r),
);
await as("authenticated", user2, () =>
  db.query(`update reviews set rating=5 where id=$1`, [rev]),
);
r = await one(
  `select b.rating_avg::float, r.edited_at from businesses b join reviews r on r.business_id=b.id where r.id=$1`,
  [rev],
);
check(
  "edit updates rating and edited_at",
  r.rating_avg === 5 && r.edited_at !== null,
);
check(
  "author can't write the reply",
  await fails(
    as("authenticated", user2, () =>
      db.query(`update reviews set reply_body='x' where id=$1`, [rev]),
    ),
  ),
);
await as("authenticated", owner, () =>
  db.query(`update reviews set reply_body='Hvala!' where id=$1`, [rev]),
);
check(
  "owner replies",
  (await one(`select reply_body, replied_at from reviews where id=$1`, [rev]))
    .replied_at !== null,
);
check(
  "owner can't change rating",
  await fails(
    as("authenticated", owner, () =>
      db.query(`update reviews set rating=1 where id=$1`, [rev]),
    ),
  ),
);
await db.query(
  `update profiles set full_name='Ana Maria Petrović' where id=$1`,
  [user2],
);
const pr = await as("anon", null, () =>
  db.query(
    `select author_name, business_slug from public_reviews where id=$1`,
    [rev],
  ),
);
check(
  "public_reviews shows short author name",
  pr.rows[0]?.author_name === "Ana P." &&
    pr.rows[0]?.business_slug === "marko-vodoinstalater",
  JSON.stringify(pr.rows[0]),
);
check(
  "anon reads published review",
  (
    await as("anon", null, () =>
      db.query(`select id from reviews where id=$1`, [rev]),
    )
  ).rows.length === 1,
);

// --- Reports --------------------------------------------------------------------
await as("authenticated", owner, () =>
  db.query(
    `insert into reports (reporter_id, target, review_id, reason) values ($1, 'review', $2, 'false_info')`,
    [owner, rev],
  ),
);
check(
  "users can't read reports",
  (await as("authenticated", owner, () => db.query(`select * from reports`)))
    .rows.length === 0,
);
check(
  "admin reads reports",
  (await as("authenticated", admin, () => db.query(`select * from reports`)))
    .rows.length === 1,
);

check(
  "review report gets its business_id",
  (await one(`select business_id from reports where review_id=$1`, [rev]))
    .business_id === biz,
);
check(
  "second open report on same target fails",
  await fails(
    as("authenticated", owner, () =>
      db.query(
        `insert into reports (reporter_id, target, review_id, reason) values ($1, 'review', $2, 'spam')`,
        [owner, rev],
      ),
    ),
  ),
);
check(
  "reporter can't pre-fill resolution",
  await fails(
    as("authenticated", user2, () =>
      db.query(
        `insert into reports (reporter_id, target, business_id, reason, resolution_note) values ($1, 'business', $2, 'spam', 'ok')`,
        [user2, biz],
      ),
    ),
  ),
);
// 20 reports in a day is the limit (resolved ones don't hit the unique index).
await db.query(
  `insert into reports (reporter_id, target, business_id, reason, status)
   select $1, 'business', $2, 'spam', 'resolved' from generate_series(1, 20)`,
  [user2, biz],
);
check(
  "report rate limit",
  await fails(
    as("authenticated", user2, () =>
      db.query(
        `insert into reports (reporter_id, target, business_id, reason) values ($1, 'business', $2, 'spam')`,
        [user2, biz],
      ),
    ),
  ),
);
await db.query(`delete from reports where reporter_id=$1`, [user2]);

// --- Moderation -------------------------------------------------------------------
await as("authenticated", admin, () =>
  db.query(
    `update businesses set moderation_note='Nedostaje opis' where id=$1`,
    [biz],
  ),
);
await as("authenticated", owner, () =>
  db.query(`update businesses set moderation_note=null where id=$1`, [biz]),
);
check(
  "owner can't clear moderation note",
  (await one(`select moderation_note from businesses where id=$1`, [biz]))
    .moderation_note === "Nedostaje opis",
);
check(
  "anon can't read moderation note",
  await fails(
    as("anon", null, () => db.query(`select moderation_note from businesses`)),
  ),
);
check(
  "users can't write the admin log",
  await fails(
    as("authenticated", user2, () =>
      db.query(
        `insert into admin_actions (admin_id, action) values ($1, 'approve')`,
        [user2],
      ),
    ),
  ),
);
await as("authenticated", admin, () =>
  db.query(
    `insert into admin_actions (admin_id, action, business_id) values ($1, 'approve', $2)`,
    [admin, biz],
  ),
);
check(
  "admin writes and reads the log; users see nothing",
  (
    await as("authenticated", admin, () =>
      db.query(`select * from admin_actions`),
    )
  ).rows.length === 1 &&
    (
      await as("authenticated", user2, () =>
        db.query(`select * from admin_actions`),
      )
    ).rows.length === 0,
);

// --- Tracking -------------------------------------------------------------------
check(
  "anon can't call track_business_view",
  await fails(
    as("anon", null, () => db.query(`select track_business_view($1)`, [biz])),
  ),
);
await as("service_role", null, async () => {
  await db.query(`select track_business_view($1)`, [biz]);
  await db.query(`select track_business_contact($1, 'viber')`, [biz]);
  await db.query(`select track_business_contact($1, 'viber')`, [biz]);
});
const st = await one(
  `select views, contact_viber from business_daily_stats where business_id=$1`,
  [biz],
);
check(
  "tracking counters",
  st.views === 1 && st.contact_viber === 2,
  JSON.stringify(st),
);
check(
  "stats hidden from other users",
  (
    await as("authenticated", user2, () =>
      db.query(`select * from business_daily_stats`),
    )
  ).rows.length === 0,
);

// --- Price stats ----------------------------------------------------------------
const preset = (
  await one(
    `insert into service_price_items (service_id, name_me, name_en, name_ru, unit) values ($1, 'Odgušenje odvoda', 'Drain unblocking', 'Прочистка канализации', 'job') returning id`,
    [plumber],
  )
).id;
await as("authenticated", owner, async () => {
  await db.query(
    `insert into price_list_items (business_id, service_id, preset_id, name, kind, price_from, unit) values ($1, $2, $3, 'Odgušenje', 'fixed', 30, 'job')`,
    [biz, plumber, preset],
  );
  await db.query(
    `insert into price_list_items (business_id, service_id, name, kind, price_from, price_to, unit) values ($1, $2, 'Zamjena bojlera', 'range', 40, 80, 'job')`,
    [biz, plumber],
  );
  await db.query(
    `insert into price_list_items (business_id, service_id, name, kind, unit) values ($1, $2, 'Procjena', 'free', 'job')`,
    [biz, plumber],
  );
});
check(
  "invalid price rejected",
  await fails(
    as("authenticated", owner, () =>
      db.query(
        `insert into price_list_items (business_id, name, kind, price_from, price_to) values ($1, 'x', 'range', 50, 10)`,
        [biz],
      ),
    ),
  ),
);
await db.query(`select refresh_price_stats()`);
const ps = (
  await db.query(
    `select city_key, price_avg::float, price_min::float, price_max::float, items_count from price_stats where service_id=$1 order by city_key`,
    [plumber],
  )
).rows;
check(
  "price_stats country + city rows",
  ps.length === 2 &&
    ps.every(
      (p) =>
        p.price_avg === 45 &&
        p.price_min === 30 &&
        p.price_max === 80 &&
        p.items_count === 2,
    ),
  JSON.stringify(ps),
);
const quart = await one(
  `select price_p25::float p25, price_median::float med, price_p75::float p75, computed_at from price_stats where service_id=$1 and city_key=0`,
  [plumber],
);
check(
  "price_stats quartiles and computed_at",
  quart.p25 < quart.med && quart.med < quart.p75 && quart.computed_at != null,
  JSON.stringify(quart),
);
const pis = (
  await db.query(`select * from price_item_stats where preset_id=$1`, [preset])
).rows;
check("price_item_stats", pis.length === 2);
check(
  "anon can read price_stats",
  (await as("anon", null, () => db.query(`select * from price_stats`))).rows
    .length === 2,
);
check(
  "cron job registered",
  (await db.query(`select * from cron.job`)).rows.length === 1,
);

// --- Sponsorships ---------------------------------------------------------------
await as("authenticated", admin, () =>
  db.query(
    `insert into sponsorships (business_id, scope, service_id, city_id, ends_at) values ($1, 'service_city', $2, $3, now() + interval '30 days')`,
    [biz, plumber, pg],
  ),
);
check(
  "owner can't create sponsorship",
  await fails(
    as("authenticated", owner, () =>
      db.query(
        `insert into sponsorships (business_id, scope, ends_at) values ($1, 'home', now() + interval '1 day')`,
        [biz],
      ),
    ),
  ),
);
check(
  "anon sees active sponsorship",
  (await as("anon", null, () => db.query(`select * from sponsorships`))).rows
    .length === 1,
);
check(
  "scope fields enforced",
  await fails(
    db.query(
      `insert into sponsorships (business_id, scope, ends_at) values ($1, 'service', now() + interval '1 day')`,
      [biz],
    ),
  ),
);
const checkoutRef = "cs_test_webhookonce";
await as("authenticated", admin, () =>
  db.query(
    `insert into sponsorships (business_id, scope, ends_at, payment_ref) values ($1, 'home', now() + interval '30 days', $2)`,
    [biz, checkoutRef],
  ),
);
check(
  "one checkout session activates one sponsorship",
  await fails(
    as("authenticated", admin, () =>
      db.query(
        `insert into sponsorships (business_id, scope, ends_at, payment_ref) values ($1, 'home', now() + interval '60 days', $2)`,
        [biz, checkoutRef],
      ),
    ),
  ),
);
check(
  "manual payment notes can repeat",
  !(await fails(
    as("authenticated", admin, () =>
      db.query(
        `insert into sponsorships (business_id, scope, city_id, ends_at, payment_ref) values ($1, 'city', $2, now() + interval '10 days', 'uplata')`,
        [biz, pg],
      ),
    ),
  )) &&
    !(await fails(
      as("authenticated", admin, () =>
        db.query(
          `insert into sponsorships (business_id, scope, city_id, ends_at, payment_ref) values ($1, 'city', $2, now() + interval '20 days', 'uplata')`,
          [biz, pg],
        ),
      ),
    )),
);
await as("authenticated", admin, () =>
  db.query(
    `insert into sponsorships (business_id, scope, ends_at, stripe_subscription_id, stripe_customer_id)
     values ($1, 'home', now() + interval '40 days', 'sub_test_once', 'cus_test_once')`,
    [biz],
  ),
);
check(
  "one stripe subscription is one sponsorship",
  await fails(
    as("authenticated", admin, () =>
      db.query(
        `insert into sponsorships (business_id, scope, city_id, ends_at, stripe_subscription_id)
         values ($1, 'city', $2, now() + interval '40 days', 'sub_test_once')`,
        [biz, pg],
      ),
    ),
  ),
);
check(
  "a bad subscription id is rejected",
  await fails(
    db.query(
      `insert into sponsorships (business_id, scope, ends_at, stripe_subscription_id)
       values ($1, 'home', now() + interval '5 days', 'not-a-sub')`,
      [biz],
    ),
  ),
);
check(
  "a new subscription is set to keep renewing",
  (
    await db.query(
      `select cancel_at_period_end from sponsorships where stripe_subscription_id = 'sub_test_once'`,
    )
  ).rows[0].cancel_at_period_end === false,
);
check(
  "owner still can't insert a paid sponsorship",
  await fails(
    as("authenticated", owner, () =>
      db.query(
        `insert into sponsorships (business_id, scope, ends_at, payment_ref) values ($1, 'home', now() + interval '1 day', 'cs_test_owner')`,
        [biz],
      ),
    ),
  ),
);

// --- Inquiries (basic lifecycle) ---------------------------------------------------
const inqOld = await as(
  "authenticated",
  user2,
  async () =>
    (
      await one(
        `insert into inquiries (user_id, service_id, city_id, body, status) values ($1, $2, $3, 'Curi cijev u kupatilu, treba hitno', 'approved') returning id`,
        [user2, plumber, pg],
      )
    ).id,
);
check(
  "author can't reject (moderate) own inquiry",
  await fails(
    as("authenticated", user2, () =>
      db.query(`update inquiries set status='rejected' where id=$1`, [inqOld]),
    ),
  ),
);
await as("authenticated", user2, () =>
  db.query(`update inquiries set status='closed' where id=$1`, [inqOld]),
);
check(
  "author closes inquiry",
  (await one(`select status from inquiries where id=$1`, [inqOld])).status ===
    "closed",
);
check(
  "closed inquiries aren't shown to businesses",
  (
    await as("authenticated", owner, () =>
      db.query(`select id from inquiries where id=$1`, [inqOld]),
    )
  ).rows.length === 0,
);

// --- Storage --------------------------------------------------------------------
check(
  "owner uploads to own folder",
  !(await fails(
    as("authenticated", owner, () =>
      db.query(
        `insert into storage.objects (bucket_id, name) values ('business-photos', $1)`,
        [`${biz}/cover.webp`],
      ),
    ),
  )),
);
check(
  "other user can't upload to that folder",
  await fails(
    as("authenticated", user2, () =>
      db.query(
        `insert into storage.objects (bucket_id, name) values ('business-photos', $1)`,
        [`${biz}/evil.webp`],
      ),
    ),
  ),
);
check(
  "garbage path rejected",
  await fails(
    as("authenticated", owner, () =>
      db.query(
        `insert into storage.objects (bucket_id, name) values ('business-photos', 'not-a-uuid/x.webp')`,
      ),
    ),
  ),
);

// --- Contact privacy -------------------------------------------------------------
check(
  "anon can't read phone column",
  await fails(as("anon", null, () => db.query(`select phone from businesses`))),
);
check(
  "anon reads public columns",
  (
    await as("anon", null, () =>
      db.query(`select id, name from businesses where id=$1`, [biz]),
    )
  ).rows.length === 1,
);
check(
  "anon sees which channels exist",
  (
    await as("anon", null, () =>
      db.query(
        `select has_phone from business_contact_channels where business_id=$1`,
        [biz],
      ),
    )
  ).rows[0]?.has_phone === true,
);
check(
  "anon can't call reveal_business_contact",
  await fails(
    as("anon", null, () =>
      db.query(`select reveal_business_contact($1, 'phone')`, [biz]),
    ),
  ),
);
check(
  "no WhatsApp set: nothing revealed, no fallback to the phone",
  (
    await as("service_role", null, () =>
      db.query(`select reveal_business_contact($1, 'whatsapp') as v`, [biz]),
    )
  ).rows[0].v === null,
);
await db.query(`update businesses set whatsapp='+38267111222' where id=$1`, [
  biz,
]);
const revealed = await as("service_role", null, () =>
  db.query(`select reveal_business_contact($1, 'whatsapp') as v`, [biz]),
);
check(
  "service role reveals contact and counts it",
  revealed.rows[0].v === "+38267111222" &&
    (
      await one(
        `select contact_whatsapp from business_daily_stats where business_id=$1`,
        [biz],
      )
    ).contact_whatsapp === 1,
);

// --- Review photos ----------------------------------------------------------------
await as("authenticated", user2, () =>
  db.query(
    `insert into review_photos (review_id, storage_path) values ($1, $2)`,
    [rev, `${rev}/1.webp`],
  ),
);
check(
  "non-author can't add photos to a review",
  await fails(
    as("authenticated", owner, () =>
      db.query(
        `insert into review_photos (review_id, storage_path) values ($1, $2)`,
        [rev, `${rev}/x.webp`],
      ),
    ),
  ),
);
check(
  "anon sees photos of a published review",
  (
    await as("anon", null, () =>
      db.query(`select id from review_photos where review_id=$1`, [rev]),
    )
  ).rows.length === 1,
);
for (const n of [2, 3, 4, 5])
  await as("authenticated", user2, () =>
    db.query(
      `insert into review_photos (review_id, storage_path) values ($1, $2)`,
      [rev, `${rev}/${n}.webp`],
    ),
  );
check(
  "at most 5 photos per review",
  await fails(
    as("authenticated", user2, () =>
      db.query(
        `insert into review_photos (review_id, storage_path) values ($1, $2)`,
        [rev, `${rev}/6.webp`],
      ),
    ),
  ),
);
check(
  "review photo file must live in that review's folder",
  await fails(
    as("authenticated", user2, () =>
      db.query(
        `insert into review_photos (review_id, storage_path) values ($1, $2)`,
        [rev, `${user2}/1.webp`],
      ),
    ),
  ),
);
const photoBucket = await one(
  `select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'review-photos'`,
);
const photoMimes = JSON.stringify(photoBucket.allowed_mime_types);
check(
  "review-photos is private, 5 MB, and allows jpeg/png/webp/heic",
  photoBucket.public === false &&
    Number(photoBucket.file_size_limit) === 5242880 &&
    photoMimes.includes("image/jpeg") &&
    photoMimes.includes("image/png") &&
    photoMimes.includes("image/webp") &&
    photoMimes.includes("image/heic") &&
    !photoMimes.includes("avif"),
);
check(
  "author uploads to review-photos/{review_id}/, others can't",
  !(await fails(
    as("authenticated", user2, () =>
      db.query(
        `insert into storage.objects (bucket_id, name) values ('review-photos', $1)`,
        [`${rev}/a.webp`],
      ),
    ),
  )) &&
    (await fails(
      as("authenticated", owner, () =>
        db.query(
          `insert into storage.objects (bucket_id, name) values ('review-photos', $1)`,
          [`${rev}/b.webp`],
        ),
      ),
    )) &&
    (await fails(
      as("authenticated", user2, () =>
        db.query(
          `insert into storage.objects (bucket_id, name) values ('review-photos', $1)`,
          [`${user2}/x.webp`],
        ),
      ),
    )),
);
const photoFile = `${rev}/a.webp`;
const readPhoto = (role, uid) =>
  as(role, uid, () =>
    db.query(
      `select name from storage.objects where bucket_id = 'review-photos' and name = $1`,
      [photoFile],
    ),
  );
check(
  "anon reads a photo of a published review",
  (await readPhoto("anon", null)).rows.length === 1,
);
await as("authenticated", admin, () =>
  db.query(`update reviews set status = 'hidden' where id = $1`, [rev]),
);
const stranger = (
  await one(`insert into auth.users default values returning id`)
).id;
check(
  "anon cannot read a photo of a hidden review",
  (await readPhoto("anon", null)).rows.length === 0,
);
check(
  "stranger cannot read a photo of a hidden review",
  (await readPhoto("authenticated", stranger)).rows.length === 0,
);
check(
  "author still reads a photo of their hidden review",
  (await readPhoto("authenticated", user2)).rows.length === 1,
);
check(
  "owner reads a photo of a hidden review on their business",
  (await readPhoto("authenticated", owner)).rows.length === 1,
);
await as("authenticated", admin, () =>
  db.query(`update reviews set status = 'published' where id = $1`, [rev]),
);
await as("authenticated", user2, () =>
  db.query(
    `insert into storage.objects (bucket_id, name) values ('review-photos', $1)`,
    [`${rev}/c.webp`],
  ),
);
await as("authenticated", stranger, () =>
  db.query(
    `delete from storage.objects where bucket_id = 'review-photos' and name = $1`,
    [`${rev}/c.webp`],
  ),
);
check(
  "stranger cannot delete a review photo",
  Boolean(
    await one(`select 1 as ok from storage.objects where name = $1`, [
      `${rev}/c.webp`,
    ]),
  ),
);
await as("authenticated", user2, () =>
  db.query(`delete from storage.objects where name = $1`, [photoFile]),
);
check(
  "author deletes their review photo",
  !(await one(`select 1 as ok from storage.objects where name = $1`, [
    photoFile,
  ])),
);
await as("authenticated", admin, () =>
  db.query(`delete from storage.objects where name = $1`, [`${rev}/c.webp`]),
);
check(
  "admin deletes a review photo",
  !(await one(`select 1 as ok from storage.objects where name = $1`, [
    `${rev}/c.webp`,
  ])),
);

// --- Inquiries -----------------------------------------------------------------------
const customer = (
  await one(
    `insert into auth.users (raw_user_meta_data) values ('{"full_name":"Ana Kupac"}') returning id`,
  )
).id;
const niksic = (await one(`select id from cities where slug='niksic'`)).id;
const newInquiry = (cityId, extra = "") =>
  as(
    "authenticated",
    customer,
    async () =>
      (
        await one(
          `insert into inquiries (user_id, service_id, city_id, body, phone, status${extra ? ", business_id" : ""})
         values ($1, $2, $3, 'Curi bojler u kupatilu, treba zamjena ventila.', '+38269123456', 'approved'${extra ? ", $4" : ""}) returning id`,
          extra
            ? [customer, plumber, cityId, extra]
            : [customer, plumber, cityId],
        )
      ).id,
  );
const inq = await newInquiry(pg);
check(
  "matching business owner sees the inquiry",
  (
    await as("authenticated", owner, () =>
      db.query(`select id from inquiries where id=$1`, [inq]),
    )
  ).rows.length === 1,
);
check(
  "other users don't see it",
  (
    await as("authenticated", user2, () =>
      db.query(`select id from inquiries where id=$1`, [inq]),
    )
  ).rows.length === 0,
);
const inqNk = await newInquiry(niksic);
check(
  "business in another town doesn't see it",
  (
    await as("authenticated", owner, () =>
      db.query(`select id from inquiries where id=$1`, [inqNk]),
    )
  ).rows.length === 0,
);
check(
  "phone isn't readable through the API",
  await fails(
    as("authenticated", owner, () =>
      db.query(`select phone from inquiries where id=$1`, [inq]),
    ),
  ),
);
const revealedInq = await as("authenticated", owner, () =>
  db.query(`select * from reveal_inquiry_contact($1, $2)`, [inq, biz]),
);
check(
  "matching owner reveals phone and name",
  revealedInq.rows[0]?.phone === "+38269123456" &&
    revealedInq.rows[0]?.name === "Ana Kupac",
);
check(
  "non-matching user can't reveal",
  await fails(
    as("authenticated", user2, () =>
      db.query(`select * from reveal_inquiry_contact($1, $2)`, [inq, biz]),
    ),
  ),
);
check(
  "author sees that one business opened the contact",
  (
    await as("authenticated", customer, () =>
      db.query(`select * from inquiry_reveals where inquiry_id=$1`, [inq]),
    )
  ).rows.length === 1,
);
const direct = await newInquiry(niksic, biz);
check(
  "inquiry sent to one business is visible to it regardless of town",
  (
    await as("authenticated", owner, () =>
      db.query(`select id from inquiries where id=$1`, [direct]),
    )
  ).rows.length === 1,
);
await newInquiry(pg);
await newInquiry(pg);
check("inquiry rate limit (5 a day)", await fails(newInquiry(pg)));

// --- Public board and replies (inserts below run as superuser, so the daily cap stays) ---
const board = (
  await one(
    `insert into inquiries (user_id, service_id, city_id, body, phone, budget_eur, preferred_time, status)
     values ($1, $2, $3, 'Treba krecenje dnevne sobe, oko 40 kvadrata.', '+38267111222', 80, 'this_week', 'approved')
     returning id`,
    [customer, plumber, pg],
  )
).id;
const publicRow = await as("anon", null, () =>
  one(`select * from public_inquiries where id=$1`, [board]),
);
check(
  "open inquiry is on the public board without the phone or the seeker",
  publicRow?.body?.includes("krecenje") &&
    publicRow.budget_eur === 80 &&
    publicRow.preferred_time === "this_week" &&
    publicRow.response_count === 0 &&
    publicRow.phone === undefined &&
    publicRow.user_id === undefined,
);
check(
  "anon can't read inquiries or a column the view doesn't have",
  (await fails(
    as("anon", null, () =>
      db.query(`select id from inquiries where id=$1`, [board]),
    ),
  )) &&
    (await fails(
      as("anon", null, () => db.query(`select phone from public_inquiries`)),
    )) &&
    (await fails(
      as("anon", null, () => db.query(`select user_id from public_inquiries`)),
    )),
);
check(
  "direct and closed inquiries stay off the board",
  (
    await as("anon", null, () =>
      db.query(`select id from public_inquiries where id in ($1, $2)`, [
        direct,
        inqOld,
      ]),
    )
  ).rows.length === 0,
);
const stale = (
  await one(
    `insert into inquiries (user_id, service_id, city_id, body, status, created_at)
     values ($1, $2, $3, 'Stari upit koji je istekao prije mjesec.', 'approved', now() - interval '31 days')
     returning id`,
    [customer, plumber, pg],
  )
).id;
check(
  "inquiry older than 30 days leaves the board",
  (
    await as("anon", null, () =>
      db.query(`select id from public_inquiries where id=$1`, [stale]),
    )
  ).rows.length === 0,
);
await db.query(`update inquiries set status='rejected' where id=$1`, [inqNk]);
check(
  "rejected inquiry is not on the public board",
  (
    await as("anon", null, () =>
      db.query(`select id from public_inquiries where id=$1`, [inqNk]),
    )
  ).rows.length === 0,
);
check(
  "matching business can reply once",
  !(await fails(
    as("authenticated", owner, () =>
      db.query(`select respond_to_inquiry($1, $2, $3)`, [
        board,
        biz,
        "Mogu sutra ujutru, dolazim sa alatom.",
      ]),
    ),
  )) &&
    (
      await as("authenticated", customer, () =>
        db.query(`select body from inquiry_responses where inquiry_id=$1`, [
          board,
        ]),
      )
    ).rows[0]?.body?.startsWith("Mogu") &&
    (
      await as("authenticated", owner, () =>
        db.query(`select body from inquiry_responses where inquiry_id=$1`, [
          board,
        ]),
      )
    ).rows.length === 1,
);
check(
  "other users don't read the reply",
  (
    await as("authenticated", user2, () =>
      db.query(`select body from inquiry_responses where inquiry_id=$1`, [
        board,
      ]),
    )
  ).rows.length === 0,
);
check(
  "a second reply is refused",
  await fails(
    as("authenticated", owner, () =>
      db.query(`select respond_to_inquiry($1, $2, $3)`, [
        board,
        biz,
        "Drugi odgovor ne treba da prodje.",
      ]),
    ),
  ),
);
check(
  "non-matching user can't reply",
  await fails(
    as("authenticated", user2, () =>
      db.query(`select respond_to_inquiry($1, $2, $3)`, [
        board,
        biz,
        "Tudji biznis ne odgovara.",
      ]),
    ),
  ),
);
check(
  "reply shorter than 10 characters is refused",
  await fails(
    as("authenticated", owner, () =>
      db.query(`select respond_to_inquiry($1, $2, $3)`, [inq, biz, "kratko"]),
    ),
  ),
);
check(
  "anon doesn't read replies and can't call respond_to_inquiry",
  (
    await as("anon", null, () =>
      db.query(`select inquiry_id from inquiry_responses where inquiry_id=$1`, [
        board,
      ]),
    )
  ).rows.length === 0 &&
    (await fails(
      as("anon", null, () =>
        db.query(`select respond_to_inquiry($1, $2, $3)`, [
          inq,
          biz,
          "Anon ne moze da odgovori.",
        ]),
      ),
    )),
);
check(
  "public board counts the reply and still hides the phone",
  (
    await as("anon", null, () =>
      one(`select response_count from public_inquiries where id=$1`, [board]),
    )
  ).response_count === 1 &&
    (await fails(
      as("authenticated", owner, () =>
        db.query(`select phone from inquiries where id=$1`, [board]),
      ),
    )),
);
await as("authenticated", customer, () =>
  db.query(`update inquiries set budget_eur=10 where id=$1`, [board]),
);
check(
  "author can't rewrite the budget",
  (await one(`select budget_eur from inquiries where id=$1`, [board]))
    .budget_eur === 80,
);
check(
  "budget outside 1..100000 is rejected",
  await fails(
    db.query(`update inquiries set budget_eur=0 where id=$1`, [board]),
  ),
);
check(
  "a business can't insert a reply except through respond_to_inquiry",
  await fails(
    as("authenticated", owner, () =>
      db.query(
        `insert into inquiry_responses (inquiry_id, business_id, body) values ($1, $2, 'Direktno ne smije')`,
        [inq, biz],
      ),
    ),
  ),
);
check(
  "author can't create a pending/other-user inquiry",
  await fails(
    as("authenticated", customer, () =>
      db.query(
        `insert into inquiries (user_id, service_id, city_id, body, status) values ($1, $2, $3, 'aaaaaaaaaaaaaaaaaaaaaaaa', 'approved')`,
        [user2, plumber, pg],
      ),
    ),
  ),
);

// --- Banners ------------------------------------------------------------------------
const banner = (
  await as("authenticated", admin, () =>
    one(
      `insert into banners (service_id, advertiser, title, link_url, ends_at) values ($1, 'Keramika d.o.o.', 'Pločice na akciji', 'https://example.me', now() + interval '30 days') returning id`,
      [plumber],
    ),
  )
).id;
check(
  "users can't create banners",
  await fails(
    as("authenticated", user2, () =>
      db.query(
        `insert into banners (service_id, advertiser, title, link_url, ends_at) values ($1, 'X', 'Y', 'https://x.me', now() + interval '1 day')`,
        [plumber],
      ),
    ),
  ),
);
check(
  "anon sees a running banner",
  (
    await as("anon", null, () =>
      db.query(`select id from banners where id=$1`, [banner]),
    )
  ).rows.length === 1,
);
await as("authenticated", admin, () =>
  db.query(`update banners set status='paused' where id=$1`, [banner]),
);
check(
  "paused banner is hidden from anon",
  (
    await as("anon", null, () =>
      db.query(`select id from banners where id=$1`, [banner]),
    )
  ).rows.length === 0,
);
check(
  "anon can't call track_banner_click",
  await fails(
    as("anon", null, () => db.query(`select track_banner_click($1)`, [banner])),
  ),
);
await db.query(`update banners set status='active' where id=$1`, [banner]);
const clicked = await as("service_role", null, () =>
  one(`select track_banner_click($1) as url`, [banner]),
);
check(
  "click is counted and returns the link",
  clicked.url === "https://example.me" &&
    (await one(`select clicks from banners where id=$1`, [banner])).clicks ===
      1,
);
check(
  "banner scope fields enforced (home banner can't have a service)",
  await fails(
    db.query(
      `insert into banners (scope, service_id, advertiser, title, link_url, ends_at) values ('home', $1, 'X', 'Y', 'https://x.me', now() + interval '1 day')`,
      [plumber],
    ),
  ),
);
let cityBannerError = null;
try {
  await db.query(
    `insert into banners (scope, city_id, advertiser, title, link_url, ends_at) values ('city', $1, 'Xx', 'Yy', 'https://x.me', now() + interval '1 day')`,
    [pg],
  );
} catch (e) {
  cityBannerError = e.message;
}
check("city banner saves", cityBannerError === null, cityBannerError ?? "");
check(
  "banner link must be http(s)",
  await fails(
    db.query(
      `insert into banners (service_id, advertiser, title, link_url, ends_at) values ($1, 'X', 'Y', 'javascript:alert(1)', now() + interval '1 day')`,
      [plumber],
    ),
  ),
);

// --- Import sources are private ---------------------------------------------------
check(
  "anon can't read source_urls",
  await fails(
    as("anon", null, () => db.query(`select source_urls from businesses`)),
  ),
);

// --- Business search -------------------------------------------------------------
// (the business was renamed to "Marko V." above)
const found = await as("anon", null, () =>
  db.query(`select id from search_business_ids('márko')`),
);
check(
  "anon finds active business by name, ignoring diacritics",
  found.rows.some((r) => r.id === biz),
  `${found.rows.length} rows`,
);
check(
  "one-letter queries return nothing",
  (
    await as("anon", null, () =>
      db.query(`select id from search_business_ids('m')`),
    )
  ).rows.length === 0,
);

// --- Hardening -----------------------------------------------------------------------
// Inquiries: a rejected one can't be re-approved by its author, dates are the server's.
const inqRejected = await as(
  "authenticated",
  user2,
  async () =>
    await one(
      `insert into inquiries (user_id, service_id, city_id, body, status, created_at)
       values ($1, $2, $3, 'Treba mi majstor za bojler u stanu.', 'approved', '2000-01-01') returning id, created_at`,
      [user2, plumber, pg],
    ),
);
check(
  "inquiry created_at can't be backdated",
  new Date(inqRejected.created_at).getFullYear() > 2000,
);
await as("authenticated", admin, () =>
  db.query(`update inquiries set status='rejected' where id=$1`, [
    inqRejected.id,
  ]),
);
check(
  "author can't re-approve a rejected inquiry",
  await fails(
    as("authenticated", user2, () =>
      db.query(`update inquiries set status='approved' where id=$1`, [
        inqRejected.id,
      ]),
    ),
  ),
);

// Reviews: a hidden review can't be deleted by its author (and re-posted).
const hiddenReview = await as(
  "authenticated",
  customer,
  async () =>
    (
      await one(
        `insert into reviews (business_id, user_id, rating, body) values ($1, $2, 1, 'Loše iskustvo sa ovim majstorom.') returning id`,
        [biz, customer],
      )
    ).id,
);
await as("authenticated", admin, () =>
  db.query(`update reviews set status='hidden' where id=$1`, [hiddenReview]),
);
await as("authenticated", customer, () =>
  db.query(`delete from reviews where id=$1`, [hiddenReview]),
);
check(
  "author can't delete a review hidden by an admin",
  Boolean(await one(`select id from reviews where id=$1`, [hiddenReview])),
);

// Service, town and photo limits hold for direct API writes.
const extraServices = (
  await db.query(`select id from services where id <> $1 order by id limit 3`, [
    plumber,
  ])
).rows.map((r) => r.id);
await db.query(
  `delete from business_services where business_id=$1 and service_id <> $2`,
  [biz, plumber],
);
await db.query(
  `update business_services set is_primary=true where business_id=$1`,
  [biz],
);
check(
  "at most 3 main services through the API",
  await fails(
    as("authenticated", owner, async () => {
      for (const id of extraServices)
        await db.query(
          `insert into business_services (business_id, service_id, is_primary) values ($1, $2, true)`,
          [biz, id],
        );
    }),
  ),
);
await db.query(
  `delete from business_services where business_id=$1 and service_id <> $2`,
  [biz, plumber],
);
check(
  "photo rows must point into the business's own folder",
  await fails(
    as("authenticated", owner, () =>
      db.query(
        `insert into business_photos (business_id, storage_path) values ($1, $2)`,
        [biz, `${biz}/../../review-photos/x.webp`],
      ),
    ),
  ),
);

// Replacing hours is all-or-nothing, and only for the owner.
await as("authenticated", owner, () =>
  db.query(
    `select set_business_hours($1, '[{"weekday":1,"opens_at":"08:00","closes_at":"16:00"}]')`,
    [biz],
  ),
);
await as("authenticated", owner, () =>
  db
    .query(
      `select set_business_hours($1, '[{"weekday":9,"opens_at":"08:00","closes_at":"16:00"}]')`,
      [biz],
    )
    .catch(() => null),
);
check(
  "failed hours save keeps the old hours",
  (
    await one(
      `select count(*)::int n from business_hours where business_id=$1`,
      [biz],
    )
  ).n === 1,
);
check(
  "other user can't replace hours",
  await fails(
    as("authenticated", user2, () =>
      db.query(`select set_business_hours($1, '[]')`, [biz]),
    ),
  ),
);

// Rate limits: server-only, and they count.
check(
  "anon can't call rate_limit_hit",
  await fails(
    as("anon", null, () => db.query(`select rate_limit_hit('x', 1, 60)`)),
  ),
);
const hits = [];
for (let i = 0; i < 2; i++)
  hits.push(
    (
      await as("service_role", null, () =>
        one(`select rate_limit_hit('test:ip', 1, 60) as ok`),
      )
    ).ok,
  );
check("rate limit allows then blocks", hits[0] === true && hits[1] === false);

// --- Sponsorship order ------------------------------------------------------------
const [homeA, homeB, serviceOne] = (
  await db.query(
    `insert into sponsorships (business_id, scope, service_id, ends_at) values
       ($1, 'home', null, now() + interval '30 days'),
       ($1, 'home', null, now() + interval '30 days'),
       ($1, 'service', $2, now() + interval '30 days')
     returning id`,
    [biz, plumber],
  )
).rows.map((r) => r.id);
await as("authenticated", admin, () =>
  db.query(`select reorder_sponsorships($1)`, [[homeB, homeA]]),
);
const order = (
  await db.query(
    `select id, position from sponsorships where id = any($1) order by position`,
    [[homeA, homeB]],
  )
).rows.map((r) => r.id);
check("admin reorders a placement", order[0] === homeB && order[1] === homeA);
check(
  "can't reorder across placements",
  await fails(
    as("authenticated", admin, () =>
      db.query(`select reorder_sponsorships($1)`, [[homeA, serviceOne]]),
    ),
  ),
);
check(
  "non-admin can't reorder",
  await fails(
    as("authenticated", owner, () =>
      db.query(`select reorder_sponsorships($1)`, [[homeA, homeB]]),
    ),
  ),
);

// --- Inquiry mail -------------------------------------------------------------
const mailPrefs = await one(
  `select locale, email_new_inquiries, email_inquiry_replies, email_unsubscribe_token
   from profiles where id=$1`,
  [customer],
);
check(
  "new profile wants inquiry mail in Montenegrin",
  mailPrefs.locale === "sr-Latn-ME" &&
    mailPrefs.email_new_inquiries === true &&
    mailPrefs.email_inquiry_replies === true &&
    mailPrefs.email_unsubscribe_token != null,
);
const keptToken = mailPrefs.email_unsubscribe_token;
await as("authenticated", customer, () =>
  db.query(
    `update profiles set email_unsubscribe_token = gen_random_uuid(), locale = 'en'
     where id=$1`,
    [customer],
  ),
);
const afterToken = await one(
  `select locale, email_unsubscribe_token from profiles where id=$1`,
  [customer],
);
check(
  "user can set locale but not rotate the unsubscribe token",
  afterToken.locale === "en" &&
    afterToken.email_unsubscribe_token === keptToken,
);
check(
  "locale has to be one we send mail in",
  await fails(
    db.query(`update profiles set locale='de' where id=$1`, [customer]),
  ),
);
const prefUpdate = await as("authenticated", user2, () =>
  db.query(`update profiles set email_inquiry_replies=false where id=$1`, [
    customer,
  ]),
);
check(
  "someone else can't change mail preferences",
  prefUpdate.affectedRows === 0 &&
    (
      await one(`select email_inquiry_replies from profiles where id=$1`, [
        customer,
      ])
    ).email_inquiry_replies === true,
);
await db.query(`update auth.users set email='marko@example.com' where id=$1`, [
  owner,
]);
await db.query(`update auth.users set email='ana@example.com' where id=$1`, [
  customer,
]);
await db.query(`update profiles set locale='sr-Latn-ME' where id=$1`, [
  customer,
]);

const settlement = (
  await one(`select id from cities where parent_city_id=$1 limit 1`, [pg])
).id;
const neighbour = (
  await one(
    `insert into auth.users (email, raw_user_meta_data)
     values ('susjed@example.com', '{"full_name":"Susjed"}') returning id`,
  )
).id;
const neighbourBiz = await as(
  "authenticated",
  neighbour,
  async () =>
    (
      await one(
        `insert into businesses (owner_id, slug, name, city_id)
         values ($1, 'susjed-vodo', 'Susjed vodo', $2) returning id`,
        [neighbour, settlement],
      )
    ).id,
);
await as("authenticated", neighbour, () =>
  db.query(
    `insert into business_services (business_id, service_id, is_primary) values ($1, $2, true)`,
    [neighbourBiz, plumber],
  ),
);
const quiet = (
  await one(
    `insert into auth.users (email) values ('tiho@example.com') returning id`,
  )
).id;
const quietBiz = await as(
  "authenticated",
  quiet,
  async () =>
    (
      await one(
        `insert into businesses (owner_id, slug, name, city_id)
         values ($1, 'tiho-vodo', 'Tiho vodo', $2) returning id`,
        [quiet, pg],
      )
    ).id,
);
await as("authenticated", quiet, () =>
  db.query(
    `insert into business_services (business_id, service_id, is_primary) values ($1, $2, true)`,
    [quietBiz, plumber],
  ),
);
await db.query(`update businesses set status='suspended' where id=$1`, [
  quietBiz,
]);
const ownBiz = await as(
  "authenticated",
  customer,
  async () =>
    (
      await one(
        `insert into businesses (owner_id, slug, name, city_id)
         values ($1, 'ana-vodo', 'Ana vodo', $2) returning id`,
        [customer, pg],
      )
    ).id,
);
await as("authenticated", customer, () =>
  db.query(
    `insert into business_services (business_id, service_id, is_primary) values ($1, $2, true)`,
    [ownBiz, plumber],
  ),
);

const mailInquiry = (
  await one(
    `insert into inquiries (user_id, service_id, city_id, body, phone, urgent, status)
     values ($1, $2, $3, 'Curi cijev ispod sudopere, treba dolazak.', '+38267111000', true, 'approved')
     returning id`,
    [customer, plumber, pg],
  )
).id;
const recipientIds = (
  await as("service_role", null, () =>
    db.query(
      `select business_id, owner_email, locale, direct, urgent
       from inquiry_mail_recipients($1) order by owner_email`,
      [mailInquiry],
    ),
  )
).rows;
check(
  "open inquiry mails the matching active businesses, including a settlement",
  recipientIds.length === 2 &&
    recipientIds
      .map((r) => r.business_id)
      .sort()
      .join() === [biz, neighbourBiz].sort().join() &&
    recipientIds.every((r) => r.urgent === true && r.direct === false) &&
    recipientIds.some((r) => r.owner_email === "marko@example.com"),
);
check(
  "seeker, suspended business and other roles can't list mail recipients",
  (await fails(
    as("authenticated", customer, () =>
      db.query(`select * from inquiry_mail_recipients($1)`, [mailInquiry]),
    ),
  )) &&
    (await fails(
      as("anon", null, () =>
        db.query(`select * from inquiry_mail_recipients($1)`, [mailInquiry]),
      ),
    )),
);
const settlementInquiry = (
  await one(
    `insert into inquiries (user_id, service_id, city_id, body, status)
     values ($1, $2, $3, 'Treba vodoinstalater u naselju, curi slavina.', 'approved')
     returning id`,
    [customer, plumber, settlement],
  )
).id;
check(
  "a request in a settlement also reaches the municipality business",
  (
    await as("service_role", null, () =>
      db.query(`select business_id from inquiry_mail_recipients($1)`, [
        settlementInquiry,
      ]),
    )
  ).rows.some((r) => r.business_id === biz),
);
await db.query(`update profiles set email_new_inquiries=false where id=$1`, [
  owner,
]);
check(
  "a business that turned mail off is left out",
  !(
    await as("service_role", null, () =>
      db.query(`select business_id from inquiry_mail_recipients($1)`, [
        mailInquiry,
      ]),
    )
  ).rows.some((r) => r.business_id === biz),
);
await db.query(`update profiles set email_new_inquiries=true where id=$1`, [
  owner,
]);
const directMail = (
  await one(
    `insert into inquiries (user_id, service_id, city_id, business_id, body, status)
     values ($1, $2, $3, $4, 'Molim samo ovaj biznis, curi bojler.', 'approved')
     returning id`,
    [customer, plumber, niksic, biz],
  )
).id;
const directRecipients = (
  await as("service_role", null, () =>
    db.query(`select business_id, direct from inquiry_mail_recipients($1)`, [
      directMail,
    ]),
  )
).rows;
check(
  "a direct inquiry mails only that business",
  directRecipients.length === 1 &&
    directRecipients[0].business_id === biz &&
    directRecipients[0].direct === true,
);
await db.query(
  `insert into inquiry_responses (inquiry_id, business_id, body)
   values ($1, $2, 'Dolazim sutra ujutru sa alatom.')`,
  [mailInquiry, biz],
);
const replyMail = (
  await as("service_role", null, () =>
    db.query(
      `select seeker_email, business_name, locale from inquiry_reply_mail($1, $2)`,
      [mailInquiry, biz],
    ),
  )
).rows;
check(
  "a reply is mailed to the seeker",
  replyMail.length === 1 &&
    replyMail[0].seeker_email === "ana@example.com" &&
    replyMail[0].business_name === "Marko V." &&
    replyMail[0].locale === "sr-Latn-ME",
);
await db.query(`update profiles set email_inquiry_replies=false where id=$1`, [
  customer,
]);
check(
  "a seeker who turned replies off gets no mail row",
  (
    await as("service_role", null, () =>
      db.query(`select seeker_id from inquiry_reply_mail($1, $2)`, [
        mailInquiry,
        biz,
      ]),
    )
  ).rows.length === 0,
);
await db.query(`update profiles set email_inquiry_replies=true where id=$1`, [
  customer,
]);

const sendKey = `inquiry_new:${mailInquiry}:${biz}`;
const claimed = await as("service_role", null, () =>
  one(`select claim_email_send($1, 'inquiry_new', $2, $3, $4) as ok`, [
    sendKey,
    owner,
    mailInquiry,
    biz,
  ]),
);
const claimedAgain = await as("service_role", null, () =>
  one(`select claim_email_send($1, 'inquiry_new', $2, $3, $4) as ok`, [
    sendKey,
    owner,
    mailInquiry,
    biz,
  ]),
);
check(
  "the same mail can be claimed only once",
  claimed.ok === true &&
    claimedAgain.ok === false &&
    (
      await one(
        `select count(*)::int n from email_sends where idempotency_key=$1`,
        [sendKey],
      )
    ).n === 1,
);
check(
  "a bad mail kind is not recorded",
  (
    await as("service_role", null, () =>
      one(
        `select claim_email_send('bad-kind', 'newsletter', $1, $2, $3) as ok`,
        [owner, mailInquiry, biz],
      ),
    )
  ).ok === false,
);
check(
  "the recipient can read their send log and others can't",
  (
    await as("authenticated", owner, () =>
      db.query(`select id from email_sends where idempotency_key=$1`, [
        sendKey,
      ]),
    )
  ).rows.length === 1 &&
    (
      await as("authenticated", customer, () =>
        db.query(`select id from email_sends where idempotency_key=$1`, [
          sendKey,
        ]),
      )
    ).rows.length === 0 &&
    (await as("anon", null, () => db.query(`select id from email_sends`))).rows
      .length === 0,
);
check(
  "a user can't insert a send log",
  await fails(
    as("authenticated", owner, () =>
      db.query(
        `insert into email_sends (idempotency_key, kind, recipient_id)
         values ('forged', 'inquiry_new', $1)`,
        [owner],
      ),
    ),
  ),
);
await as("service_role", null, () =>
  db.query(`select mark_email_sent($1)`, [sendKey]),
);
check(
  "marking a send records the time once",
  (
    await one(
      `select sent_at is not null as sent from email_sends where idempotency_key=$1`,
      [sendKey],
    )
  ).sent === true,
);
check(
  "anon can turn reply mail off with the token, and a second call stays off",
  (
    await as("anon", null, () =>
      one(`select unsubscribe_email($1::uuid, 'inquiry_reply') as ok`, [
        keptToken,
      ]),
    )
  ).ok === true &&
    (
      await one(`select email_inquiry_replies from profiles where id=$1`, [
        customer,
      ])
    ).email_inquiry_replies === false &&
    (
      await as("anon", null, () =>
        one(`select unsubscribe_email($1::uuid, 'inquiry_reply') as ok`, [
          keptToken,
        ]),
      )
    ).ok === true,
);
check(
  "a random token or kind does not unsubscribe anyone",
  (
    await as("anon", null, () =>
      one(
        `select unsubscribe_email('00000000-0000-4000-8000-000000000000', 'inquiry_new') as ok`,
      ),
    )
  ).ok === false &&
    (
      await as("anon", null, () =>
        one(`select unsubscribe_email($1::uuid, 'newsletter') as ok`, [
          keptToken,
        ]),
      )
    ).ok === false &&
    (
      await one(`select email_new_inquiries from profiles where id=$1`, [
        customer,
      ])
    ).email_new_inquiries === true,
);

// --- Direct messages --------------------------------------------------------
const messageFail = async (role, uid, sql, params) => {
  try {
    await as(role, uid, () => db.query(sql, params));
    return "";
  } catch (e) {
    return String(e.message ?? e);
  }
};

const thread = (
  await as("authenticated", customer, () =>
    one(`select open_conversation($1) as id`, [biz]),
  )
).id;
const threadAgain = (
  await as("authenticated", customer, () =>
    one(`select open_conversation($1) as id`, [biz]),
  )
).id;
check(
  "one thread per person and business",
  Boolean(thread) && thread === threadAgain,
);
check(
  "the owner can't open a thread with their own business",
  (
    await messageFail("authenticated", owner, `select open_conversation($1)`, [
      biz,
    ])
  ).includes("not_allowed"),
);
check(
  "anon can't open a thread",
  (await messageFail("anon", null, `select open_conversation($1)`, [biz]))
    .length > 0,
);
await db.query(`update businesses set status='suspended' where id=$1`, [biz]);
const otherCustomer = (
  await one(`insert into auth.users default values returning id`)
).id;
check(
  "a suspended business can't be messaged",
  (
    await messageFail(
      "authenticated",
      otherCustomer,
      `select open_conversation($1)`,
      [biz],
    )
  ).includes("not_allowed"),
);
await db.query(`update businesses set status='active' where id=$1`, [biz]);
check(
  "only the two parties and an admin can read the thread",
  (await fails(
    as("anon", null, () =>
      db.query(`select id from conversations where id=$1`, [thread]),
    ),
  )) &&
    (
      await as("authenticated", user2, () =>
        db.query(`select id from conversations where id=$1`, [thread]),
      )
    ).rows.length === 0 &&
    (
      await as("authenticated", customer, () =>
        db.query(`select id from conversations where id=$1`, [thread]),
      )
    ).rows.length === 1 &&
    (
      await as("authenticated", owner, () =>
        db.query(`select id from conversations where id=$1`, [thread]),
      )
    ).rows.length === 1 &&
    (
      await as("authenticated", admin, () =>
        db.query(`select id from conversations where id=$1`, [thread]),
      )
    ).rows.length === 1,
);
check(
  "a party can't insert a message except through send_message",
  (await fails(
    as("authenticated", customer, () =>
      db.query(
        `insert into messages (conversation_id, sender_id, body) values ($1, $2, 'Direktno ne smije')`,
        [thread, customer],
      ),
    ),
  )) &&
    (await fails(
      as("authenticated", customer, () =>
        db.query(`update conversations set user_unread=9 where id=$1`, [
          thread,
        ]),
      ),
    )),
);
check(
  "an empty or oversized message is rejected",
  (
    await messageFail(
      "authenticated",
      customer,
      `select send_message($1, $2)`,
      [thread, "   "],
    )
  ).includes("invalid_body") &&
    (
      await messageFail(
        "authenticated",
        customer,
        `select send_message($1, $2)`,
        [thread, "a".repeat(2001)],
      )
    ).includes("invalid_body"),
);
check(
  "a stranger can't write in the thread",
  (
    await messageFail("authenticated", user2, `select send_message($1, $2)`, [
      thread,
      "Zdravo",
    ])
  ).includes("not_allowed"),
);
const firstMessage = (
  await as("authenticated", customer, () =>
    one(`select send_message($1, $2) as id`, [
      thread,
      "  Zdravo, da li radite u subotu?  ",
    ]),
  )
).id;
const stored = await one(
  `select body, business_unread, user_unread, last_message_body from messages m join conversations c on c.id=m.conversation_id where m.id=$1`,
  [firstMessage],
);
check(
  "the message is trimmed and counts as unread for the business",
  stored.body === "Zdravo, da li radite u subotu?" &&
    stored.business_unread === 1 &&
    stored.user_unread === 0 &&
    stored.last_message_body === "Zdravo, da li radite u subotu?",
);
check(
  "only the two parties can read the message",
  (
    await as("authenticated", customer, () =>
      db.query(`select body from messages where id=$1`, [firstMessage]),
    )
  ).rows.length === 1 &&
    (
      await as("authenticated", owner, () =>
        db.query(`select body from messages where id=$1`, [firstMessage]),
      )
    ).rows.length === 1 &&
    (
      await as("authenticated", user2, () =>
        db.query(`select id from messages where id=$1`, [firstMessage]),
      )
    ).rows.length === 0 &&
    (await fails(
      as("anon", null, () =>
        db.query(`select id from messages where id=$1`, [firstMessage]),
      ),
    )),
);
const ownerInbox = (
  await as("authenticated", owner, () =>
    db.query(
      `select user_name, unread, role from my_conversations() where id=$1`,
      [thread],
    ),
  )
).rows;
const seekerInbox = (
  await as("authenticated", customer, () =>
    db.query(`select unread, role from my_conversations() where id=$1`, [
      thread,
    ]),
  )
).rows;
check(
  "each side sees the thread with their own unread count",
  ownerInbox.length === 1 &&
    ownerInbox[0].role === "business" &&
    ownerInbox[0].user_name === "Ana Kupac" &&
    ownerInbox[0].unread === 1 &&
    seekerInbox.length === 1 &&
    seekerInbox[0].role === "user" &&
    seekerInbox[0].unread === 0 &&
    (
      await as("authenticated", user2, () =>
        db.query(`select id from my_conversations()`),
      )
    ).rows.length === 0,
);
await as("authenticated", owner, () =>
  db.query(`select send_message($1, $2)`, [thread, "Da, radimo od 9."]),
);
check(
  "a reply unreads the customer and clears the business",
  (
    await one(
      `select user_unread, business_unread from conversations where id=$1`,
      [thread],
    )
  ).user_unread === 1 &&
    (
      await one(`select business_unread from conversations where id=$1`, [
        thread,
      ])
    ).business_unread === 0,
);
await as("authenticated", customer, () =>
  db.query(`select mark_conversation_read($1)`, [thread]),
);
check(
  "marking read clears only that side",
  (await one(`select user_unread from conversations where id=$1`, [thread]))
    .user_unread === 0 &&
    (
      await messageFail(
        "authenticated",
        user2,
        `select mark_conversation_read($1)`,
        [thread],
      )
    ).includes("not_allowed"),
);
const toOwner = (
  await as("service_role", null, () =>
    db.query(
      `select recipient_email, for_business, business_name from message_mail($1)`,
      [firstMessage],
    ),
  )
).rows;
check(
  "a customer message is mailed to the business",
  toOwner.length === 1 &&
    toOwner[0].recipient_email === "marko@example.com" &&
    toOwner[0].for_business === true &&
    toOwner[0].business_name === "Marko V.",
);
await db.query(`update profiles set email_messages=false where id=$1`, [owner]);
check(
  "a business that turned message mail off is left out",
  (
    await as("service_role", null, () =>
      db.query(`select recipient_id from message_mail($1)`, [firstMessage]),
    )
  ).rows.length === 0,
);
await db.query(`update profiles set email_messages=true where id=$1`, [owner]);
check(
  "the customer and anon can't read the mail recipient",
  (
    await messageFail(
      "authenticated",
      customer,
      `select recipient_email from message_mail($1)`,
      [firstMessage],
    )
  ).length > 0 &&
    (
      await messageFail(
        "anon",
        null,
        `select recipient_email from message_mail($1)`,
        [firstMessage],
      )
    ).length > 0,
);
const messageKey = `message:${firstMessage}`;
const messageClaim = await as("service_role", null, () =>
  one(`select claim_email_send($1, 'message', $2, null, $3) as ok`, [
    messageKey,
    owner,
    biz,
  ]),
);
const messageClaimAgain = await as("service_role", null, () =>
  one(`select claim_email_send($1, 'message', $2, null, $3) as ok`, [
    messageKey,
    owner,
    biz,
  ]),
);
check(
  "a message mail can be claimed only once",
  messageClaim.ok === true && messageClaimAgain.ok === false,
);
const keptMessageToken = (
  await one(`select email_unsubscribe_token from profiles where id=$1`, [
    customer,
  ])
).email_unsubscribe_token;
check(
  "the message unsubscribe link turns message mail off",
  (
    await as("anon", null, () =>
      one(`select unsubscribe_email($1::uuid, 'message') as ok`, [
        keptMessageToken,
      ]),
    )
  ).ok === true &&
    (await one(`select email_messages from profiles where id=$1`, [customer]))
      .email_messages === false,
);
await db.query(`update profiles set email_messages=true where id=$1`, [
  customer,
]);
let blocked = false;
for (let i = 0; i < 40; i++) {
  const err = await messageFail(
    "authenticated",
    customer,
    `select send_message($1, $2)`,
    [thread, `poruka ${i}`],
  );
  if (err) {
    blocked = err.includes("rate_limited");
    break;
  }
}
const sentByCustomer = (
  await one(
    `select count(*)::int n from messages where sender_id=$1 and created_at > now() - interval '1 hour'`,
    [customer],
  )
).n;
check(
  "a person can send 30 messages an hour",
  blocked && sentByCustomer === 30,
  String(sentByCustomer),
);

// --- Phone notifications ------------------------------------------------------
const bizToken = "ExponentPushToken[bizownertoken123456]";
const mobileToken = "ExponentPushToken[seekertoken12345678]";
const otherToken = "ExponentPushToken[othertoken123456789]";
const pushPrefs = await one(
  `select push_new_inquiries, push_inquiry_replies, push_messages from profiles where id=$1`,
  [owner],
);
check(
  "a new profile wants phone alerts",
  pushPrefs.push_new_inquiries === true &&
    pushPrefs.push_inquiry_replies === true &&
    pushPrefs.push_messages === true,
);
const pushStolen = await as("authenticated", user2, () =>
  db.query(`update profiles set push_messages=false where id=$1`, [owner]),
);
check(
  "someone else can't change phone alerts",
  pushStolen.affectedRows === 0 &&
    (await one(`select push_messages from profiles where id=$1`, [owner]))
      .push_messages === true,
);
check(
  "a person can't insert a push token as a row",
  await fails(
    as("authenticated", owner, () =>
      db.query(
        `insert into device_push_tokens (user_id, token, app, platform)
         values ($1, $2, 'biz', 'ios')`,
        [owner, bizToken],
      ),
    ),
  ),
);
check(
  "registering needs a signed-in person and a real Expo token",
  (await fails(
    as("anon", null, () =>
      db.query(`select register_device_push_token($1, 'biz', 'ios')`, [
        bizToken,
      ]),
    ),
  )) &&
    (await fails(
      as("authenticated", owner, () =>
        db.query(`select register_device_push_token($1, 'biz', 'ios')`, [
          "not-a-token",
        ]),
      ),
    )) &&
    (await fails(
      as("authenticated", owner, () =>
        db.query(`select register_device_push_token($1, 'web', 'ios')`, [
          bizToken,
        ]),
      ),
    )),
);
await as("authenticated", owner, () =>
  db.query(`select register_device_push_token($1, 'biz', 'ios')`, [bizToken]),
);
await as("authenticated", owner, () =>
  db.query(`select register_device_push_token($1, 'mobile', 'ios')`, [
    mobileToken,
  ]),
);
await as("authenticated", customer, () =>
  db.query(`select register_device_push_token($1, 'mobile', 'android')`, [
    otherToken,
  ]),
);
const ownTokens = await as("authenticated", owner, () =>
  db.query(`select token, app from device_push_tokens order by app`),
);
const hiddenTokens = await as("authenticated", customer, () =>
  db.query(`select token from device_push_tokens where user_id=$1`, [owner]),
);
check(
  "a person reads only their own push tokens",
  ownTokens.rows.length === 2 && hiddenTokens.rows.length === 0,
);
await db.query(
  `update device_push_tokens set last_seen = now() - interval '2 days' where token=$1`,
  [bizToken],
);
await as("authenticated", customer, () =>
  db.query(`select register_device_push_token($1, 'mobile', 'android')`, [
    bizToken,
  ]),
);
const moved = await one(
  `select user_id, app, platform, last_seen > now() - interval '1 minute' as fresh
   from device_push_tokens where token=$1`,
  [bizToken],
);
check(
  "the same phone moves to the account that just signed in",
  moved.user_id === customer &&
    moved.app === "mobile" &&
    moved.platform === "android" &&
    moved.fresh === true,
);
await as("authenticated", owner, () =>
  db.query(`select register_device_push_token($1, 'biz', 'ios')`, [bizToken]),
);
const inquiryPush = (
  await as("service_role", null, () =>
    db.query(
      `select business_id, owner_id, tokens from inquiry_push_recipients($1)`,
      [mailInquiry],
    ),
  )
).rows;
check(
  "a matching business with the Biz app is notified, not the seeker app",
  inquiryPush.length === 1 &&
    inquiryPush[0].business_id === biz &&
    inquiryPush[0].owner_id === owner &&
    sameTokens(inquiryPush[0].tokens, [bizToken]),
);
await db.query(`update profiles set push_new_inquiries=false where id=$1`, [
  owner,
]);
check(
  "turning inquiry alerts off leaves that business out",
  (
    await as("service_role", null, () =>
      db.query(`select business_id from inquiry_push_recipients($1)`, [
        mailInquiry,
      ]),
    )
  ).rows.length === 0,
);
await db.query(`update profiles set push_new_inquiries=true where id=$1`, [
  owner,
]);
check(
  "seekers and visitors can't list push recipients",
  (await fails(
    as("authenticated", owner, () =>
      db.query(`select * from inquiry_push_recipients($1)`, [mailInquiry]),
    ),
  )) &&
    (await fails(
      as("anon", null, () =>
        db.query(`select * from inquiry_reply_push($1, $2)`, [
          mailInquiry,
          biz,
        ]),
      ),
    )) &&
    (await fails(
      as("authenticated", customer, () =>
        db.query(`select * from message_push($1)`, [firstMessage]),
      ),
    )),
);
const replyPush = (
  await as("service_role", null, () =>
    db.query(`select seeker_id, tokens from inquiry_reply_push($1, $2)`, [
      mailInquiry,
      biz,
    ]),
  )
).rows;
check(
  "a reply notifies the seeker's phone, not the business app",
  replyPush.length === 1 &&
    replyPush[0].seeker_id === customer &&
    sameTokens(replyPush[0].tokens, [otherToken]),
);
await db.query(`update profiles set push_inquiry_replies=false where id=$1`, [
  customer,
]);
check(
  "turning reply alerts off leaves the seeker out",
  (
    await as("service_role", null, () =>
      db.query(`select seeker_id from inquiry_reply_push($1, $2)`, [
        mailInquiry,
        biz,
      ]),
    )
  ).rows.length === 0,
);
const toBiz = (
  await as("service_role", null, () =>
    db.query(
      `select recipient_id, for_business, tokens from message_push($1)`,
      [firstMessage],
    ),
  )
).rows;
check(
  "a customer message notifies the business app",
  toBiz.length === 1 &&
    toBiz[0].recipient_id === owner &&
    toBiz[0].for_business === true &&
    sameTokens(toBiz[0].tokens, [bizToken]),
);
const ownerReplyId = (
  await one(
    `select id from messages where conversation_id=$1 and sender_id=$2 order by created_at desc limit 1`,
    [thread, owner],
  )
).id;
const toSeeker = (
  await as("service_role", null, () =>
    db.query(
      `select recipient_id, for_business, tokens from message_push($1)`,
      [ownerReplyId],
    ),
  )
).rows;
check(
  "a business reply notifies the seeker app",
  toSeeker.length === 1 &&
    toSeeker[0].recipient_id === customer &&
    toSeeker[0].for_business === false &&
    sameTokens(toSeeker[0].tokens, [otherToken]),
);
await db.query(`update profiles set push_messages=false where id=$1`, [owner]);
check(
  "turning message alerts off leaves that phone out",
  (
    await as("service_role", null, () =>
      db.query(`select recipient_id from message_push($1)`, [firstMessage]),
    )
  ).rows.length === 0,
);
await as("authenticated", customer, () =>
  db.query(`select unregister_device_push_token($1)`, [bizToken]),
);
const stillThere = await one(
  `select user_id from device_push_tokens where token=$1`,
  [bizToken],
);
check("someone else can't remove a push token", stillThere.user_id === owner);
await as("authenticated", owner, () =>
  db.query(`select unregister_device_push_token($1)`, [bizToken]),
);
check(
  "signing out removes that person's token",
  (
    await one(`select count(*)::int n from device_push_tokens where token=$1`, [
      bizToken,
    ])
  ).n === 0 &&
    (await fails(
      as("anon", null, () =>
        db.query(`select unregister_device_push_token($1)`, [otherToken]),
      ),
    )),
);

function sameTokens(value, expected) {
  const list = Array.isArray(value) ? value : [];
  return (
    list.length === expected.length && expected.every((t) => list.includes(t))
  );
}

const synth = (
  await one(
    `insert into auth.users (email) values ('synth@korisnik.trazim.me') returning id`,
  )
).id;
const normal = (
  await one(
    `insert into auth.users (email) values ('normal-mail@example.com') returning id`,
  )
).id;
check(
  "bad username is rejected",
  await fails(
    db.query(`update profiles set username='No' where id=$1`, [synth]),
  ),
);
await db.query(`update profiles set username='ana-vodo' where id=$1`, [synth]);
check(
  "owner can't rename the login",
  await fails(
    as("authenticated", synth, () =>
      db.query(`update profiles set username='ana-druga' where id=$1`, [synth]),
    ),
  ),
);
await as("authenticated", admin, () =>
  db.query(`update profiles set username='ana-admin' where id=$1`, [synth]),
);
check(
  "admin can set a username",
  (await one(`select username from profiles where id=$1`, [synth])).username ===
    "ana-admin",
);
check(
  "usernames are unique",
  await fails(
    db.query(`update profiles set username='ana-admin' where id=$1`, [normal]),
  ),
);

const synthBiz = (
  await one(
    `insert into businesses (owner_id, slug, name, city_id, status, moderated_at)
     values ($1, 'ana-synth', 'Ana synth', $2, 'active', now()) returning id`,
    [synth, pg],
  )
).id;
const normalBiz = (
  await one(
    `insert into businesses (owner_id, slug, name, city_id, status, moderated_at)
     values ($1, 'normal-mail', 'Normal mail', $2, 'active', now()) returning id`,
    [normal, pg],
  )
).id;
await db.query(
  `insert into business_services (business_id, service_id, is_primary) values
     ($1, $3, true), ($2, $3, true)`,
  [synthBiz, normalBiz, plumber],
);
const synthInquiry = (
  await one(
    `insert into inquiries (user_id, service_id, city_id, body, phone, status)
     values ($1, $2, $3, 'Treba vodoinstalater za sudoperu danas.', '+38267111999', 'approved')
     returning id`,
    [customer, plumber, pg],
  )
).id;
const mailed = (
  await as("service_role", null, () =>
    db.query(`select owner_email from inquiry_mail_recipients($1)`, [
      synthInquiry,
    ]),
  )
).rows.map((r) => r.owner_email);
check(
  "username account is left out of inquiry mail",
  mailed.includes("normal-mail@example.com") &&
    !mailed.includes("synth@korisnik.trazim.me"),
);

const payToken = "a".repeat(43);
await as("authenticated", admin, () =>
  db.query(
    `insert into payment_links (token, business_id, scope, term, service_id, created_by)
     values ($1, $2, 'service', 'month', $3, $4)`,
    [payToken, synthBiz, plumber, admin],
  ),
);
check(
  "anon can't read payment links",
  await fails(
    as("anon", null, () => db.query(`select token from payment_links`)),
  ),
);
check(
  "the owner can't read payment links",
  (
    await as("authenticated", synth, () =>
      db.query(`select token from payment_links`),
    )
  ).rows.length === 0,
);
check(
  "admin can read the payment link",
  (
    await as("authenticated", admin, () =>
      db.query(`select token from payment_links where business_id=$1`, [
        synthBiz,
      ]),
    )
  ).rows[0]?.token === payToken,
);
check(
  "payment token has to be 43 unguessable characters",
  await fails(
    as("authenticated", admin, () =>
      db.query(
        `insert into payment_links (token, business_id, scope, term, city_id)
         values ('short', $1, 'city', 'year', $2)`,
        [synthBiz, pg],
      ),
    ),
  ),
);

console.log(failures ? `\n${failures} FAILED` : "\nAll checks passed");
process.exit(failures ? 1 : 0);
