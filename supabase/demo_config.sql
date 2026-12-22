-- إعدادات النسخة التجريبية (الديمو)
-- جدول صغير فيه صف واحد بس: اسم الكنيسة والنصوص اللي بتظهر في الديمو.
-- مفيهوش أي بيانات أشخاص. الديمو بيقرا منه بس، والتعديل من كارت "إعدادات الديمو" في لوحة الإدارة.
create table if not exists public.demo_config (
  id            int primary key default 1 check (id = 1),
  church_name   text not null default 'كنيسة الشهيد مارمينا العجايبي بألف مسكن',
  saint_name    text not null default 'الشهيد العظيم مارمينا العجايبي',
  tagline       text default 'أهلاً بكم في بيت الرب',
  history       text default 'كنيسة عريقة تخدم أبناءها منذ عقود، وتقدّم خدمات روحية واجتماعية وتعليمية لكل الأعمار.',
  priest_name   text default 'أبونا يوحنا',
  updated_at    timestamptz default now()
);

insert into public.demo_config (id) values (1) on conflict (id) do nothing;
