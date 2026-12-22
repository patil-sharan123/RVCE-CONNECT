-- Qualify columns that overlap with the OUT parameters of these table-returning RPCs.
create or replace function public.list_conversation_messages(
  p_conversation uuid,
  p_before timestamptz default null,
  p_page_size integer default 50
) returns table(
  message_id uuid,
  conversation_id uuid,
  sender_id uuid,
  sender_name text,
  body text,
  created_at timestamptz,
  read_at timestamptz,
  is_mine boolean
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('student', 'alumni') and p.account_status = 'active'
  ) then
    raise exception 'Active member account required';
  end if;

  if not exists (
       select 1 from public.conversation_members cm
       where cm.conversation_id = p_conversation and cm.user_id = auth.uid()
     )
     or not exists (
       select 1
       from public.conversations c
       join public.connections conn on conn.status = 'active'
         and ((conn.student_id = c.user_low and conn.alumni_id = c.user_high)
           or (conn.student_id = c.user_high and conn.alumni_id = c.user_low))
       where c.id = p_conversation
     )
     or exists (
       select 1
       from public.conversations c
       join public.blocked_users b on
         (b.blocker_id = c.user_low and b.blocked_id = c.user_high)
         or (b.blocker_id = c.user_high and b.blocked_id = c.user_low)
       where c.id = p_conversation
     ) then
    raise exception 'Conversation unavailable';
  end if;

  return query
    select chosen.id, chosen.conversation_id, chosen.sender_id, p.full_name, chosen.body,
      chosen.created_at, chosen.read_at, (chosen.sender_id = auth.uid())
    from (
      select m.*
      from public.messages m
      where m.conversation_id = p_conversation
        and (p_before is null or m.created_at < p_before)
      order by m.created_at desc, m.id desc
      limit greatest(1, least(coalesce(p_page_size, 50), 100))
    ) chosen
    join public.profiles p on p.id = chosen.sender_id
    order by chosen.created_at asc, chosen.id asc;
end;
$$;

create or replace function public.send_message(p_conversation uuid, p_body text)
returns table(
  message_id uuid,
  conversation_id uuid,
  sender_id uuid,
  body text,
  created_at timestamptz,
  recipient_id uuid
)
language plpgsql security definer set search_path = public as $$
declare
  v_recipient uuid;
  v_message_id uuid;
  v_created_at timestamptz;
  v_body text;
begin
  v_body := trim(p_body);

  if not exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('student', 'alumni') and p.account_status = 'active'
  ) then
    raise exception 'Active member account required';
  end if;

  select case when c.user_low = auth.uid() then c.user_high else c.user_low end
  into v_recipient
  from public.conversations c
  where c.id = p_conversation and (c.user_low = auth.uid() or c.user_high = auth.uid());

  if v_recipient is null
      or not exists (
        select 1 from public.conversation_members cm
        where cm.conversation_id = p_conversation and cm.user_id = auth.uid()
      )
      or not exists (
        select 1 from public.connections conn
        where conn.status = 'active'
          and ((conn.student_id = auth.uid() and conn.alumni_id = v_recipient)
            or (conn.student_id = v_recipient and conn.alumni_id = auth.uid()))
      )
      or exists (
        select 1 from public.blocked_users b
        where (b.blocker_id = auth.uid() and b.blocked_id = v_recipient)
           or (b.blocker_id = v_recipient and b.blocked_id = auth.uid())
      ) then
    raise exception 'Conversation unavailable';
  end if;

  if v_body is null or length(v_body) not between 1 and 4000 then
    raise exception 'Message must be 1 to 4000 characters';
  end if;

  insert into public.messages as msg(conversation_id, sender_id, body)
  values (p_conversation, auth.uid(), v_body)
  returning msg.id, msg.created_at into v_message_id, v_created_at;

  update public.conversations c set updated_at = v_created_at where c.id = p_conversation;
  update public.conversation_members cm set last_read_at = v_created_at
    where cm.conversation_id = p_conversation and cm.user_id = auth.uid();

  insert into public.notifications(user_id, kind, title, body)
  values (v_recipient, 'message', 'New message', 'You received a new message.');

  return query select v_message_id, p_conversation, auth.uid(), v_body, v_created_at, v_recipient;
end;
$$;

notify pgrst, 'reload schema';
