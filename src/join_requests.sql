-- طلبات الانضمام لا تدخل جدول church_users ولا تحجز اسم دخول إلا بعد القبول
create table if not exists join_requests (
  id uuid primary key default gen_random_uuid(),
  username text not null,
  full_name text,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);
create index if not exists join_requests_status_idx on join_requests (status, created_at);

alter table join_requests enable row level security;
drop policy if exists "join_requests anon all" on join_requests;
create policy "join_requests anon all" on join_requests for all using (true) with check (true);

-- (اختياري) نقل الطلبات المعلّقة القديمة من church_users إلى الجدول الجديد
insert into join_requests (username, full_name, payload, status, created_at)
select lower(username), full_name, to_jsonb(u) - 'id' - 'created_at', 'pending', coalesce(created_at, now())
from church_users u where status = 'pending'
on conflict do nothing;
delete from church_users where status = 'pending';
