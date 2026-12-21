-- ═══════════════════════════════════════════════════════════════
-- إشعار تلقائي للناس أول ما يتضاف بث أو خبر أو أي محتوى جديد
-- شغّل الملف ده مرة واحدة في Supabase → SQL Editor → Run
-- آمن لو اتشغل أكتر من مرة. مش بيغير أي بيانات موجودة.
--
-- إزاي بيشتغل:
--   أي محتوى جديد منشور (بث، خبر، فيديو، صور، قداس، كلمة أبونا، رحلة)
--   ← بيتضاف إشعار في church_notifications لكل الناس (target_role = all)
--   ← يظهر في جرس البرنامج، وكمان بيوصل على الموبايل لو إشعارات
--     الموبايل متفعلة (الـ Webhook بتاع send-push في PUSH_SETUP.md).
-- ═══════════════════════════════════════════════════════════════

-- 1) المحتوى العام (church_public_content)
create or replace function public.notify_new_public_content()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  t   text;
  msg text;
begin
  -- أنواع المحتوى اللي بتستاهل إشعار بس (مش الإعدادات والشعار والثيم)
  if new.kind not in ('livestream', 'news', 'video', 'image', 'mass', 'hanna_word', 'trip') then
    return new;
  end if;
  -- مسودة؟ مفيش إشعار
  if coalesce(new.is_published, true) = false then
    return new;
  end if;
  -- تعديل: نبعت بس لو كان مسودة واتنشر دلوقتي
  if tg_op = 'UPDATE' and coalesce(old.is_published, true) = true then
    return new;
  end if;

  t := case new.kind
    when 'livestream' then 'بث مباشر: '
    when 'news'       then 'خبر جديد: '
    when 'video'      then 'فيديو جديد: '
    when 'image'      then 'صور جديدة: '
    when 'mass'       then 'موعد صلاة جديد: '
    when 'hanna_word' then 'كلمة جديدة من أبونا: '
    when 'trip'       then 'رحلة جديدة: '
  end || coalesce(nullif(trim(new.title), ''), 'من صفحة الكنيسة');

  msg := case
    when new.kind = 'livestream' and nullif(to_jsonb(new)->>'starts_at', '') is not null
      then 'يبدأ ' || to_char((to_jsonb(new)->>'starts_at')::timestamptz at time zone 'Africa/Cairo', 'YYYY-MM-DD HH12:MI AM')
    else left(coalesce(to_jsonb(new)->>'body', ''), 140)
  end;

  insert into public.church_notifications (title, message, type, target_role, is_read)
  values (left(t, 120), msg, 'public_content', 'all', false);

  return new;
exception when others then
  -- الإشعار عمره ما يوقف حفظ المحتوى
  return new;
end;
$$;

drop trigger if exists trg_notify_public_content on public.church_public_content;
create trigger trg_notify_public_content
after insert or update of is_published on public.church_public_content
for each row execute function public.notify_new_public_content();


-- 2) القداسات اللي الكاهن بيضيفها (priest_masses)
create or replace function public.notify_new_mass()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce((to_jsonb(new)->>'is_available')::boolean, true) = false then
    return new;
  end if;
  insert into public.church_notifications (title, message, type, target_role, is_read)
  values (
    left('موعد جديد: ' || coalesce(nullif(trim(to_jsonb(new)->>'mass_name'), ''), 'القداس الإلهي'), 120),
    trim(coalesce(to_jsonb(new)->>'mass_date', '') || ' ' || coalesce(to_jsonb(new)->>'mass_time', '')),
    'new_mass', 'all', false
  );
  return new;
exception when others then
  return new;
end;
$$;

drop trigger if exists trg_notify_new_mass on public.priest_masses;
create trigger trg_notify_new_mass
after insert on public.priest_masses
for each row execute function public.notify_new_mass();


-- 3) رحلات مكتب الرحلات أول ما تتنشر للشعب (church_trips)
create or replace function public.notify_public_trip()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(new.is_public, false) = false then
    return new;
  end if;
  if tg_op = 'UPDATE' and coalesce(old.is_public, false) = true then
    return new;
  end if;
  insert into public.church_notifications (title, message, type, target_role, is_read)
  values (
    left('رحلة جديدة: ' || coalesce(nullif(trim(to_jsonb(new)->>'title'), ''), 'رحلة'), 120),
    coalesce(to_jsonb(new)->>'trip_date', ''),
    'new_trip', 'all', false
  );
  return new;
exception when others then
  return new;
end;
$$;

drop trigger if exists trg_notify_public_trip on public.church_trips;
create trigger trg_notify_public_trip
after insert or update of is_public on public.church_trips
for each row execute function public.notify_public_trip();
