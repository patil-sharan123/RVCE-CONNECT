-- Create a chat as soon as either type of student-alumni request becomes an active connection.
create or replace function public.ensure_conversation_for_connection()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_conversation uuid;
  v_low uuid;
  v_high uuid;
begin
  if new.status <> 'active' then return new; end if;

  v_low := least(new.student_id, new.alumni_id);
  v_high := greatest(new.student_id, new.alumni_id);

  insert into public.conversations(user_low, user_high)
  values (v_low, v_high)
  on conflict (user_low, user_high) do update
    set updated_at = public.conversations.updated_at
  returning id into v_conversation;

  insert into public.conversation_members(conversation_id, user_id)
  values (v_conversation, new.student_id), (v_conversation, new.alumni_id)
  on conflict (conversation_id, user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists connections_ensure_conversation on public.connections;
create trigger connections_ensure_conversation
after insert or update on public.connections
for each row
when (new.status = 'active')
execute function public.ensure_conversation_for_connection();

-- Existing active connections also need an inbox entry.
insert into public.conversations(user_low, user_high)
select least(student_id, alumni_id), greatest(student_id, alumni_id)
from public.connections
where status = 'active'
on conflict (user_low, user_high) do nothing;

insert into public.conversation_members(conversation_id, user_id)
select c.id, member.user_id
from public.conversations c
join public.connections conn on conn.status = 'active'
  and c.user_low = least(conn.student_id, conn.alumni_id)
  and c.user_high = greatest(conn.student_id, conn.alumni_id)
cross join lateral (values (conn.student_id), (conn.alumni_id)) as member(user_id)
on conflict (conversation_id, user_id) do nothing;

notify pgrst, 'reload schema';
