-- Optional budget on a job request, one written reply per business, and a
-- public projection of open broadcast inquiries. The phone, the author and
-- direct (one-business) requests stay off that projection.

alter table public.inquiries
  add column budget_eur integer check (budget_eur between 1 and 100000);

-- Same column list as before, plus the budget. The phone stays revoked.
revoke select on public.inquiries from anon, authenticated;
grant select (
  id, user_id, service_id, city_id, body, answers, urgent, status, created_at,
  closed_at, preferred_time, business_id, budget_eur
) on public.inquiries to authenticated;

-- The author can only close. The budget is part of what was sent.
create or replace function public.guard_inquiry_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or public.is_admin() then
    return new;
  end if;
  if old.status <> 'approved' or new.status not in ('approved', 'closed') then
    raise exception 'not_allowed';
  end if;
  new.user_id = old.user_id;
  new.service_id = old.service_id;
  new.city_id = old.city_id;
  new.body = old.body;
  new.answers = old.answers;
  new.urgent = old.urgent;
  new.phone = old.phone;
  new.preferred_time = old.preferred_time;
  new.business_id = old.business_id;
  new.budget_eur = old.budget_eur;
  new.created_at = old.created_at;
  new.closed_at = case when new.status = 'closed' then coalesce(old.closed_at, now()) else old.closed_at end;
  return new;
end;
$$;

create index inquiries_open_board_idx on public.inquiries (created_at desc)
  where status = 'approved' and closed_at is null and business_id is null;

-- One reply per business. The seeker reads it and contacts that business;
-- other businesses don't see each other's replies.
create table public.inquiry_responses (
  inquiry_id uuid not null references public.inquiries (id) on delete cascade,
  business_id uuid not null references public.businesses (id) on delete cascade,
  body text not null check (char_length(body) between 10 and 2000),
  created_at timestamptz not null default now(),
  primary key (inquiry_id, business_id)
);

create index inquiry_responses_business_id_idx on public.inquiry_responses (business_id);

alter table public.inquiry_responses enable row level security;

-- Visitors may query the table; the policy below returns nothing to them.
-- Writes stay closed (no insert/update/delete policy).
grant select on public.inquiry_responses to anon, authenticated;

-- Security definer so the policy can see the author without giving visitors
-- a grant on inquiries (that table still holds the phone).
create or replace function public.is_inquiry_author(p_inquiry_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.inquiries
    where id = p_inquiry_id and user_id = (select auth.uid())
  )
$$;

revoke all on function public.is_inquiry_author(uuid) from public;
grant execute on function public.is_inquiry_author(uuid) to anon, authenticated;

create policy "Inquiry responses: parties read" on public.inquiry_responses for select
  using (
    public.owns_business(business_id)
    or public.is_inquiry_author(inquiry_id)
    or public.is_admin()
  );

-- Inserts go through the function so a business can reply only to a job it
-- matches, and only once. No update or delete.
create or replace function public.respond_to_inquiry(
  p_inquiry_id uuid,
  p_business_id uuid,
  p_body text
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  clean text := btrim(p_body);
begin
  if (select auth.uid()) is null then
    raise exception 'not_allowed';
  end if;
  if clean is null or char_length(clean) < 10 or char_length(clean) > 2000 then
    raise exception 'invalid_body';
  end if;
  if not public.inquiry_matches_business(p_inquiry_id, p_business_id) then
    raise exception 'not_allowed';
  end if;
  if exists (
    select 1 from public.inquiry_responses
    where inquiry_id = p_inquiry_id and business_id = p_business_id
  ) then
    raise exception 'already_replied';
  end if;
  insert into public.inquiry_responses (inquiry_id, business_id, body)
  values (p_inquiry_id, p_business_id, clean);
  return p_inquiry_id;
end;
$$;

revoke all on function public.respond_to_inquiry(uuid, uuid, text) from public, anon;
grant execute on function public.respond_to_inquiry(uuid, uuid, text) to authenticated;

-- Runs as the owner, like public_reviews, so visitors can read the job text
-- without a grant on inquiries (which still holds the phone and the author).
create view public.public_inquiries
with (security_barrier = true, security_invoker = false) as
select
  i.id,
  i.service_id,
  i.city_id,
  i.body,
  i.urgent,
  i.preferred_time,
  i.budget_eur,
  i.created_at,
  (
    select count(*)::integer
    from public.inquiry_responses r
    where r.inquiry_id = i.id
  ) as response_count
from public.inquiries i
where i.status = 'approved'
  and i.closed_at is null
  and i.business_id is null
  and i.created_at > now() - interval '30 days';

revoke all on table public.public_inquiries from public, anon, authenticated;
grant select on table public.public_inquiries to anon, authenticated;
