-- Username logins for businesses an admin creates. Supabase Auth still
-- stores an email: <username>@korisnik.trazim.me. That address is not a
-- mailbox, so it is excluded from every mail query. Password login maps a
-- value without @ onto it. profiles.username is what the admin and the
-- owner see.

alter table public.profiles
  add column username text;

alter table public.profiles
  add constraint profiles_username_format
  check (
    username is null
    or username ~ '^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])$'
  );

create unique index profiles_username_key on public.profiles (username)
  where username is not null;

-- Owners can't rename the login. Service role (auth.uid() is null) and
-- admins can, which is how the account is created.
create or replace function public.protect_profile_username()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.username is distinct from old.username
     and (select auth.uid()) is not null
     and not public.is_admin() then
    raise exception 'Only admins can change usernames';
  end if;
  return new;
end;
$$;

create trigger profiles_protect_username
  before update on public.profiles
  for each row execute function public.protect_profile_username();

-- A Checkout URL that does not require a login. The token is the secret.
create table public.payment_links (
  id uuid primary key default gen_random_uuid(),
  token text not null unique,
  business_id uuid not null references public.businesses (id) on delete cascade,
  scope text not null,
  term text not null,
  service_id integer references public.services (id),
  city_id integer references public.cities (id),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint payment_links_token_format check (token ~ '^[A-Za-z0-9_-]{43}$'),
  constraint payment_links_term check (term in ('month', 'year')),
  constraint payment_links_placement check (
    (scope = 'home' and service_id is null and city_id is null)
    or (scope = 'service' and service_id is not null and city_id is null)
    or (scope = 'city' and city_id is not null and service_id is null)
  )
);

create index payment_links_business_id_idx on public.payment_links (business_id);

alter table public.payment_links enable row level security;

create policy "Payment links: admin all" on public.payment_links
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

revoke all on public.payment_links from public, anon, authenticated;
grant select, insert on public.payment_links to authenticated;
grant all on public.payment_links to service_role;

-- Mail queries drop the synthetic domain even if notification prefs are on.
create or replace function public.is_mailable_address(p_email text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_email is not null
    and position('@' in p_email) > 1
    and pg_catalog.lower(pg_catalog.split_part(p_email, '@', 2))
      <> 'korisnik.trazim.me'
$$;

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
   and public.is_mailable_address(u.email)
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
   and public.is_mailable_address(u.email)
  where r.inquiry_id = p_inquiry_id
    and r.business_id = p_business_id
    and b.owner_id is distinct from i.user_id
$$;

create or replace function public.message_mail(p_message_id uuid)
returns table (
  recipient_id uuid,
  recipient_email text,
  locale text,
  unsubscribe_token uuid,
  conversation_id uuid,
  business_id uuid,
  business_name text,
  sender_name text,
  body text,
  for_business boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    recipient.id,
    u.email,
    recipient.locale,
    recipient.email_unsubscribe_token,
    c.id,
    b.id,
    b.name,
    coalesce(sender.full_name, ''),
    m.body,
    (m.sender_id = c.user_id)
  from public.messages m
  join public.conversations c on c.id = m.conversation_id
  join public.businesses b on b.id = c.business_id
  join public.profiles sender on sender.id = m.sender_id
  join public.profiles recipient
    on recipient.id = case
      when m.sender_id = c.user_id then b.owner_id
      else c.user_id
    end
   and recipient.email_messages
  join auth.users u
    on u.id = recipient.id
   and public.is_mailable_address(u.email)
  where m.id = p_message_id
    and b.owner_id is not null
    and b.owner_id is distinct from c.user_id
    and m.sender_id is distinct from recipient.id
$$;

revoke all on function public.is_mailable_address(text) from public, anon, authenticated;
grant execute on function public.is_mailable_address(text) to service_role;
