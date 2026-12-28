-- Extends the existing MVP schema without changing the original migration.
alter table public.profiles add column if not exists profile_photo_url text;
alter table public.profiles add column if not exists profile_completed boolean not null default false;
alter table public.alumni_details add column if not exists github_url text check(github_url is null or github_url ~ '^https://(www\.)?github\.com/');
alter table public.alumni_details add column if not exists professional_email text;
alter table public.alumni_details add column if not exists phone_number text;
alter table public.alumni_details add column if not exists show_linkedin boolean not null default true;
alter table public.alumni_details add column if not exists show_github boolean not null default false;
alter table public.alumni_details add column if not exists show_email boolean not null default false;
alter table public.alumni_details add column if not exists show_phone boolean not null default false;
alter table public.alumni_details add column if not exists created_at timestamptz not null default now();
alter table public.alumni_details add column if not exists professional_domain text;

create extension if not exists pg_trgm;
create index if not exists profiles_course_year_idx on public.profiles(department,graduation_year);
create index if not exists companies_name_search_idx on public.companies using gin(name gin_trgm_ops);

-- Role is selected once at registration. Admin is never accepted from user metadata,
-- and the existing profile trigger prevents subsequent self-service role changes.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path=public as $$
declare requested_role public.user_role;
begin
  requested_role := case when new.raw_user_meta_data->>'role' = 'alumni' then 'alumni'::public.user_role else 'student'::public.user_role end;
  insert into public.profiles(id,full_name,role,verification_status)
  values(new.id,coalesce(new.raw_user_meta_data->>'full_name',''),requested_role,
    case when requested_role='alumni' then 'pending'::public.verification_state else 'unsubmitted'::public.verification_state end);
  return new;
end $$;

update public.profiles set profile_completed=(length(trim(full_name))>0 and department is not null and graduation_year is not null);

-- RLS still gates rows; column grants ensure ordinary authenticated reads never
-- receive private contact details from the directory table.
revoke select on public.alumni_details from anon, authenticated;
grant select(user_id,company_id,job_title,bio,experience_years,linkedin_url,github_url,show_linkedin,show_github,mentorship_available,created_at,updated_at,professional_domain) on public.alumni_details to authenticated;
grant insert,update,delete on public.alumni_details to authenticated;

