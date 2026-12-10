-- Preserve the account type selected by a new member during registration.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare requested_role public.user_role;
begin
  requested_role := case
    when new.raw_user_meta_data->>'role' = 'alumni'
      then 'alumni'::public.user_role
    else 'student'::public.user_role
  end;

  insert into public.profiles(id, full_name, role, verification_status)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    requested_role,
    case
      when requested_role = 'alumni' then 'pending'::public.verification_state
      else 'unsubmitted'::public.verification_state
    end
  );
  return new;
end
$$;
