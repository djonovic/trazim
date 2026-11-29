-- Phone notifications via Expo Push. Each device registers one token.
-- A token moves to the signed-in account, so a shared phone doesn't keep
-- notifying the previous person. Opt-outs are separate from email.

alter table public.profiles
  add column push_new_inquiries boolean not null default true,
  add column push_inquiry_replies boolean not null default true,
  add column push_messages boolean not null default true;

create table public.device_push_tokens (
  user_id uuid not null references public.profiles (id) on delete cascade,
  token text not null,
  app text not null check (app in ('mobile', 'biz')),
  platform text not null check (platform in ('ios', 'android', 'web')),
  last_seen timestamptz not null default now(),
  primary key (token),
  constraint device_push_tokens_token_format check (
    char_length(token) <= 200
    and token ~ '^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]{10,}\]$'
  )
);

create index device_push_tokens_user_app_idx
  on public.device_push_tokens (user_id, app);

alter table public.device_push_tokens enable row level security;

create policy "Push tokens: read own" on public.device_push_tokens
  for select to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.device_push_tokens from public, anon, authenticated;
grant select on public.device_push_tokens to authenticated;
grant select, delete on public.device_push_tokens to service_role;

-- The signed-in person can only write through this, which also takes a token
-- over from the account that used the phone before.
create or replace function public.register_device_push_token(
  p_token text,
  p_app text,
  p_platform text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'not_authenticated';
  end if;
  if p_app not in ('mobile', 'biz') then
    raise exception 'invalid_app';
  end if;
  if p_platform not in ('ios', 'android', 'web') then
    raise exception 'invalid_platform';
  end if;
  if p_token is null
     or p_token !~ '^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]{10,}\]$'
     or char_length(p_token) > 200 then
    raise exception 'invalid_token';
  end if;

  insert into public.device_push_tokens (user_id, token, app, platform, last_seen)
  values (uid, p_token, p_app, p_platform, now())
  on conflict (token) do update
    set user_id = excluded.user_id,
        app = excluded.app,
        platform = excluded.platform,
        last_seen = now();
end;
$$;

create or replace function public.unregister_device_push_token(p_token text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'not_authenticated';
  end if;
  delete from public.device_push_tokens
  where token = p_token
    and user_id = uid;
end;
$$;

-- Active businesses that match this open inquiry, still want a phone alert,
-- and have Tražim Biz installed. Same match as the inquiry email.
create or replace function public.inquiry_push_recipients(p_inquiry_id uuid)
returns table (
  business_id uuid,
  business_name text,
  owner_id uuid,
  locale text,
  service_name_me text,
  service_name_en text,
  service_name_ru text,
  city_name_en text,
  city_name_ru text,
  city_locative_me text,
  urgent boolean,
  tokens text[]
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
    s.name_me,
    s.name_en,
    s.name_ru,
    c.name_en,
    c.name_ru,
    c.name_locative_me,
    i.urgent,
    (
      select coalesce(array_agg(t.token order by t.last_seen desc), '{}')
      from public.device_push_tokens t
      where t.user_id = b.owner_id
        and t.app = 'biz'
    )
  from public.inquiries i
  join public.businesses b
    on b.status = 'active'
   and b.owner_id is not null
   and b.owner_id <> i.user_id
  join public.profiles p
    on p.id = b.owner_id
   and p.push_new_inquiries
  join public.services s on s.id = i.service_id
  join public.cities c on c.id = i.city_id
  where i.id = p_inquiry_id
    and i.status = 'approved'
    and i.closed_at is null
    and exists (
      select 1 from public.device_push_tokens t
      where t.user_id = b.owner_id
        and t.app = 'biz'
    )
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

-- The seeker's phone, if they still want reply alerts in the consumer app.
create or replace function public.inquiry_reply_push(
  p_inquiry_id uuid,
  p_business_id uuid
)
returns table (
  seeker_id uuid,
  locale text,
  business_name text,
  reply_body text,
  tokens text[]
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    i.user_id,
    p.locale,
    b.name,
    r.body,
    (
      select coalesce(array_agg(t.token order by t.last_seen desc), '{}')
      from public.device_push_tokens t
      where t.user_id = i.user_id
        and t.app = 'mobile'
    )
  from public.inquiry_responses r
  join public.inquiries i on i.id = r.inquiry_id
  join public.businesses b on b.id = r.business_id
  join public.profiles p
    on p.id = i.user_id
   and p.push_inquiry_replies
  where r.inquiry_id = p_inquiry_id
    and r.business_id = p_business_id
    and b.owner_id is distinct from i.user_id
    and exists (
      select 1 from public.device_push_tokens t
      where t.user_id = i.user_id
        and t.app = 'mobile'
    )
$$;

-- The other person in the thread, on the app that opens that side of it.
create or replace function public.message_push(p_message_id uuid)
returns table (
  recipient_id uuid,
  locale text,
  conversation_id uuid,
  business_id uuid,
  business_name text,
  sender_name text,
  body text,
  for_business boolean,
  tokens text[]
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    recipient.id,
    recipient.locale,
    c.id,
    b.id,
    b.name,
    coalesce(sender.full_name, ''),
    m.body,
    (m.sender_id = c.user_id),
    (
      select coalesce(array_agg(t.token order by t.last_seen desc), '{}')
      from public.device_push_tokens t
      where t.user_id = recipient.id
        and t.app = case
          when m.sender_id = c.user_id then 'biz'
          else 'mobile'
        end
    )
  from public.messages m
  join public.conversations c on c.id = m.conversation_id
  join public.businesses b on b.id = c.business_id
  join public.profiles sender on sender.id = m.sender_id
  join public.profiles recipient
    on recipient.id = case
      when m.sender_id = c.user_id then b.owner_id
      else c.user_id
    end
   and recipient.push_messages
  where m.id = p_message_id
    and b.owner_id is not null
    and b.owner_id is distinct from c.user_id
    and m.sender_id is distinct from recipient.id
    and exists (
      select 1 from public.device_push_tokens t
      where t.user_id = recipient.id
        and t.app = case
          when m.sender_id = c.user_id then 'biz'
          else 'mobile'
        end
    )
$$;

revoke all on function public.register_device_push_token(text, text, text) from public, anon;
grant execute on function public.register_device_push_token(text, text, text) to authenticated;

revoke all on function public.unregister_device_push_token(text) from public, anon;
grant execute on function public.unregister_device_push_token(text) to authenticated;

revoke all on function public.inquiry_push_recipients(uuid) from public, anon, authenticated;
grant execute on function public.inquiry_push_recipients(uuid) to service_role;

revoke all on function public.inquiry_reply_push(uuid, uuid) from public, anon, authenticated;
grant execute on function public.inquiry_reply_push(uuid, uuid) to service_role;

revoke all on function public.message_push(uuid) from public, anon, authenticated;
grant execute on function public.message_push(uuid) to service_role;
