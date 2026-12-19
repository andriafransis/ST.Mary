-- الحجز المؤقت وآخر موعد للسداد في الرحلات — آمن للتشغيل أكتر من مرة
alter table church_trips        add column if not exists payment_deadline date;
alter table trip_registrations  add column if not exists hold_until timestamptz;
alter table trip_registrations  add column if not exists is_paid boolean not null default false;
notify pgrst, 'reload schema';
