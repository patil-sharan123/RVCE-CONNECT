-- Profile onboarding, server-validated updates, and privacy-safe alumni search.
alter table public.profiles add column if not exists profile_photo_url text;
alter table public.profiles add column if not exists bio text;
alter table public.profiles add column if not exists skills text[] not null default '{}';
alter table public.profiles add column if not exists career_interests text[] not null default '{}';
alter table public.alumni_details add column if not exists skills text[] not null default '{}';

alter table public.alumni_details
  add constraint alumni_professional_email_format
    check (professional_email is null or professional_email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$'),
  add constraint alumni_phone_length
    check (phone_number is null or length(phone_number) between 5 and 40),
  add constraint alumni_skills_count
    check (cardinality(skills) <= 30);

create extension if not exists pg_trgm;
create index if not exists profiles_course_search_idx on public.profiles using gin(department gin_trgm_ops);
create index if not exists profiles_directory_sort_idx on public.profiles(role,verification_status,profile_visibility,account_status,graduation_year,full_name);
create index if not exists alumni_job_title_search_idx on public.alumni_details using gin(job_title gin_trgm_ops);
create index if not exists alumni_domain_search_idx on public.alumni_details using gin(professional_domain gin_trgm_ops);

-- Keep existing company references and collapse names that differ only by case/space.
do $$
declare duplicate_name text; keep_id uuid;
begin
  for duplicate_name in
    select lower(trim(name)) from public.companies group by lower(trim(name)) having count(*) > 1
  loop
    select id into keep_id from public.companies where lower(trim(name))=duplicate_name order by created_at, id limit 1;
    update public.alumni_details set company_id=keep_id
      where company_id in (select id from public.companies where lower(trim(name))=duplicate_name and id<>keep_id);
    update public.opportunities set company_id=keep_id
      where company_id in (select id from public.companies where lower(trim(name))=duplicate_name and id<>keep_id);
    delete from public.companies where lower(trim(name))=duplicate_name and id<>keep_id;
  end loop;
end $$;
create unique index if not exists companies_normalized_name_uq on public.companies (lower(trim(name)));

drop policy if exists reports_create_self on public.reports;
create policy reports_create_self on public.reports for insert to authenticated
  with check (reporter_id=auth.uid()
    and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role in ('student','alumni') and p.account_status='active')
    and (target_user_id is null or target_user_id<>auth.uid()));

-- Profile completion is derived from the required fields and cannot be claimed by a client.
create or replace function public.protect_profile_privileges()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  -- Database-owner operations from the SQL Editor have no end-user JWT; keep
  -- end-user requests subject to the admin check while allowing controlled provisioning.
  if auth.uid() is not null and not public.is_admin() then
    if new.role<>old.role or new.account_status<>old.account_status or new.verification_status<>old.verification_status then
      raise exception 'Privileged profile fields cannot be changed';
    end if;
    if old.role<>'alumni' and new.profile_visibility<>old.profile_visibility then
      raise exception 'Only alumni may change directory visibility';
    end if;
  end if;
  if length(trim(coalesce(new.full_name,'')))>120 or length(trim(coalesce(new.department,'')))>120 then
    raise exception 'Name and course must be 120 characters or fewer';
  end if;
  if new.profile_photo_url is not null and (length(new.profile_photo_url)>2048 or new.profile_photo_url !~* '^https://[^[:space:]]+$') then
    raise exception 'Profile photo URL must use HTTPS';
  end if;
  if coalesce(cardinality(new.skills),0)>30 or coalesce(cardinality(new.career_interests),0)>20 then
    raise exception 'Too many skills or career interests';
  end if;
  if exists(select 1 from unnest(coalesce(new.skills,'{}'::text[])) as s(value) where s.value is null or length(trim(s.value)) not between 1 and 60)
    or exists(select 1 from unnest(coalesce(new.career_interests,'{}'::text[])) as s(value) where s.value is null or length(trim(s.value)) not between 1 and 100)
    then raise exception 'Check the skills and career interest values'; end if;
  if new.bio is not null and length(trim(new.bio))>1000 then raise exception 'Introduction is too long'; end if;
  new.profile_completed := length(trim(coalesce(new.full_name,''))) > 0
    and length(trim(coalesce(new.department,''))) > 0
    and new.graduation_year is not null;
  new.updated_at := now();
  return new;
end $$;

update public.profiles set profile_completed=(length(trim(coalesce(full_name,'')))>0
  and length(trim(coalesce(department,'')))>0 and graduation_year is not null);

-- Ordinary users can read only the directory-safe columns. Private contacts are
-- available to their owner through get_my_alumni_details and to students only
-- through search_alumni, which applies each visibility flag in SQL.
revoke select on public.alumni_details from public, anon, authenticated;
grant select(user_id,company_id,job_title,bio,experience_years,linkedin_url,github_url,
  show_linkedin,show_github,mentorship_available,created_at,updated_at,professional_domain,skills)
  on public.alumni_details to authenticated;
revoke insert, update, delete on public.alumni_details from public, anon, authenticated;
revoke insert, delete, update on public.profiles from public, anon, authenticated;
grant update(full_name,department,graduation_year,profile_photo_url,profile_visibility,skills,
  career_interests,bio,profile_completed,role,account_status,verification_status)
  on public.profiles to authenticated;
revoke insert, update, delete on public.companies from public, anon, authenticated;
grant select on public.companies to anon, authenticated;
grant insert, update, delete on public.companies to authenticated;

create or replace function public.save_my_profile(
  p_full_name text,
  p_department text,
  p_graduation_year integer,
  p_profile_photo_url text,
  p_directory_visible boolean,
  p_student_skills text[],
  p_career_interests text[],
  p_profile_bio text,
  p_company_name text,
  p_job_title text,
  p_professional_domain text,
  p_skills text[],
  p_experience_years integer,
  p_bio text,
  p_linkedin_url text,
  p_github_url text,
  p_professional_email text,
  p_phone_number text,
  p_show_linkedin boolean,
  p_show_github boolean,
  p_show_email boolean,
  p_show_phone boolean,
  p_mentorship_available boolean
) returns void language plpgsql security definer set search_path=public as $$
declare
  v_user_id uuid := auth.uid();
  v_role public.user_role;
  v_status text;
  v_company_id uuid;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  select role, account_status into v_role, v_status from public.profiles where id=v_user_id for update;
  if not found or v_status<>'active' then raise exception 'Active profile required'; end if;
  if v_role not in ('student','alumni') then raise exception 'This account cannot edit a member profile'; end if;
  if p_full_name is null or length(trim(p_full_name)) not between 1 and 120 then raise exception 'Enter a valid full name'; end if;
  if p_department is null or length(trim(p_department)) not between 1 and 120 then raise exception 'Enter a valid course or department'; end if;
  if p_graduation_year is null or p_graduation_year not between 1960 and 2100 then raise exception 'Enter a valid graduation year'; end if;
  if p_profile_photo_url is not null and (length(p_profile_photo_url)>2048 or p_profile_photo_url !~* '^https://[^[:space:]]+$') then raise exception 'Profile photo URL must use HTTPS'; end if;
  if coalesce(cardinality(p_student_skills),0)>30 or coalesce(cardinality(p_career_interests),0)>20 then raise exception 'Too many skills or career interests'; end if;
  if exists(select 1 from unnest(coalesce(p_student_skills,'{}'::text[])) as s(value) where s.value is null or length(trim(s.value)) not between 1 and 60)
    or exists(select 1 from unnest(coalesce(p_career_interests,'{}'::text[])) as s(value) where s.value is null or length(trim(s.value)) not between 1 and 100)
    then raise exception 'Check the skills and career interest values'; end if;
  if p_profile_bio is not null and length(trim(p_profile_bio))>1000 then raise exception 'Introduction is too long'; end if;
  if p_experience_years is not null and p_experience_years not between 0 and 70 then raise exception 'Enter valid years of experience'; end if;
  if p_company_name is not null and length(trim(p_company_name))>120 then raise exception 'Company name is too long'; end if;
  if p_job_title is not null and length(trim(p_job_title))>120 then raise exception 'Job title is too long'; end if;
  if p_professional_domain is not null and length(trim(p_professional_domain))>100 then raise exception 'Professional domain is too long'; end if;
  if p_bio is not null and length(trim(p_bio))>2000 then raise exception 'Biography is too long'; end if;
  if p_linkedin_url is not null and (length(p_linkedin_url)>2048 or p_linkedin_url !~* '^https://(www\.)?linkedin\.com/[^[:space:]]+$') then raise exception 'Enter a valid LinkedIn URL'; end if;
  if p_github_url is not null and (length(p_github_url)>2048 or p_github_url !~* '^https://(www\.)?github\.com/[^[:space:]]+$') then raise exception 'Enter a valid GitHub URL'; end if;
  if p_professional_email is not null and (length(p_professional_email)>254 or p_professional_email !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$') then raise exception 'Enter a valid professional email'; end if;
  if p_phone_number is not null and (length(p_phone_number) not between 5 and 40 or p_phone_number !~ '^[+0-9() .-]+$' or p_phone_number !~ '[0-9]') then raise exception 'Enter a valid phone number'; end if;
  if coalesce(cardinality(p_skills),0)>30
    or exists(select 1 from unnest(coalesce(p_skills,'{}'::text[])) as s(value) where s.value is null or length(trim(s.value)) not between 1 and 60)
    then raise exception 'Add up to 30 valid skills'; end if;

  update public.profiles set
    full_name=trim(p_full_name), department=trim(p_department), graduation_year=p_graduation_year,
    profile_photo_url=nullif(trim(p_profile_photo_url),''),
    skills=coalesce(p_student_skills,'{}'), career_interests=coalesce(p_career_interests,'{}'),
    bio=nullif(trim(p_profile_bio),''),
    profile_visibility=case when v_role='alumni' then coalesce(p_directory_visible,true) else profile_visibility end
  where id=v_user_id;

  if v_role='alumni' then
    if nullif(trim(p_company_name),'') is not null then
      insert into public.companies(name) values(trim(p_company_name))
      on conflict ((lower(trim(name)))) do update set name=excluded.name
      returning id into v_company_id;
    end if;
    insert into public.alumni_details(
      user_id,company_id,job_title,professional_domain,skills,experience_years,bio,
      linkedin_url,github_url,professional_email,phone_number,show_linkedin,show_github,
      show_email,show_phone,mentorship_available,updated_at
    ) values (
      v_user_id,v_company_id,nullif(trim(p_job_title),''),nullif(trim(p_professional_domain),''),
      coalesce(p_skills,'{}'),p_experience_years,nullif(trim(p_bio),''),
      nullif(trim(p_linkedin_url),''),nullif(trim(p_github_url),''),
      nullif(trim(p_professional_email),''),nullif(trim(p_phone_number),''),
      coalesce(p_show_linkedin,false) and p_linkedin_url is not null,
      coalesce(p_show_github,false) and p_github_url is not null,
      coalesce(p_show_email,false) and p_professional_email is not null,
      coalesce(p_show_phone,false) and p_phone_number is not null,
      coalesce(p_mentorship_available,false),now()
    ) on conflict(user_id) do update set
      company_id=excluded.company_id, job_title=excluded.job_title, professional_domain=excluded.professional_domain,
      skills=excluded.skills, experience_years=excluded.experience_years, bio=excluded.bio,
      linkedin_url=excluded.linkedin_url, github_url=excluded.github_url,
      professional_email=excluded.professional_email, phone_number=excluded.phone_number,
      show_linkedin=excluded.show_linkedin, show_github=excluded.show_github,
      show_email=excluded.show_email, show_phone=excluded.show_phone, mentorship_available=excluded.mentorship_available,
      updated_at=now();
  end if;
end $$;

create or replace function public.get_my_alumni_details()
returns table(company_name text,job_title text,professional_domain text,skills text[],experience_years integer,
  bio text,linkedin_url text,github_url text,professional_email text,phone_number text,
  show_linkedin boolean,show_github boolean,show_email boolean,show_phone boolean,mentorship_available boolean)
language sql stable security definer set search_path=public as $$
  select c.name,a.job_title,a.professional_domain,a.skills,a.experience_years,a.bio,
    a.linkedin_url,a.github_url,a.professional_email,a.phone_number,a.show_linkedin,a.show_github,
    a.show_email,a.show_phone,a.mentorship_available
  from public.profiles p
  left join public.alumni_details a on a.user_id=p.id
  left join public.companies c on c.id=a.company_id
  where p.id=auth.uid() and p.role='alumni' and p.account_status='active'
$$;

create or replace function public.search_alumni(
  p_company text default null,
  p_course text default null,
  p_graduation_year integer default null,
  p_domain text default null,
  p_job_title text default null,
  p_page integer default 1,
  p_page_size integer default 12,
  p_user_id uuid default null
) returns table(
  user_id uuid,full_name text,department text,graduation_year integer,profile_photo_url text,
  company_name text,job_title text,professional_domain text,skills text[],bio text,
  experience_years integer,linkedin_url text,github_url text,professional_email text,
  phone_number text,mentorship_available boolean,total_count bigint
) language plpgsql stable security definer set search_path=public as $$
declare v_role public.user_role; v_status text; v_completed boolean;
begin
  select role,account_status,profile_completed into v_role,v_status,v_completed from public.profiles where id=auth.uid();
  if coalesce(v_status,'')<>'active' or not coalesce((
    (p_user_id is null and v_role='student') or
    (p_user_id is not null and (v_role='student' or (v_role='alumni' and auth.uid()=p_user_id)))
  ),false) or (v_role='student' and not coalesce(v_completed,false)) then raise exception 'A complete active student account is required'; end if;
  return query
    select p.id,p.full_name,p.department,p.graduation_year,p.profile_photo_url,c.name,a.job_title,
      a.professional_domain,a.skills,a.bio,a.experience_years,
      case when a.show_linkedin then a.linkedin_url else null end,
      case when a.show_github then a.github_url else null end,
      case when a.show_email then a.professional_email else null end,
      case when a.show_phone then a.phone_number else null end,
      a.mentorship_available,count(*) over()
    from public.profiles p
    join public.alumni_details a on a.user_id=p.id
    left join public.companies c on c.id=a.company_id
    where p.role='alumni' and p.profile_completed and p.account_status='active'
      and (p.verification_status='approved' and p.profile_visibility or (v_role='alumni' and p.id=auth.uid() and p_user_id=p.id))
      and (p_user_id is null or p.id=p_user_id)
      and (nullif(trim(p_company),'') is null or c.name ilike '%'||trim(p_company)||'%')
      and (nullif(trim(p_course),'') is null or p.department ilike '%'||trim(p_course)||'%')
      and (p_graduation_year is null or p.graduation_year=p_graduation_year)
      and (nullif(trim(p_domain),'') is null or a.professional_domain ilike '%'||trim(p_domain)||'%')
      and (nullif(trim(p_job_title),'') is null or a.job_title ilike '%'||trim(p_job_title)||'%')
    order by p.full_name asc
    limit greatest(1,least(coalesce(p_page_size,12),50))
    offset (greatest(coalesce(p_page,1),1)-1)*greatest(1,least(coalesce(p_page_size,12),50));
end $$;

revoke all on function public.save_my_profile(text,text,integer,text,boolean,text[],text[],text,text,text,text,text[],integer,text,text,text,text,text,boolean,boolean,boolean,boolean,boolean) from public,anon;
revoke all on function public.get_my_alumni_details() from public,anon;
revoke all on function public.search_alumni(text,text,integer,text,text,integer,integer,uuid) from public,anon;
grant execute on function public.save_my_profile(text,text,integer,text,boolean,text[],text[],text,text,text,text,text[],integer,text,text,text,text,text,boolean,boolean,boolean,boolean,boolean) to authenticated;
grant execute on function public.get_my_alumni_details() to authenticated;
grant execute on function public.search_alumni(text,text,integer,text,text,integer,integer,uuid) to authenticated;

notify pgrst, 'reload schema';

