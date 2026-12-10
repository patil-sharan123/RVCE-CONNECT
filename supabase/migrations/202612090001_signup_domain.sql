create table if not exists public.app_settings (
  setting_key text primary key,
  setting_value text not null,
  updated_at timestamptz not null default now()
);

insert into public.app_settings(setting_key, setting_value)
values ('college_email_domain', 'rvce.edu.in')
on conflict (setting_key) do nothing;

alter table public.app_settings enable row level security;
revoke all on public.app_settings from public, anon, authenticated;

create or replace function public.enforce_college_email_domain()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  allowed_domain text;
begin
  select lower(trim(setting_value))
    into allowed_domain
    from public.app_settings
    where setting_key = 'college_email_domain';

  if allowed_domain is null
    or new.email is null
    or new.email !~ '^[^@]+@[^@]+$'
    or lower(split_part(new.email, '@', 2)) <> allowed_domain then
    raise exception 'Sign-up requires an email address from the configured college domain'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_college_email_domain() from public, anon, authenticated;

drop trigger if exists enforce_college_email_domain on auth.users;
create trigger enforce_college_email_domain
before insert on auth.users
for each row execute function public.enforce_college_email_domain();
