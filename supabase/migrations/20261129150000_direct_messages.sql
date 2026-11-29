-- One conversation per person and business. Both sides read and write only
-- through the functions below; the tables themselves are select-only so a
-- client can't forge a sender, an unread count, or a second thread.
-- Mail about a new message uses the same opt-out token as inquiry mail.

alter table public.profiles
  add column email_messages boolean not null default true;

alter table public.email_sends drop constraint email_sends_kind_check;
alter table public.email_sends add constraint email_sends_kind_check
  check (kind in ('inquiry_new', 'inquiry_reply', 'message'));

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  business_id uuid not null references public.businesses (id) on delete cascade,
  created_at timestamptz not null default now(),
  last_message_at timestamptz,
  last_message_body text,
  last_sender_id uuid references public.profiles (id) on delete set null,
  user_unread integer not null default 0 check (user_unread >= 0),
  business_unread integer not null default 0 check (business_unread >= 0),
  unique (user_id, business_id)
);

create index conversations_user_last_idx
  on public.conversations (user_id, last_message_at desc nulls last);
create index conversations_business_last_idx
  on public.conversations (business_id, last_message_at desc nulls last);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  constraint messages_body_len check (char_length(body) between 1 and 2000)
);

create index messages_conversation_created_idx
  on public.messages (conversation_id, created_at);
create index messages_sender_created_idx
  on public.messages (sender_id, created_at desc);

-- Realtime filters need the full row, not only the primary key.
alter table public.conversations replica identity full;
alter table public.messages replica identity full;

alter table public.conversations enable row level security;
alter table public.messages enable row level security;

create policy "Conversations: parties read" on public.conversations
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or public.owns_business(business_id)
    or public.is_admin()
  );

create policy "Messages: parties read" on public.messages
  for select to authenticated
  using (
    public.is_admin()
    or exists (
      select 1
      from public.conversations c
      where c.id = conversation_id
        and (
          c.user_id = (select auth.uid())
          or public.owns_business(c.business_id)
        )
    )
  );

revoke all on public.conversations from public, anon, authenticated;
grant select on public.conversations to authenticated;

revoke all on public.messages from public, anon, authenticated;
grant select on public.messages to authenticated;

-- Opens the single thread with an active business. The owner can't message
-- their own profile. A second call returns the same id.
create or replace function public.open_conversation(p_business_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  biz_owner uuid;
  biz_status public.business_status;
  conv uuid;
begin
  if uid is null then
    raise exception 'not_authenticated';
  end if;

  select owner_id, status into biz_owner, biz_status
  from public.businesses
  where id = p_business_id;
  if not found or biz_owner is null then
    raise exception 'not_found';
  end if;
  if biz_owner = uid or biz_status <> 'active' then
    raise exception 'not_allowed';
  end if;

  insert into public.conversations (user_id, business_id)
  values (uid, p_business_id)
  on conflict (user_id, business_id) do nothing
  returning id into conv;

  if conv is null then
    select id into conv
    from public.conversations
    where user_id = uid and business_id = p_business_id;
  end if;
  return conv;
end;
$$;

-- Keeps the inbox preview and the two unread counters in step with every
-- insert, including one made by send_message.
create or replace function public.sync_conversation_on_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  conv_user uuid;
begin
  select user_id into conv_user
  from public.conversations
  where id = new.conversation_id;

  update public.conversations
  set
    last_message_at = new.created_at,
    last_message_body = left(new.body, 180),
    last_sender_id = new.sender_id,
    user_unread = case
      when new.sender_id = conv_user then 0
      else user_unread + 1
    end,
    business_unread = case
      when new.sender_id = conv_user then business_unread + 1
      else 0
    end
  where id = new.conversation_id;
  return new;
end;
$$;

create trigger messages_sync_conversation
  after insert on public.messages
  for each row execute function public.sync_conversation_on_message();

-- The signed-in person is the sender. 30 messages an hour, 200 a day.
-- Admins who are a party aren't limited. Body is trimmed, 1–2000 characters.
create or replace function public.send_message(p_conversation_id uuid, p_body text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  conv_user uuid;
  conv_business uuid;
  biz_owner uuid;
  clean text := btrim(p_body);
  recent integer;
  msg uuid;
begin
  if uid is null then
    raise exception 'not_authenticated';
  end if;
  if clean is null or char_length(clean) < 1 or char_length(clean) > 2000 then
    raise exception 'invalid_body';
  end if;

  select user_id, business_id into conv_user, conv_business
  from public.conversations
  where id = p_conversation_id;
  if not found then
    raise exception 'not_found';
  end if;

  select owner_id into biz_owner
  from public.businesses
  where id = conv_business;
  if uid is distinct from conv_user and uid is distinct from biz_owner then
    raise exception 'not_allowed';
  end if;

  if coalesce(public.is_admin(), false) is not true then
    select count(*) into recent
    from public.messages
    where sender_id = uid
      and created_at > now() - interval '1 hour';
    if recent >= 30 then
      raise exception 'rate_limited';
    end if;
    select count(*) into recent
    from public.messages
    where sender_id = uid
      and created_at > now() - interval '1 day';
    if recent >= 200 then
      raise exception 'rate_limited';
    end if;
  end if;

  insert into public.messages (conversation_id, sender_id, body)
  values (p_conversation_id, uid, clean)
  returning id into msg;
  return msg;
end;
$$;

-- Zeros only the caller's side. The other party's count stays.
create or replace function public.mark_conversation_read(p_conversation_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  conv_user uuid;
  conv_business uuid;
  biz_owner uuid;
begin
  if uid is null then
    raise exception 'not_authenticated';
  end if;

  select user_id, business_id into conv_user, conv_business
  from public.conversations
  where id = p_conversation_id;
  if not found then
    raise exception 'not_found';
  end if;

  select owner_id into biz_owner
  from public.businesses
  where id = conv_business;

  if uid = conv_user then
    update public.conversations
    set user_unread = 0
    where id = p_conversation_id and user_unread <> 0;
  elsif uid is not distinct from biz_owner then
    update public.conversations
    set business_unread = 0
    where id = p_conversation_id and business_unread <> 0;
  else
    raise exception 'not_allowed';
  end if;
end;
$$;

-- Inbox for the caller: threads they started, and threads on businesses they
-- own. user_name is the customer's display name (profiles aren't public).
create or replace function public.my_conversations()
returns table (
  id uuid,
  business_id uuid,
  business_name text,
  business_slug text,
  user_id uuid,
  user_name text,
  last_message_at timestamptz,
  last_message_body text,
  last_sender_id uuid,
  unread integer,
  role text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    c.id,
    c.business_id,
    b.name,
    b.slug,
    c.user_id,
    coalesce(p.full_name, ''),
    c.last_message_at,
    c.last_message_body,
    c.last_sender_id,
    case
      when c.user_id = (select auth.uid()) then c.user_unread
      else c.business_unread
    end,
    case
      when c.user_id = (select auth.uid()) then 'user'
      else 'business'
    end
  from public.conversations c
  join public.businesses b on b.id = c.business_id
  join public.profiles p on p.id = c.user_id
  where (select auth.uid()) is not null
    and (
      c.user_id = (select auth.uid())
      or b.owner_id = (select auth.uid())
    )
  order by c.last_message_at desc nulls last, c.created_at desc
$$;

-- Who should get the "new message" mail, if they still want it.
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
   and u.email is not null
   and position('@' in u.email) > 1
  where m.id = p_message_id
    and b.owner_id is not null
    and b.owner_id is distinct from c.user_id
    and m.sender_id is distinct from recipient.id
$$;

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
  if p_kind not in ('inquiry_new', 'inquiry_reply', 'message') then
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
  elsif p_kind = 'message' then
    update public.profiles
    set email_messages = false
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

revoke all on function public.open_conversation(uuid) from public, anon;
grant execute on function public.open_conversation(uuid) to authenticated;

revoke all on function public.send_message(uuid, text) from public, anon;
grant execute on function public.send_message(uuid, text) to authenticated;

revoke all on function public.mark_conversation_read(uuid) from public, anon;
grant execute on function public.mark_conversation_read(uuid) to authenticated;

revoke all on function public.my_conversations() from public, anon;
grant execute on function public.my_conversations() to authenticated;

revoke all on function public.sync_conversation_on_message() from public, anon, authenticated;

revoke all on function public.message_mail(uuid) from public, anon, authenticated;
grant execute on function public.message_mail(uuid) to service_role;

-- Hosted Supabase already has this publication. Tests don't, and that's fine.
do $$
begin
  begin
    alter publication supabase_realtime add table public.messages;
  exception
    when undefined_object or duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.conversations;
  exception
    when undefined_object or duplicate_object then null;
  end;
end $$;
