-- Mail about inquiries. Each person can turn the two kinds off. A stable
-- token lets the footer link work without a login. email_sends is claimed
-- before the provider call, so a retry of the same event cannot send twice.

alter table public.profiles
  add column locale text not null default 'sr-Latn-ME'
    check (locale in ('sr-Latn-ME', 'en', 'ru')),
  add column email_new_inquiries boolean not null default true,
  add column email_inquiry_replies boolean not null default true,
  add column email_unsubscribe_token uuid not null default gen_random_uuid() unique;

-- The link in a message already sent has to keep working.
create or replace function public.protect_unsubscribe_token()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null
     and new.email_unsubscribe_token is distinct from old.email_unsubscribe_token then
    new.email_unsubscribe_token := old.email_unsubscribe_token;
  end if;
  return new;
end;
$$;

create trigger profiles_protect_unsubscribe_token
  before update on public.profiles
  for each row execute function public.protect_unsubscribe_token();

create table public.email_sends (
  id uuid primary key default gen_random_uuid(),
  idempotency_key text not null unique,
  kind text not null check (kind in ('inquiry_new', 'inquiry_reply')),
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  inquiry_id uuid references public.inquiries (id) on delete set null,
  business_id uuid references public.businesses (id) on delete set null,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);

create index email_sends_recipient_id_idx on public.email_sends (recipient_id);

alter table public.email_sends enable row level security;

create policy "Email sends: read own" on public.email_sends
  for select to authenticated
  using (recipient_id = (select auth.uid()) or public.is_admin());

revoke all on public.email_sends from public, anon, authenticated;
grant select on public.email_sends to anon, authenticated;

-- Active businesses that match this open inquiry and still want the mail.
-- Same service and town as the panel (a municipality includes its
-- settlements), plus an inquiry addressed to one business. The author is
-- not notified about their own request.
create or replace function public.inquiry_mail_recipients(p_inquiry_id uuid)
returns table (
  business_id uuid,
  business_name text,
  owner_id uuid,
  locale text,
  unsubscribe_token uuid,
  owner_email text,
  service_name_me text,
  service_name_en text,
  service_name_ru text,
  city_name_me text,
  city_name_en text,
  city_name_ru text,
  city_locative_me text,
  urgent boolean,
  direct boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    b.id,
    b.name,
    b.owner_id,
    p.locale,
    p.email_unsubscribe_token,
    u.email,
    s.name_me,
    s.name_en,
    s.name_ru,
    c.name_me,
    c.name_en,
    c.name_ru,
    c.name_locative_me,
    i.urgent,
    coalesce(i.business_id = b.id, false)
  from public.inquiries i
  join public.businesses b
    on b.status = 'active'
   and b.owner_id is not null
   and b.owner_id <> i.user_id
  join public.profiles p
    on p.id = b.owner_id
   and p.email_new_inquiries
  join auth.users u
    on u.id = b.owner_id
   and u.email is not null
   and position('@' in u.email) > 1
  join public.services s on s.id = i.service_id
  join public.cities c on c.id = i.city_id
  where i.id = p_inquiry_id
    and i.status = 'approved'
    and i.closed_at is null
    and (
      i.business_id = b.id
      or (
        i.business_id is null
        and exists (
          select 1 from public.business_services bs
          where bs.business_id = b.id and bs.service_id = i.service_id
        )
        and exists (
          select 1
          from public.business_cities bc
          join public.cities ic on ic.id = i.city_id
          where bc.business_id = b.id
            and (
              bc.city_id = ic.id
              or bc.city_id = ic.parent_city_id
              or bc.city_id in (
                select id from public.cities where parent_city_id = ic.id
              )
            )
        )
      )
    )
$$;

-- What the seeker needs in the "a business replied" mail.
create or replace function public.inquiry_reply_mail(
  p_inquiry_id uuid,
  p_business_id uuid
)
returns table (
  seeker_id uuid,
  seeker_email text,
  locale text,
  unsubscribe_token uuid,
  business_name text,
  business_owner_id uuid,
  service_name_me text,
  service_name_en text,
  service_name_ru text,
  city_name_me text,
  city_name_en text,
  city_name_ru text,
  city_locative_me text,
  reply_body text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    i.user_id,
    u.email,
    p.locale,
    p.email_unsubscribe_token,
    b.name,
    b.owner_id,
    s.name_me,
    s.name_en,
    s.name_ru,
    c.name_me,
    c.name_en,
    c.name_ru,
    c.name_locative_me,
    r.body
  from public.inquiry_responses r
  join public.inquiries i on i.id = r.inquiry_id
  join public.businesses b on b.id = r.business_id
  join public.services s on s.id = i.service_id
  join public.cities c on c.id = i.city_id
  join public.profiles p
    on p.id = i.user_id
   and p.email_inquiry_replies
  join auth.users u
    on u.id = i.user_id
   and u.email is not null
   and position('@' in u.email) > 1
  where r.inquiry_id = p_inquiry_id
    and r.business_id = p_business_id
    and b.owner_id is distinct from i.user_id
$$;

-- Insert-if-absent. True only the first time, which is the only time we send.
create or replace function public.claim_email_send(
  p_key text,
  p_kind text,
  p_recipient_id uuid,
  p_inquiry_id uuid,
  p_business_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_kind not in ('inquiry_new', 'inquiry_reply') then
    return false;
  end if;
  insert into public.email_sends (
    idempotency_key, kind, recipient_id, inquiry_id, business_id
  ) values (
    p_key, p_kind, p_recipient_id, p_inquiry_id, p_business_id
  );
  return true;
exception
  when unique_violation then
    return false;
end;
$$;

create or replace function public.mark_email_sent(p_key text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.email_sends
  set sent_at = now()
  where idempotency_key = p_key
    and sent_at is null
$$;

-- Footer link and the one-click mail-client request. No login.
-- True when the token belongs to someone (already off still counts).
create or replace function public.unsubscribe_email(p_token uuid, p_kind text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  found boolean;
begin
  if p_kind = 'inquiry_new' then
    update public.profiles
    set email_new_inquiries = false
    where email_unsubscribe_token = p_token;
  elsif p_kind = 'inquiry_reply' then
    update public.profiles
    set email_inquiry_replies = false
    where email_unsubscribe_token = p_token;
  else
    return false;
  end if;
  select exists (
    select 1 from public.profiles where email_unsubscribe_token = p_token
  ) into found;
  return found;
end;
$$;

revoke all on function public.inquiry_mail_recipients(uuid) from public, anon, authenticated;
grant execute on function public.inquiry_mail_recipients(uuid) to service_role;

revoke all on function public.inquiry_reply_mail(uuid, uuid) from public, anon, authenticated;
grant execute on function public.inquiry_reply_mail(uuid, uuid) to service_role;

revoke all on function public.claim_email_send(text, text, uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.claim_email_send(text, text, uuid, uuid, uuid) to service_role;

revoke all on function public.mark_email_sent(text) from public, anon, authenticated;
grant execute on function public.mark_email_sent(text) to service_role;

revoke all on function public.unsubscribe_email(uuid, text) from public;
grant execute on function public.unsubscribe_email(uuid, text) to anon, authenticated, service_role;
