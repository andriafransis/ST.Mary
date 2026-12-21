-- ═══════════════════════════════════════════════════════════════
-- متابعة النشاط: الوقت في كل صفحة + مدة الاحتفاظ بالسجلات
-- شغّل الملف ده مرة واحدة في Supabase → SQL Editor → Run
-- آمن لو اتشغل أكتر من مرة. مش بيلمس أي بيانات للكنيسة.
-- ═══════════════════════════════════════════════════════════════

-- 1) جدول زيارات الصفحات
create table if not exists public.page_views (
  id               bigserial primary key,
  session_id       text,
  user_id          text not null,
  user_name        text,
  user_role        text,
  screen           text,
  card             text,
  label            text,
  device_type      text,
  opened_at        timestamptz not null default now(),
  closed_at        timestamptz,
  duration_seconds integer not null default 0,
  created_at       timestamptz not null default now()
);

create index if not exists page_views_user_time_idx on public.page_views (user_id, opened_at desc);
create index if not exists page_views_time_idx      on public.page_views (opened_at);

-- نفس طريقة باقي جداول البرنامج الحالية (من غير RLS)
alter table public.page_views disable row level security;
grant select, insert, delete on public.page_views to anon, authenticated;
grant usage, select on sequence public.page_views_id_seq to anon, authenticated;

-- 2) فهارس تسرّع صفحة متابعة الأفراد
create index if not exists activity_logs_user_time_idx on public.activity_logs (user_id, created_at desc);
create index if not exists user_sessions_user_time_idx on public.user_sessions (user_id, opened_at desc);

-- 3) مدة الاحتفاظ بالسجلات (3 أو 6 شهور) يختارها الأدمن من البرنامج
alter table public.church_settings
  add column if not exists log_retention_months integer not null default 6;

-- 4) دالة مسح السجلات القديمة (سجلات المتابعة بس، مش بيانات الكنيسة)
create or replace function public.purge_old_logs(months integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  m integer := case when months in (3, 6) then months else 6 end;
  cutoff timestamptz := now() - make_interval(months => m);
begin
  delete from public.page_views    where opened_at  < cutoff;
  delete from public.activity_logs where created_at < cutoff;
  delete from public.user_sessions where opened_at  < cutoff;
end;
$$;

grant execute on function public.purge_old_logs(integer) to anon, authenticated;
