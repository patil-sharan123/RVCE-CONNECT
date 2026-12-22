-- Earlier accepted requests may predate the connections table or its acceptance RPC.
-- Restore only accepted pairs that have no connection row and are not blocked.
with accepted_pairs as (
  select distinct on (r.student_id, r.alumni_id)
    r.id as request_id,
    r.student_id,
    r.alumni_id,
    r.updated_at,
    r.created_at
  from public.connection_requests r
  where r.status = 'accepted'
    and not exists (
      select 1 from public.connections c
      where c.student_id = r.student_id and c.alumni_id = r.alumni_id
    )
    and not exists (
      select 1 from public.blocked_users b
      where (b.blocker_id = r.student_id and b.blocked_id = r.alumni_id)
         or (b.blocker_id = r.alumni_id and b.blocked_id = r.student_id)
    )
  order by r.student_id, r.alumni_id, r.updated_at desc, r.created_at desc
)
insert into public.connections(student_id, alumni_id, accepted_request_id, status, updated_at)
select student_id, alumni_id, request_id, 'active', now()
from accepted_pairs
on conflict (student_id, alumni_id) do nothing;

notify pgrst, 'reload schema';
