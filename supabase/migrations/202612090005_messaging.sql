create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_low uuid not null references public.profiles(id) on delete cascade,
  user_high uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (user_low < user_high),
  unique (user_low, user_high)
);

create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  last_read_at timestamptz,
  primary key (conversation_id, user_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (length(body) between 1 and 4000),
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index if not exists messages_history_idx on public.messages(conversation_id, created_at desc, id desc);
create index if not exists messages_unread_idx on public.messages(conversation_id, sender_id, read_at) where read_at is null;
create index if not exists conversations_updated_idx on public.conversations(updated_at desc);

alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
revoke all on public.conversations, public.conversation_members, public.messages from public, anon, authenticated;

create or replace function public.get_or_create_conversation(p_other_user uuid)
returns uuid language plpgsql security definer set search_path=public as $$
declare v_conversation uuid; v_low uuid; v_high uuid;
begin
  if auth.uid() is null or p_other_user is null or auth.uid()=p_other_user then
    raise exception 'Invalid conversation participant';
  end if;
  if not exists(select 1 from profiles where id=auth.uid() and account_status='active'
      and role in ('student','alumni'))
      or not exists(select 1 from profiles where id=p_other_user and account_status='active') then
    raise exception 'User unavailable';
  end if;
  if not exists(select 1 from connections where status='active'
      and ((student_id=auth.uid() and alumni_id=p_other_user) or (student_id=p_other_user and alumni_id=auth.uid())))
      or exists(select 1 from blocked_users where (blocker_id=auth.uid() and blocked_id=p_other_user)
        or (blocker_id=p_other_user and blocked_id=auth.uid())) then
    raise exception 'An active connection is required to message';
  end if;
  v_low := least(auth.uid(),p_other_user);
  v_high := greatest(auth.uid(),p_other_user);
  insert into conversations(user_low,user_high) values(v_low,v_high)
    on conflict(user_low,user_high) do update set updated_at=conversations.updated_at
    returning id into v_conversation;
  insert into conversation_members(conversation_id,user_id)
    values(v_conversation,auth.uid()),(v_conversation,p_other_user)
    on conflict(conversation_id,user_id) do nothing;
  return v_conversation;
end $$;

create or replace function public.list_my_conversations(p_page integer default 1,p_page_size integer default 20)
returns table(conversation_id uuid,other_user_id uuid,other_name text,other_photo_url text,
  last_message text,last_message_at timestamptz,unread_count bigint,total_count bigint)
language plpgsql stable security definer set search_path=public as $$
begin
  if not exists(select 1 from profiles where id=auth.uid() and account_status='active'
      and role in ('student','alumni')) then raise exception 'Active member account required'; end if;
  return query
    select c.id,
      case when c.user_low=auth.uid() then c.user_high else c.user_low end,
      peer.full_name,peer.profile_photo_url,last.body,last.created_at,
      (select count(*) from messages unread where unread.conversation_id=c.id
        and unread.sender_id<>auth.uid() and unread.read_at is null),
      count(*) over()
    from conversations c
    join conversation_members mine on mine.conversation_id=c.id and mine.user_id=auth.uid()
    join profiles peer on peer.id=case when c.user_low=auth.uid() then c.user_high else c.user_low end
    join connections conn on conn.status='active'
      and ((conn.student_id=c.user_low and conn.alumni_id=c.user_high)
        or (conn.student_id=c.user_high and conn.alumni_id=c.user_low))
    left join lateral (select m.body,m.created_at from messages m where m.conversation_id=c.id
      order by m.created_at desc,m.id desc limit 1) last on true
    where not exists(select 1 from blocked_users b where
      (b.blocker_id=c.user_low and b.blocked_id=c.user_high)
      or (b.blocker_id=c.user_high and b.blocked_id=c.user_low))
    order by c.updated_at desc
    limit greatest(1,least(coalesce(p_page_size,20),50))
    offset (greatest(coalesce(p_page,1),1)-1)*greatest(1,least(coalesce(p_page_size,20),50));
end $$;

create or replace function public.list_conversation_messages(
  p_conversation uuid,p_before timestamptz default null,p_page_size integer default 50
) returns table(message_id uuid,conversation_id uuid,sender_id uuid,sender_name text,body text,
  created_at timestamptz,read_at timestamptz,is_mine boolean)
language plpgsql stable security definer set search_path=public as $$
begin
  if not exists(select 1 from profiles where id=auth.uid() and role in ('student','alumni')
      and account_status='active') then raise exception 'Active member account required'; end if;
  if not exists(select 1 from conversation_members where conversation_id=p_conversation and user_id=auth.uid())
      or not exists(select 1 from conversations c join connections conn on conn.status='active'
        and ((conn.student_id=c.user_low and conn.alumni_id=c.user_high)
          or (conn.student_id=c.user_high and conn.alumni_id=c.user_low))
        where c.id=p_conversation)
      or exists(select 1 from conversations c join blocked_users b on
        (b.blocker_id=c.user_low and b.blocked_id=c.user_high)
        or (b.blocker_id=c.user_high and b.blocked_id=c.user_low)
        where c.id=p_conversation) then
    raise exception 'Conversation unavailable';
  end if;
  return query
    select chosen.id,chosen.conversation_id,chosen.sender_id,p.full_name,chosen.body,
      chosen.created_at,chosen.read_at,(chosen.sender_id=auth.uid())
    from (select m.* from messages m
      where m.conversation_id=p_conversation and (p_before is null or m.created_at<p_before)
      order by m.created_at desc,m.id desc
      limit greatest(1,least(coalesce(p_page_size,50),100))) chosen
    join profiles p on p.id=chosen.sender_id
    order by chosen.created_at asc,chosen.id asc;
end $$;

create or replace function public.send_message(p_conversation uuid,p_body text)
returns table(message_id uuid,conversation_id uuid,sender_id uuid,body text,created_at timestamptz,recipient_id uuid)
language plpgsql security definer set search_path=public as $$
declare v_recipient uuid; v_message_id uuid; v_created_at timestamptz; v_body text;
begin
  v_body := trim(p_body);
  if not exists(select 1 from profiles where id=auth.uid() and role in ('student','alumni')
      and account_status='active') then raise exception 'Active member account required'; end if;
  select case when user_low=auth.uid() then user_high else user_low end into v_recipient
    from conversations where id=p_conversation
      and (user_low=auth.uid() or user_high=auth.uid());
  if v_recipient is null
      or not exists(select 1 from conversation_members where conversation_id=p_conversation and user_id=auth.uid())
      or not exists(select 1 from connections where status='active'
        and ((student_id=auth.uid() and alumni_id=v_recipient) or (student_id=v_recipient and alumni_id=auth.uid())))
      or exists(select 1 from blocked_users where (blocker_id=auth.uid() and blocked_id=v_recipient)
        or (blocker_id=v_recipient and blocked_id=auth.uid())) then
    raise exception 'Conversation unavailable';
  end if;
  if v_body is null or length(v_body) not between 1 and 4000 then raise exception 'Message must be 1 to 4000 characters'; end if;
  insert into messages(conversation_id,sender_id,body) values(p_conversation,auth.uid(),v_body)
    returning id,created_at into v_message_id,v_created_at;
  update conversations set updated_at=v_created_at where id=p_conversation;
  update conversation_members set last_read_at=v_created_at
    where conversation_id=p_conversation and user_id=auth.uid();
  insert into notifications(user_id,kind,title,body)
    values(v_recipient,'message','New message','You received a new message.');
  return query select v_message_id,p_conversation,auth.uid(),v_body,v_created_at,v_recipient;
end $$;

create or replace function public.mark_conversation_read(p_conversation uuid)
returns void language plpgsql security definer set search_path=public as $$
begin
  if not exists(select 1 from profiles where id=auth.uid() and role in ('student','alumni')
      and account_status='active') then raise exception 'Active member account required'; end if;
  if not exists(select 1 from conversation_members where conversation_id=p_conversation and user_id=auth.uid())
      or not exists(select 1 from conversations c join connections conn on conn.status='active'
        and ((conn.student_id=c.user_low and conn.alumni_id=c.user_high)
          or (conn.student_id=c.user_high and conn.alumni_id=c.user_low))
        where c.id=p_conversation)
      or exists(select 1 from conversations c join blocked_users b on
        (b.blocker_id=c.user_low and b.blocked_id=c.user_high)
        or (b.blocker_id=c.user_high and b.blocked_id=c.user_low)
        where c.id=p_conversation) then raise exception 'Conversation unavailable'; end if;
  update messages set read_at=now()
    where conversation_id=p_conversation and sender_id<>auth.uid() and read_at is null;
  update conversation_members set last_read_at=now()
    where conversation_id=p_conversation and user_id=auth.uid();
end $$;

revoke all on function public.get_or_create_conversation(uuid) from public,anon;
revoke all on function public.list_my_conversations(integer,integer) from public,anon;
revoke all on function public.list_conversation_messages(uuid,timestamptz,integer) from public,anon;
revoke all on function public.send_message(uuid,text) from public,anon;
revoke all on function public.mark_conversation_read(uuid) from public,anon;
grant execute on function public.get_or_create_conversation(uuid) to authenticated;
grant execute on function public.list_my_conversations(integer,integer) to authenticated;
grant execute on function public.list_conversation_messages(uuid,timestamptz,integer) to authenticated;
grant execute on function public.send_message(uuid,text) to authenticated;
grant execute on function public.mark_conversation_read(uuid) to authenticated;

notify pgrst, 'reload schema';
