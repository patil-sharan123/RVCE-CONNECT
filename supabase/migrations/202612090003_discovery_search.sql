drop function if exists public.search_alumni(text,text,integer,text,text,integer,integer,uuid);

create function public.search_alumni(
  p_company text default null,
  p_course text default null,
  p_graduation_year integer default null,
  p_domain text default null,
  p_job_title text default null,
  p_page integer default 1,
  p_page_size integer default 12,
  p_user_id uuid default null,
  p_skill text default null,
  p_sort text default 'name_asc'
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
  ),false) or (v_role='student' and not coalesce(v_completed,false)) then
    raise exception 'A complete active student account is required';
  end if;
  if p_sort not in ('name_asc','name_desc','year_desc') then raise exception 'Invalid sort order'; end if;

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
      and (nullif(trim(p_skill),'') is null or array_to_string(a.skills, ' ') ilike '%'||trim(p_skill)||'%')
    order by
      case when p_sort='name_asc' then p.full_name end asc,
      case when p_sort='name_desc' then p.full_name end desc,
      case when p_sort='year_desc' then p.graduation_year end desc,
      p.full_name asc
    limit greatest(1,least(coalesce(p_page_size,12),50))
    offset (greatest(coalesce(p_page,1),1)-1)*greatest(1,least(coalesce(p_page_size,12),50));
end $$;

revoke all on function public.search_alumni(text,text,integer,text,text,integer,integer,uuid,text,text) from public,anon;
grant execute on function public.search_alumni(text,text,integer,text,text,integer,integer,uuid,text,text) to authenticated;

notify pgrst, 'reload schema';
