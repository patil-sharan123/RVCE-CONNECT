alter table public.reports add column if not exists message_id uuid references public.messages(id) on delete cascade;

do $$
declare existing_constraint text;
begin
  select conname into existing_constraint
    from pg_constraint
    where conrelid='public.reports'::regclass
      and contype='c'
      and pg_get_constraintdef(oid) ilike '%opportunity_id%';
  if existing_constraint is not null then
    execute format('alter table public.reports drop constraint %I', existing_constraint);
  end if;
end $$;

alter table public.reports
  add constraint reports_exactly_one_subject check (num_nonnulls(target_user_id, opportunity_id, message_id) = 1);
create index if not exists reports_queue_idx on public.reports(status, created_at desc);
create index if not exists reports_message_idx on public.reports(message_id) where message_id is not null;
revoke insert on public.reports from public, anon, authenticated;

create or replace function public.submit_report(
  p_reason text,
  p_target_user_id uuid default null,
  p_opportunity_id uuid default null,
  p_message_id uuid default null
) returns uuid language plpgsql security definer set search_path=public as $$
declare report_id uuid;
begin
  if not exists(select 1 from profiles where id=auth.uid() and role in ('student','alumni')
      and account_status='active') then raise exception 'Active member account required'; end if;
  if num_nonnulls(p_target_user_id,p_opportunity_id,p_message_id)<>1
      or p_reason is null or length(trim(p_reason)) not between 10 and 1000 then
    raise exception 'A valid report subject and reason are required';
  end if;
  if p_target_user_id is not null then
    if p_target_user_id=auth.uid() or not exists(select 1 from profiles where id=p_target_user_id) then
      raise exception 'Profile unavailable';
    end if;
  elsif p_opportunity_id is not null then
    if not exists(select 1 from opportunities where id=p_opportunity_id and status='published') then
      raise exception 'Opportunity unavailable';
    end if;
  elsif not exists(select 1 from messages m join conversation_members cm on cm.conversation_id=m.conversation_id
      where m.id=p_message_id and cm.user_id=auth.uid()) then
    raise exception 'Message unavailable';
  end if;
  insert into reports(reporter_id,target_user_id,opportunity_id,message_id,reason)
    values(auth.uid(),p_target_user_id,p_opportunity_id,p_message_id,trim(p_reason))
    returning id into report_id;
  return report_id;
end $$;

create or replace function public.admin_alumni_queue(p_page integer default 1,p_page_size integer default 20)
returns table(user_id uuid,full_name text,department text,graduation_year integer,created_at timestamptz,
  verification_status text,company_name text,job_title text,total_count bigint)
language plpgsql stable security definer set search_path=public as $$
begin
  if not public.is_admin() then raise exception 'Administrator access required'; end if;
  return query
    select p.id,p.full_name,p.department,p.graduation_year,p.created_at,p.verification_status::text,
      c.name,a.job_title,count(*) over()
    from profiles p
    left join alumni_details a on a.user_id=p.id
    left join companies c on c.id=a.company_id
    where p.role='alumni' and p.verification_status in ('pending','rejected')
    order by case when p.verification_status='pending' then 0 else 1 end,p.created_at asc
    limit greatest(1,least(coalesce(p_page_size,20),50))
    offset (greatest(coalesce(p_page,1),1)-1)*greatest(1,least(coalesce(p_page_size,20),50));
end $$;

create or replace function public.admin_review_alumni(p_user_id uuid,p_decision text)
returns void language plpgsql security definer set search_path=public as $$
begin
  if not public.is_admin() then raise exception 'Administrator access required'; end if;
  if p_decision not in ('approved','rejected') then raise exception 'Invalid review decision'; end if;
  update profiles set verification_status=p_decision::verification_state
    where id=p_user_id and role='alumni' and verification_status in ('pending','rejected')
      and (p_decision='rejected' or profile_completed);
  if not found then raise exception 'Alumni account not available for review'; end if;
  insert into admin_audit(admin_id,action,target_id,details)
    values(auth.uid(),'alumni_'||p_decision,p_user_id,jsonb_build_object('decision',p_decision));
  insert into notifications(user_id,kind,title,body)
    values(p_user_id,'alumni_'||p_decision,'Alumni verification '||p_decision,
      case when p_decision='approved' then 'Your profile is now eligible for alumni search.'
        else 'Your alumni profile needs further verification.' end);
end $$;

create or replace function public.admin_reports_queue(p_page integer default 1,p_page_size integer default 20)
returns table(report_id uuid,reporter_id uuid,reporter_name text,target_user_id uuid,target_name text,
  opportunity_id uuid,opportunity_title text,message_id uuid,message_body text,reason text,status text,
  created_at timestamptz,total_count bigint)
language plpgsql stable security definer set search_path=public as $$
begin
  if not public.is_admin() then raise exception 'Administrator access required'; end if;
  return query
    select r.id,r.reporter_id,reporter.full_name,r.target_user_id,target.full_name,
      r.opportunity_id,o.title,r.message_id,m.body,r.reason,r.status,r.created_at,count(*) over()
    from reports r
    join profiles reporter on reporter.id=r.reporter_id
    left join profiles target on target.id=r.target_user_id
    left join opportunities o on o.id=r.opportunity_id
    left join messages m on m.id=r.message_id
    where r.status='open'
    order by r.created_at asc
    limit greatest(1,least(coalesce(p_page_size,20),50))
    offset (greatest(coalesce(p_page,1),1)-1)*greatest(1,least(coalesce(p_page_size,20),50));
end $$;

create or replace function public.admin_set_report_status(p_report_id uuid,p_status text)
returns void language plpgsql security definer set search_path=public as $$
begin
  if not public.is_admin() then raise exception 'Administrator access required'; end if;
  if p_status not in ('reviewed','dismissed') then raise exception 'Invalid report status'; end if;
  update reports set status=p_status where id=p_report_id and status='open';
  if not found then raise exception 'Report not available'; end if;
  insert into admin_audit(admin_id,action,target_id,details)
    values(auth.uid(),'report_'||p_status,p_report_id,jsonb_build_object('status',p_status));
end $$;

create or replace function public.admin_set_user_status(p_user_id uuid,p_status text)
returns void language plpgsql security definer set search_path=public as $$
begin
  if not public.is_admin() then raise exception 'Administrator access required'; end if;
  if p_status not in ('active','suspended') then raise exception 'Invalid account status'; end if;
  update profiles set account_status=p_status
    where id=p_user_id and role in ('student','alumni') and id<>auth.uid()
      and account_status<>p_status;
  if not found then raise exception 'User account not available'; end if;
  if p_status='suspended' then
    update connections set status='ended',updated_at=now()
      where status='active' and (student_id=p_user_id or alumni_id=p_user_id);
    update connection_requests set status='withdrawn',updated_at=now()
      where status='pending' and (student_id=p_user_id or alumni_id=p_user_id);
  end if;
  insert into admin_audit(admin_id,action,target_id,details)
    values(auth.uid(),'user_'||p_status,p_user_id,jsonb_build_object('status',p_status));
end $$;

create or replace function public.admin_stats()
returns table(total_users bigint,students bigint,alumni bigint,pending_alumni bigint,
  open_reports bigint,active_connections bigint,total_messages bigint)
language plpgsql stable security definer set search_path=public as $$
begin
  if not public.is_admin() then raise exception 'Administrator access required'; end if;
  return query select
    (select count(*) from profiles where role in ('student','alumni')),
    (select count(*) from profiles where role='student'),
    (select count(*) from profiles where role='alumni'),
    (select count(*) from profiles where role='alumni' and verification_status='pending'),
    (select count(*) from reports where status='open'),
    (select count(*) from connections where status='active'),
    (select count(*) from messages);
end $$;

revoke all on function public.submit_report(text,uuid,uuid,uuid) from public,anon;
revoke all on function public.admin_alumni_queue(integer,integer) from public,anon;
revoke all on function public.admin_review_alumni(uuid,text) from public,anon;
revoke all on function public.admin_reports_queue(integer,integer) from public,anon;
revoke all on function public.admin_set_report_status(uuid,text) from public,anon;
revoke all on function public.admin_set_user_status(uuid,text) from public,anon;
revoke all on function public.admin_stats() from public,anon;
grant execute on function public.submit_report(text,uuid,uuid,uuid) to authenticated;
grant execute on function public.admin_alumni_queue(integer,integer) to authenticated;
grant execute on function public.admin_review_alumni(uuid,text) to authenticated;
grant execute on function public.admin_reports_queue(integer,integer) to authenticated;
grant execute on function public.admin_set_report_status(uuid,text) to authenticated;
grant execute on function public.admin_set_user_status(uuid,text) to authenticated;
grant execute on function public.admin_stats() to authenticated;

notify pgrst, 'reload schema';
