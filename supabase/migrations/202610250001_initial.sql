create extension if not exists pgcrypto;

do $$ begin
  if not exists (select 1 from pg_type where typname = 'user_role') then
    create type public.user_role as enum ('student','alumni','admin');
  end if;
  if not exists (select 1 from pg_type where typname = 'verification_state') then
    create type public.verification_state as enum ('unsubmitted','pending','approved','rejected');
  end if;
  if not exists (select 1 from pg_type where typname = 'request_state') then
    create type public.request_state as enum ('pending','accepted','declined','withdrawn');
  end if;
  if not exists (select 1 from pg_type where typname = 'opportunity_state') then
    create type public.opportunity_state as enum ('pending','published','rejected','closed');
  end if;
end $$;

create table if not exists public.profiles(id uuid primary key references auth.users(id) on delete cascade, full_name text not null default '', role public.user_role not null default 'student', department text, graduation_year int check(graduation_year between 1960 and 2100), account_status text not null default 'active' check(account_status in ('active','suspended')), verification_status public.verification_state not null default 'unsubmitted', profile_visibility boolean not null default true, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table if not exists public.companies(id uuid primary key default gen_random_uuid(),name text not null unique,website text,industry text,created_at timestamptz not null default now());
create table if not exists public.domains(id uuid primary key default gen_random_uuid(),name text not null unique,description text,created_at timestamptz not null default now());
create table if not exists public.skills(id uuid primary key default gen_random_uuid(),name text not null unique);
create table if not exists public.alumni_details(user_id uuid primary key references public.profiles(id) on delete cascade,company_id uuid references public.companies(id) on delete set null,job_title text,bio text,experience_years int check(experience_years>=0),linkedin_url text check(linkedin_url is null or linkedin_url ~ '^https://(www\.)?linkedin\.com/'),mentorship_available boolean not null default false,updated_at timestamptz not null default now());
create table if not exists public.alumni_domains(alumni_id uuid references public.alumni_details(user_id) on delete cascade,domain_id uuid references public.domains(id) on delete cascade,primary key(alumni_id,domain_id));
create table if not exists public.alumni_skills(alumni_id uuid references public.alumni_details(user_id) on delete cascade,skill_id uuid references public.skills(id) on delete cascade,primary key(alumni_id,skill_id));
create table if not exists public.connection_requests(id uuid primary key default gen_random_uuid(),student_id uuid not null references public.profiles(id),alumni_id uuid not null references public.alumni_details(user_id),request_type text not null check(request_type in ('connection','mentorship')),purpose text not null check(length(purpose) between 3 and 120),message text not null check(length(message) between 20 and 1500),status public.request_state not null default 'pending',created_at timestamptz not null default now(),updated_at timestamptz not null default now(),check(student_id<>alumni_id));

create unique index if not exists one_open_request_per_pair on public.connection_requests(student_id,alumni_id) where status='pending';

create table if not exists public.opportunities(id uuid primary key default gen_random_uuid(),posted_by uuid not null references public.profiles(id),company_id uuid references public.companies(id),title text not null,opportunity_type text not null check(opportunity_type in ('internship','job','referral','event','mentorship')),description text not null,application_url text check(application_url is null or application_url ~ '^https://'),deadline date,status public.opportunity_state not null default 'pending',created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create table if not exists public.notifications(id uuid primary key default gen_random_uuid(),user_id uuid not null references public.profiles(id) on delete cascade,kind text not null,title text not null,body text not null,related_request uuid references public.connection_requests(id) on delete cascade,read_at timestamptz,created_at timestamptz not null default now());
create table if not exists public.reports(id uuid primary key default gen_random_uuid(),reporter_id uuid not null references public.profiles(id),target_user_id uuid references public.profiles(id),opportunity_id uuid references public.opportunities(id),reason text not null check(length(reason) between 10 and 1000),status text not null default 'open' check(status in ('open','reviewed','dismissed')),created_at timestamptz not null default now(),check(target_user_id is not null or opportunity_id is not null));
create table if not exists public.admin_audit(id uuid primary key default gen_random_uuid(),admin_id uuid not null references public.profiles(id),action text not null,target_id uuid,details jsonb not null default '{}',created_at timestamptz not null default now());

create index if not exists profiles_directory_idx on public.profiles(verification_status,profile_visibility,graduation_year);
create index if not exists alumni_company_idx on public.alumni_details(company_id);
create index if not exists requests_alumni_status_idx on public.connection_requests(alumni_id,status,created_at desc);
create index if not exists opportunities_status_date_idx on public.opportunities(status,created_at desc);
create index if not exists notifications_user_date_idx on public.notifications(user_id,created_at desc);

create or replace function public.is_admin() returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from profiles where id=auth.uid() and role='admin' and account_status='active') $$;
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$ begin insert into public.profiles(id,full_name,role) values(new.id,coalesce(new.raw_user_meta_data->>'full_name',''), 'student'); return new; end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

create or replace function public.protect_profile_privileges() returns trigger language plpgsql security definer set search_path=public as $$ begin if not public.is_admin() then if new.role<>old.role or new.account_status<>old.account_status or new.verification_status<>old.verification_status then raise exception 'Privileged profile fields cannot be changed'; end if; end if; new.updated_at=now(); return new; end $$;

drop trigger if exists protect_profile_fields on public.profiles;
create trigger protect_profile_fields before update on public.profiles for each row execute procedure public.protect_profile_privileges();

create or replace function public.protect_opportunity_moderation() returns trigger language plpgsql security definer set search_path=public as $$ begin if tg_op='INSERT' then if new.status<>'pending' then raise exception 'New opportunities require moderation'; end if; elsif new.status<>old.status and not public.is_admin() then raise exception 'Only administrators can moderate opportunities'; end if; return new; end $$;

drop trigger if exists protect_opportunity_status on public.opportunities;
create trigger protect_opportunity_status before insert or update on public.opportunities for each row execute procedure public.protect_opportunity_moderation();

create or replace function public.create_connection_request(p_alumni uuid,p_type text,purpose text,message text) returns uuid language plpgsql security definer set search_path=public as $$ declare rid uuid; begin if auth.uid() is null then raise exception 'Authentication required'; end if; if not exists(select 1 from profiles where id=auth.uid() and role='student' and account_status='active') then raise exception 'Only active students can send requests'; end if; if not exists(select 1 from profiles p join alumni_details a on a.user_id=p.id where p.id=p_alumni and p.role='alumni' and p.verification_status='approved' and p.profile_visibility and p.account_status='active') then raise exception 'Alumnus unavailable'; end if; if p_type not in ('connection','mentorship') or length(purpose) not between 3 and 120 or length(message) not between 20 and 1500 then raise exception 'Invalid request'; end if; if p_type='mentorship' and not exists(select 1 from alumni_details where user_id=p_alumni and mentorship_available) then raise exception 'Mentorship unavailable'; end if; insert into connection_requests(student_id,alumni_id,request_type,purpose,message) values(auth.uid(),p_alumni,p_type,purpose,message) returning id into rid; insert into notifications(user_id,kind,title,body,related_request) values(p_alumni,p_type,'New connection request','A student sent you a request.',rid); return rid; end $$;

create or replace function public.respond_to_request(p_request uuid,p_decision text) returns void language plpgsql security definer set search_path=public as $$ begin if p_decision not in ('accepted','declined') then raise exception 'Invalid decision'; end if; update connection_requests set status=p_decision::request_state,updated_at=now() where id=p_request and alumni_id=auth.uid() and status='pending'; if not found then raise exception 'Request not available'; end if; insert into notifications(user_id,kind,title,body,related_request) select student_id,p_decision,'Request '||p_decision,'Your connection request was '||p_decision||'.',id from connection_requests where id=p_request; end $$;

alter table public.profiles enable row level security; alter table public.companies enable row level security; alter table public.domains enable row level security; alter table public.skills enable row level security; alter table public.alumni_details enable row level security; alter table public.alumni_domains enable row level security; alter table public.alumni_skills enable row level security; alter table public.connection_requests enable row level security; alter table public.opportunities enable row level security; alter table public.notifications enable row level security; alter table public.reports enable row level security; alter table public.admin_audit enable row level security;

drop policy if exists profiles_read_self on public.profiles;
create policy profiles_read_self on public.profiles for select to authenticated using(id=auth.uid() or public.is_admin() or (role='alumni' and verification_status='approved' and profile_visibility));

drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles for update to authenticated using(id=auth.uid() or public.is_admin()) with check(id=auth.uid() or public.is_admin());

drop policy if exists profile_admin_all on public.profiles;
create policy profile_admin_all on public.profiles for all to authenticated using(public.is_admin()) with check(public.is_admin());

drop policy if exists categories_read on public.companies;
create policy categories_read on public.companies for select to anon,authenticated using(true);

drop policy if exists domains_read on public.domains;
create policy domains_read on public.domains for select to anon,authenticated using(true);

drop policy if exists skills_read on public.skills;
create policy skills_read on public.skills for select to anon,authenticated using(true);

drop policy if exists categories_admin on public.companies;
create policy categories_admin on public.companies for all to authenticated using(public.is_admin()) with check(public.is_admin());

drop policy if exists domains_admin on public.domains;
create policy domains_admin on public.domains for all to authenticated using(public.is_admin()) with check(public.is_admin());

drop policy if exists skills_admin on public.skills;
create policy skills_admin on public.skills for all to authenticated using(public.is_admin()) with check(public.is_admin());

drop policy if exists alumni_details_read on public.alumni_details;
create policy alumni_details_read on public.alumni_details for select to authenticated using(user_id=auth.uid() or public.is_admin() or exists(select 1 from profiles p where p.id=user_id and p.role='alumni' and p.verification_status='approved' and p.profile_visibility));

drop policy if exists alumni_details_owner on public.alumni_details;
create policy alumni_details_owner on public.alumni_details for all to authenticated using((user_id=auth.uid() and exists(select 1 from profiles where id=auth.uid() and role='alumni')) or public.is_admin()) with check((user_id=auth.uid() and exists(select 1 from profiles where id=auth.uid() and role='alumni')) or public.is_admin());

drop policy if exists alumni_domains_read on public.alumni_domains;
create policy alumni_domains_read on public.alumni_domains for select to anon,authenticated using(exists(select 1 from profiles p where p.id=alumni_id and p.verification_status='approved' and p.profile_visibility));

drop policy if exists alumni_domains_owner on public.alumni_domains;
create policy alumni_domains_owner on public.alumni_domains for all to authenticated using(alumni_id=auth.uid() or public.is_admin()) with check(alumni_id=auth.uid() or public.is_admin());

drop policy if exists alumni_skills_read on public.alumni_skills;
create policy alumni_skills_read on public.alumni_skills for select to anon,authenticated using(exists(select 1 from profiles p where p.id=alumni_id and p.verification_status='approved' and profile_visibility));

drop policy if exists alumni_skills_owner on public.alumni_skills;
create policy alumni_skills_owner on public.alumni_skills for all to authenticated using(alumni_id=auth.uid() or public.is_admin()) with check(alumni_id=auth.uid() or public.is_admin());

drop policy if exists requests_visible_participants on public.connection_requests;
create policy requests_visible_participants on public.connection_requests for select to authenticated using(student_id=auth.uid() or alumni_id=auth.uid() or public.is_admin());

drop policy if exists request_withdraw on public.connection_requests;
create policy request_withdraw on public.connection_requests for update to authenticated using(student_id=auth.uid() and status='pending') with check(student_id=auth.uid() and status='withdrawn');

drop policy if exists opportunities_published_read on public.opportunities;
create policy opportunities_published_read on public.opportunities for select to anon,authenticated using(status='published' or posted_by=auth.uid() or public.is_admin());

drop policy if exists opportunities_owner_manage on public.opportunities;
create policy opportunities_owner_manage on public.opportunities for all to authenticated using(posted_by=auth.uid() or public.is_admin()) with check((posted_by=auth.uid() and exists(select 1 from profiles where id=auth.uid() and role='alumni' and verification_status='approved')) or public.is_admin());

drop policy if exists notifications_read_self on public.notifications;
create policy notifications_read_self on public.notifications for select to authenticated using(user_id=auth.uid() or public.is_admin());

drop policy if exists notifications_update_self on public.notifications;
create policy notifications_update_self on public.notifications for update to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());

drop policy if exists reports_create_self on public.reports;
create policy reports_create_self on public.reports for insert to authenticated with check(reporter_id=auth.uid());

drop policy if exists reports_read_owner_admin on public.reports;
create policy reports_read_owner_admin on public.reports for select to authenticated using(reporter_id=auth.uid() or public.is_admin());

drop policy if exists reports_admin_manage on public.reports;
create policy reports_admin_manage on public.reports for update to authenticated using(public.is_admin()) with check(public.is_admin());

drop policy if exists audit_admin_read on public.admin_audit;
create policy audit_admin_read on public.admin_audit for select to authenticated using(public.is_admin());

revoke all on function public.create_connection_request(uuid,text,text,text) from public, anon;
revoke all on function public.respond_to_request(uuid,text) from public, anon;
grant execute on function public.create_connection_request(uuid,text,text,text) to authenticated;
grant execute on function public.respond_to_request(uuid,text) to authenticated;

insert into public.domains(name) values ('Software Engineering'),('Artificial Intelligence and Machine Learning'),('Data Science and Analytics'),('Cybersecurity'),('Cloud Computing and DevOps'),('Product Management'),('Electronics and Embedded Systems'),('Finance and Consulting'),('Entrepreneurship'),('Research and Higher Education') on conflict(name) do nothing;
