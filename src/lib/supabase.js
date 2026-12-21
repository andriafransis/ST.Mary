import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

/* ───────────────────────────────────────────────────────────────
   شبكة أمان على كل عمليات الكتابة (إضافة / تعديل / حذف):
   - أي خطأ من الداتابيز يظهر للمستخدم برسالة واضحة بدل ما يسكت.
   - حذف بالـ id ماحذفش أي صف (غالباً صلاحيات RLS) يظهر تنبيه
     بدل ما يبان إنه نجح ويرجع بعد الريفرش.
   مش بتغيّر نتيجة العملية ولا بتوقف الكود اللي بيستخدمها.
   ─────────────────────────────────────────────────────────────── */
const SILENT_TABLES = new Set([
  'push_subscriptions', 'church_notification_reads', 'activity_logs', 'church_activity_logs'
]);
const lastShown = new Map();

function showDbToast(text) {
  try {
    if (typeof document === 'undefined') return;
    const now = Date.now();
    if (now - (lastShown.get(text) || 0) < 4000) return;
    lastShown.set(text, now);
    const el = document.createElement('div');
    el.setAttribute('dir', 'rtl');
    el.setAttribute('role', 'alert');
    el.textContent = text;
    el.style.cssText =
      'position:fixed;left:12px;right:12px;bottom:16px;z-index:99999;max-width:520px;margin:0 auto;' +
      'background:#7a1c24;color:#fff;padding:12px 14px;border-radius:14px;font:700 13px/1.6 system-ui,sans-serif;' +
      'box-shadow:0 10px 30px rgba(0,0,0,.35);cursor:pointer';
    el.onclick = () => el.remove();
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 7000);
  } catch { /* ignore */ }
}

function friendlyError(table, action, error) {
  const msg = String(error?.message || error || '');
  const verb = { insert: 'الإضافة', update: 'التعديل', upsert: 'الحفظ', delete: 'الحذف' }[action] || 'العملية';
  if (/row-level security|permission denied/i.test(msg)) {
    return `⚠️ ${verb} فشلت على جدول (${table}) بسبب سياسة الأمان RLS في Supabase. شغّل سياسة مفتوحة للجدول ده.`;
  }
  if (/does not exist|schema cache|Could not find/i.test(msg)) {
    return `⚠️ ${verb} فشلت: جدول أو عمود ناقص في الداتابيز (${table}). ${msg}`;
  }
  return `⚠️ ${verb} فشلت (${table}): ${msg}`;
}

function watchWrite(builder, table, action, payload) {
  let byId = false;
  let idValue = null;
  let hasSelect = false;
  const wrapMethod = (name, onCall) => {
    const orig = builder[name];
    if (typeof orig !== 'function') return;
    builder[name] = function wrapped(...args) {
      onCall(args);
      const out = orig.apply(builder, args);
      return out;
    };
  };
  wrapMethod('eq', ([col, val]) => { if (col === 'id') { byId = true; idValue = val; } });
  wrapMethod('in', ([col]) => { if (col === 'id') byId = true; });
  wrapMethod('select', () => { hasSelect = true; });

  const origThen = builder.then.bind(builder);
  builder.then = (onFulfilled, onRejected) => {
    if (action === 'delete' && byId && !hasSelect) {
      try { builder.select(); } catch { /* ignore */ }
    }
    return origThen(res => {
      try {
        if (!SILENT_TABLES.has(table)) {
          if (res?.error) {
            showDbToast(friendlyError(table, action, res.error));
          } else if (action === 'delete' && byId && Array.isArray(res?.data) && res.data.length === 0) {
            showDbToast(`⚠️ الحذف ماحذفش أي حاجة من (${table}). غالباً مفيش صلاحية حذف أو العنصر اتمسح قبل كده.`);
          }
        }
        if (!res?.error && !(action === 'delete' && byId && Array.isArray(res?.data) && res.data.length === 0)) {
          writeAudit(table, action, payload, idValue, res);
        }
      } catch { /* ignore */ }
      return res;
    }).then(onFulfilled, onRejected);
  };
  return builder;
}

const rawFrom = supabase.from.bind(supabase);

/* ───────────────────────────────────────────────────────────────
   سجل العمليات التلقائي: أي إضافة / تعديل / حذف ناجح بيتسجل في
   activity_logs باسم المستخدم الحالي (من غير ما نعدل كل شاشة).
   ─────────────────────────────────────────────────────────────── */
const NO_AUDIT = new Set([
  'activity_logs', 'church_activity_logs', 'user_sessions', 'page_views', 'push_subscriptions',
  'church_notifications', 'church_notification_reads'
]);
export const TABLE_LABELS = {
  "church_public_content": "محتوى الصفحة العامة",
  "church_users": "الحسابات",
  "service_assignments": "تسكين الخدمات",
  "priest_personal_schedule": "جدول الكاهن الخاص",
  "katameros_special": "القطمارس",
  "joseph_audio_tracks": "ألحان يوسف الرامي",
  "joseph_memorial_requests": "كروت الترحيم",
  "family_children": "أبناء الأسر",
  "service_groups": "مجموعات الخدمة",
  "priest_custom_entries": "كروت الكاهن",
  "pastoral_families": "الأسر (الافتقاد)",
  "funeral_caskets": "الصناديق",
  "church_services": "الخدمات والفصول",
  "trip_registrations": "حجز الرحلات",
  "service_settings": "إعدادات الخدمة",
  "role_screens": "الصلاحيات",
  "priest_masses": "القداسات",
  "priest_confession_slots": "مواعيد الاعتراف",
  "church_trips": "الرحلات",
  "member_rewards": "المكافآت",
  "liturgy_books": "المكتبة",
  "joseph_arimathea_cases": "حالات الوفاة",
  "join_requests": "طلبات الانضمام",
  "family_attachments": "مرفقات الأسر",
  "edu_teachers": "المدرسين",
  "edu_lessons": "دروس المركز التعليمي",
  "deacon_schedules": "جدول الشمامسة",
  "church_visitations": "الافتقاد",
  "church_priest_schedules": "جداول الكهنة",
  "church_hall_settings": "القاعات",
  "church_events": "المواعيد والاجتماعات",
  "case_categories": "تصنيفات بحث الحالة",
  "burial_locations": "أماكن الدفن",
  "whatsapp_templates": "قوالب الواتساب",
  "trip_payments": "مدفوعات الرحلات",
  "spiritual_task_logs": "المهام الروحية",
  "reward_campaigns": "العروض والمسابقات",
  "priest_custom_cards": "كروت الكاهن الإضافية",
  "edu_teacher_attendance": "حضور المدرسين",
  "edu_subjects": "المواد",
  "edu_student_attendance": "حضور الطلاب",
  "edu_bookings": "حجوزات المركز التعليمي",
  "deacon_ordinations": "رسامات الشمامسة",
  "church_general_settings": "الإعدادات العامة",
  "baptism_records": "سجل المعمودية",
  "user_children": "ربط الأبناء",
  "spiritual_tasks": "المهام الروحية",
  "spiritual_quizzes": "المسابقات الروحية",
  "spiritual_quiz_attempts": "حل المسابقات",
  "service_group_posts": "رسائل الفصل",
  "servant_member_notes": "ملاحظات الخادم",
  "nested_cards": "تخصيص الكروت",
  "member_siblings": "الإخوة",
  "member_notes": "ملاحظات المخدومين",
  "member_activities": "الحضور والأنشطة",
  "katameros_readings": "قراءات القطمارس",
  "edu_teacher_payouts": "محاسبة المدرسين",
  "daily_verses": "آية اليوم",
  "church_settings": "إعدادات الكنيسة",
  "church_invitations": "دعوات المناسبات"
};
const ACTION_VERB = { insert: 'إضافة', update: 'تعديل', upsert: 'حفظ', delete: 'حذف' };

let auditUser = null;
export function setAuditUser(u) { auditUser = u || null; }

function pickName(obj) {
  if (!obj || typeof obj !== 'object') return '';
  const v = obj.full_name || obj.title || obj.name || obj.member_name || obj.deceased_name || obj.mass_name || obj.subject_name || '';
  return typeof v === 'string' ? v.slice(0, 60) : '';
}

function writeAudit(table, action, payload, targetId, res) {
  try {
    if (!auditUser?.id || NO_AUDIT.has(table)) return;
    const rows = Array.isArray(payload) ? payload : payload ? [payload] : [];
    const returned = Array.isArray(res?.data) ? res.data : res?.data ? [res.data] : [];
    const count = Math.max(rows.length, returned.length, 1);
    const name = pickName(rows[0]) || pickName(returned[0]);
    const label = TABLE_LABELS[table] || table;
    const verb = ACTION_VERB[action] || action;
    const desc = `${verb} في «${label}»${name ? `: ${name}` : ''}${count > 1 ? ` (${count} سجل)` : ''}`;
    const id = targetId ?? returned[0]?.id ?? rows[0]?.id ?? null;
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
    const device = /iPad|Tablet/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua)) ? 'تابلت' : /Mobi|Android|iPhone|iPod/i.test(ua) ? 'موبايل' : 'كمبيوتر';
    rawFrom('activity_logs').insert([{
      session_id: (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('church_active_session_id')) || null,
      user_id: auditUser.id,
      user_name: auditUser.full_name || auditUser.username || 'مستخدم',
      user_role: auditUser.role || 'unknown',
      device_type: device,
      action_type: `تلقائي_${verb}`,
      target_table: table,
      target_id: id != null ? String(id) : null,
      description: desc,
      metadata: { auto: true, count }
    }]).then(() => {}, () => {});
  } catch { /* السجل عمره ما يوقف البرنامج */ }
}

supabase.from = (table) => {
  const qb = rawFrom(table);
  ['insert', 'update', 'upsert', 'delete'].forEach(action => {
    const orig = qb[action]?.bind(qb);
    if (!orig) return;
    qb[action] = (...args) => watchWrite(orig(...args), table, action, action === 'delete' ? null : args[0]);
  });
  return qb;
};
