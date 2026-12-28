create table if not exists public.connections (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  alumni_id uuid not null references public.profiles(id) on delete cascade,
  accepted_request_id uuid not null unique references public.connection_requests(id),
  status text not null default 'active' check (status in ('active', 'ended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (student_id <> alumni_id),
  unique (student_id, alumni_id)
);

create index if not exists connections_alumni_status_idx on public.connections(alumni_id, status, updated_at desc);
create index if not exists connections_student_status_idx on public.connections(student_id, status, updated_at desc);

create table if not exists public.blocked_users (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

alter table public.connections enable row level security;
alter table public.blocked_users enable row level security;
revoke all on public.connections, public.blocked_users from public, anon, authenticated;

create or replace function public.create_connection_request(
  p_alumni uuid,
  p_type text,
  purpose text,
  message text
) returns uuid language plpgsql security definer set search_path=public as $$
declare rid uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not exists(select 1 from profiles where id=auth.uid() and role='student' and account_status='active') then
    raise exception 'Only active students can send requests';
  end if;
  if not exists(select 1 from profiles p join alumni_details a on a.user_id=p.id
      where p.id=p_alumni and p.role='alumni' and p.verification_status='approved'
        and p.profile_visibility and p.account_status='active') then
    raise exception 'Alumnus unavailable';
  end if;
  if p_type is null or p_type not in ('connection','mentorship')
      or purpose is null or length(purpose) not between 3 and 120
      or message is null or length(message) not between 20 and 1500 then raise exception 'Invalid request'; end if;
  if p_type='mentorship' and not exists(select 1 from alumni_details where user_id=p_alumni and mentorship_available) then
    raise exception 'Mentorship unavailable';
  end if;
  if exists(select 1 from blocked_users where (blocker_id=auth.uid() and blocked_id=p_alumni)
      or (blocker_id=p_alumni and blocked_id=auth.uid())) then raise exception 'User unavailable'; end if;
  if exists(select 1 from connections where student_id=auth.uid() and alumni_id=p_alumni and status='active') then
    raise exception 'Users are already connected';
  end if;
  insert into connection_requests(student_id,alumni_id,request_type,purpose,message)
  values(auth.uid(),p_alumni,p_type,trim(purpose),trim(message)) returning id into rid;
  insert into notifications(user_id,kind,title,body,related_request)
  values(p_alumni,p_type,'New connection request','A student sent you a request.',rid);
  return rid;
end $$;

create or replace function public.respond_to_request(p_request uuid,p_decision text)
returns void language plpgsql security definer set search_path=public as $$
declare current_request public.connection_requests%rowtype;
begin
  if p_decision not in ('accepted','declined') then raise exception 'Invalid decision'; end if;
  update connection_requests set status=p_decision::request_state,updated_at=now()
    where id=p_request and alumni_id=auth.uid() and status='pending'
      and exists(select 1 from profiles where id=auth.uid() and role='alumni'
        and account_status='active' and verification_status='approved')
    returning * into current_request;
  if not found then raise exception 'Request not available'; end if;
  if p_decision='accepted' then
    if exists(select 1 from blocked_users where (blocker_id=current_request.student_id and blocked_id=current_request.alumni_id)
        or (blocker_id=current_request.alumni_id and blocked_id=current_request.student_id)) then
      raise exception 'User unavailable';
    end if;
    insert into connections(student_id,alumni_id,accepted_request_id,status,updated_at)
    values(current_request.student_id,current_request.alumni_id,current_request.id,'active',now())
    on conflict(student_id,alumni_id) do update set
      accepted_request_id=excluded.accepted_request_id,status='active',updated_at=now();
  end if;
  insert into notifications(user_id,kind,title,body,related_request)
  values(current_request.student_id,p_decision,'Request '||p_decision,'Your connection request was '||p_decision||'.',p_request);
end $$;

create or replace function public.withdraw_connection_request(p_request uuid)
returns void language plpgsql security definer set search_path=public as $$
declare recipient uuid;
begin
  update connection_requests set status='withdrawn',updated_at=now()
    where id=p_request and student_id=auth.uid() and status='pending'
      and exists(select 1 from profiles where id=auth.uid() and role='student' and account_status='active')
    returning alumni_id into recipient;
  if not found then raise exception 'Request not available'; end if;
  insert into notifications(user_id,kind,title,body,related_request)
  values(recipient,'request_withdrawn','Request withdrawn','A student withdrew a connection request.',p_request);
end $$;

create or replace function public.withdraw_connection(p_connection uuid)
returns void language plpgsql security definer set search_path=public as $$
declare recipient uuid;
begin
  update connections set status='ended',updated_at=now()
    where id=p_connection and status='active'
      and (student_id=auth.uid() or alumni_id=auth.uid())
      and exists(select 1 from profiles where id=auth.uid()
        and role in ('student','alumni') and account_status='active')
    returning case when student_id=auth.uid() then alumni_id else student_id end into recipient;
  if not found then raise exception 'Connection not available'; end if;
  insert into notifications(user_id,kind,title,body)
  values(recipient,'connection_ended','Connection ended','A connection was ended.');
end $$;

create or replace function public.block_user(p_user uuid)
returns void language plpgsql security definer set search_path=public as $$
begin
  if auth.uid() is null or p_user=auth.uid() then raise exception 'Invalid user'; end if;
  if not exists(select 1 from profiles where id=auth.uid() and role in ('student','alumni') and account_status='active')
      or not exists(select 1 from profiles where id=p_user and account_status='active') then
    raise exception 'User unavailable';
  end if;
  insert into blocked_users(blocker_id,blocked_id) values(auth.uid(),p_user) on conflict do nothing;
  update connections set status='ended',updated_at=now()
    where status='active' and ((student_id=auth.uid() and alumni_id=p_user) or (student_id=p_user and alumni_id=auth.uid()));
  update connection_requests set status='withdrawn',updated_at=now()
    where status='pending' and ((student_id=auth.uid() and alumni_id=p_user) or (student_id=p_user and alumni_id=auth.uid()));
end $$;

create or replace function public.unblock_user(p_user uuid)
returns void language plpgsql security definer set search_path=public as $$
begin
  delete from blocked_users where blocker_id=auth.uid() and blocked_id=p_user;
end $$;

create or replace function public.list_my_requests(p_page integer default 1,p_page_size integer default 20,p_status text default null)
returns table(request_id uuid,request_type text,purpose text,message text,status text,created_at timestamptz,
  student_id uuid,student_name text,alumni_id uuid,alumni_name text,connection_id uuid,connection_status text,total_count bigint)
language plpgsql stable security definer set search_path=public as $$
declare v_role public.user_role; v_account_status text;
begin
  select role,account_status into v_role,v_account_status from profiles where id=auth.uid();
  if coalesce(v_role::text,'') not in ('student','alumni') or coalesce(v_account_status,'')<>'active' then
    raise exception 'Active member account required';
  end if;
  if p_status is not null and p_status not in ('pending','accepted','declined','withdrawn') then raise exception 'Invalid status'; end if;
  return query
    select r.id,r.request_type,r.purpose,r.message,r.status::text,r.created_at,
      r.student_id,s.full_name,r.alumni_id,a.full_name,c.id,c.status,
      count(*) over()
    from connection_requests r
    join profiles s on s.id=r.student_id
    join profiles a on a.id=r.alumni_id
    left join connections c on c.student_id=r.student_id and c.alumni_id=r.alumni_id and c.status='active'
    where (r.student_id=auth.uid() or r.alumni_id=auth.uid())
      and (p_status is null or r.status::text=p_status)
    order by r.created_at desc
    limit greatest(1,least(coalesce(p_page_size,20),50))
    offset (greatest(coalesce(p_page,1),1)-1)*greatest(1,least(coalesce(p_page_size,20),50));
end $$;

revoke all on function public.create_connection_request(uuid,text,text,text) from public,anon;
revoke all on function public.respond_to_request(uuid,text) from public,anon;
revoke all on function public.withdraw_connection_request(uuid) from public,anon;
revoke all on function public.withdraw_connection(uuid) from public,anon;
revoke all on function public.block_user(uuid) from public,anon;
revoke all on function public.unblock_user(uuid) from public,anon;
revoke all on function public.list_my_requests(integer,integer,text) from public,anon;
grant execute on function public.create_connection_request(uuid,text,text,text) to authenticated;
grant execute on function public.respond_to_request(uuid,text) to authenticated;
grant execute on function public.withdraw_connection_request(uuid) to authenticated;
grant execute on function public.withdraw_connection(uuid) to authenticated;
grant execute on function public.block_user(uuid) to authenticated;
grant execute on function public.unblock_user(uuid) to authenticated;
grant execute on function public.list_my_requests(integer,integer,text) to authenticated;

notify pgrst, 'reload schema';
