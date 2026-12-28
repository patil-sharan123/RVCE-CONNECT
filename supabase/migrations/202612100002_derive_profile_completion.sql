-- Derive profile completion on every profile write so members can use flows
-- that require a complete profile after onboarding.
create or replace function public.protect_profile_privileges()
returns trigger language plpgsql security definer set search_path=public as $$
begin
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

update public.profiles
set profile_completed = (
  length(trim(coalesce(full_name,''))) > 0
  and length(trim(coalesce(department,''))) > 0
  and graduation_year is not null
)
where profile_completed is distinct from (
  length(trim(coalesce(full_name,''))) > 0
  and length(trim(coalesce(department,''))) > 0
  and graduation_year is not null
);
