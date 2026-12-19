-- ============================================================
-- تحديثات: بث بوقت بداية/نهاية + رقم تليفون واحد لكل حساب
--         + سبب الرفض + ترقيم العضوية المتسلسل عند القبول فقط
-- آمن للتشغيل أكتر من مرة (if not exists). شغّله في Supabase > SQL Editor.
-- ============================================================

-- 1) البث: وقت الظهور والاختفاء
alter table church_public_content
  add column if not exists starts_at timestamptz,
  add column if not exists ends_at   timestamptz;

-- 2) طلبات الانضمام: سبب الرفض + الرقم الموحّد
alter table join_requests
  add column if not exists rejection_reason text,
  add column if not exists rejected_at      timestamptz,
  add column if not exists phone_norm       text;

create index if not exists join_requests_phone_norm_idx on join_requests (phone_norm) where status = 'pending';

-- تعبئة phone_norm للطلبات المعلّقة الحالية (أرقام عربية / +20 / 0020 → 01xxxxxxxxx)
update join_requests
set phone_norm = (
  with d as (
    select regexp_replace(translate(coalesce(payload->>'phone',''), '٠١٢٣٤٥٦٧٨٩', '0123456789'), '\D', '', 'g') as x
  )
  select case
    when x like '0020%' then '0' || substr(x, 5)
    when x like '20%' and length(x) >= 12 then '0' || substr(x, 3)
    when length(x) = 10 and x not like '0%' then '0' || x
    else x end
  from d
)
where phone_norm is null;

-- 3) ترقيم العضوية: بيتحدد عند القبول فقط، متسلسل (1،2،3...) بدون فجوات من الطلبات المرفوضة
alter table church_users add column if not exists member_no integer;

create or replace function assign_member_no() returns trigger
language plpgsql as $$
begin
  if new.status = 'approved' and new.member_no is null then
    perform pg_advisory_xact_lock(727001);
    select coalesce(max(member_no), 0) + 1 into new.member_no from church_users;
  end if;
  return new;
end $$;

drop trigger if exists trg_assign_member_no on church_users;
create trigger trg_assign_member_no
  before insert or update of status on church_users
  for each row execute function assign_member_no();

-- ترقيم المقبولين الحاليين بترتيب تاريخ الإنشاء (مرة واحدة)
with ordered as (
  select id, row_number() over (order by created_at nulls last, id) + coalesce((select max(member_no) from church_users), 0) as n
  from church_users where status = 'approved' and member_no is null
)
update church_users u set member_no = o.n from ordered o where u.id = o.id;

notify pgrst, 'reload schema';

-- ── (اختياري) تشخيص: أرقام تليفون مكررة في الحسابات الحالية ──
-- select right(regexp_replace(phone,'\D','','g'), 10) as tail, count(*), array_agg(username)
-- from church_users where coalesce(phone,'') <> '' group by 1 having count(*) > 1;
