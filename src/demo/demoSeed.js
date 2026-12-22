/* بيانات الديمو — كلها أسماء وأرقام وهمية، ومفيش أي بيانات حقيقية.
   التواريخ بتتحسب نسبةً لليوم عشان الديمو يفضل "حي" في أي وقت. */
import { DEMO_CHURCH_NAME, DEMO_SAINT_NAME, DEMO_PASSWORD, DEMO_ADMIN_PASSWORD } from './demoConfig';

const STATIC = {"church_public_content": [{"id": 999, "kind": "logo", "title": "الكنيسة التجريبية", "body": "", "url": "", "is_published": true, "created_at": "2026-01-01T00:00:00Z", "sort_order": 0}, {"kind": "history", "title": "تاريخ الكنيسة التجريبية", "body": "كنيسة عريقة تخدم أبناءها منذ عقود، وتقدّم خدمات روحية واجتماعية وتعليمية لكل الأعمار.", "id": 1, "is_published": true, "created_at": "2026-12-19T09:00:00Z", "sort_order": 1}, {"kind": "hanna_word", "title": "كلمة قدس أبينا", "body": "نصلي أن يملأ الرب قلوبنا سلامًا في صوم الميلاد المبارك، وأن نكون نورًا لمن حولنا.", "id": 2, "is_published": true, "created_at": "2026-12-19T08:00:00Z", "sort_order": 2}, {"kind": "priest_bio", "title": "القمص (اسم تجريبي)", "body": "كاهن الكنيسة وأب اعتراف.", "id": 3, "is_published": true, "created_at": "2026-12-19T07:00:00Z", "sort_order": 3}, {"kind": "priest_bio", "title": "القس (اسم تجريبي)", "body": "كاهن الكنيسة.", "id": 4, "is_published": true, "created_at": "2026-12-19T06:00:00Z", "sort_order": 4}, {"kind": "news", "title": "بدء صوم الميلاد المبارك وبرنامج العشيات", "body": "تقام العشيات يوميًا بعد القداس، وتفتح الكنيسة أبوابها للصلاة.", "event_date": "2026-12-20", "id": 5, "is_published": true, "created_at": "2026-12-19T05:00:00Z", "sort_order": 5}, {"kind": "news", "title": "اجتماع الأسر الشهري", "body": "يوم الجمعة بعد القداس بقاعة الكنيسة.", "event_date": "2026-12-24", "id": 6, "is_published": true, "created_at": "2026-12-19T04:00:00Z", "sort_order": 6}, {"kind": "news", "title": "معرض الكتاب الكنسي", "body": "بقاعة الاجتماعات طوال الأسبوع.", "event_date": "2026-12-22", "id": 7, "is_published": true, "created_at": "2026-12-19T03:00:00Z", "sort_order": 7}, {"kind": "mass", "title": "القداس الإلهي", "event_date": "2026-12-20", "time_text": "7:00 ص", "location": "الكنيسة الكبرى", "id": 8, "is_published": true, "created_at": "2026-12-19T02:00:00Z", "sort_order": 8}, {"kind": "mass", "title": "عشية صوم الميلاد", "event_date": "2026-12-21", "time_text": "6:00 م", "location": "الكنيسة الكبرى", "id": 9, "is_published": true, "created_at": "2026-12-19T01:00:00Z", "sort_order": 9}, {"kind": "livestream", "title": "بث القداس الإلهي", "url": "https://youtube.com", "starts_at": "2026-12-20T20:00:00Z", "ends_at": "2026-12-20T21:00:00Z", "id": 10, "is_published": true, "created_at": "2026-12-19T00:00:00Z", "sort_order": 10}, {"kind": "video", "title": "بث سابق: قداس الأحد", "url": "https://youtube.com", "event_date": "2026-12-12", "id": 11, "is_published": true, "created_at": "2026-12-18T23:00:00Z", "sort_order": 11}, {"kind": "image", "title": "نشاط الأطفال", "url": "", "id": 12, "is_published": true, "created_at": "2026-12-18T22:00:00Z", "sort_order": 12}, {"kind": "trip", "title": "رحلة دير الأنبا بيشوي", "body": "يوم واحد، السبت القادم.", "event_date": "2026-12-26", "id": 13, "is_published": true, "created_at": "2026-12-18T21:00:00Z", "sort_order": 13}, {"kind": "youtube_channel", "title": "قناة الكنيسة", "url": "https://youtube.com", "id": 14, "is_published": true, "created_at": "2026-12-18T20:00:00Z", "sort_order": 14}, {"kind": "facebook_page", "title": "صفحة الكنيسة", "url": "https://facebook.com", "id": 15, "is_published": true, "created_at": "2026-12-18T19:00:00Z", "sort_order": 15}, {"id": 998, "kind": "theme_config", "title": "theme", "body": "{\"headerBg\": \"from-[#5c1319] via-[#7a1c24] to-[#32060a]\"}", "is_published": true, "created_at": "2026-01-01T00:00:00Z"}], "page_views": [{"id": 1, "user_id": "u2", "screen": "trips_office", "card": "hub", "label": "مكتب الرحلات", "device_type": "موبايل", "opened_at": "2026-12-20T20:00:00Z", "duration_seconds": 298}, {"id": 3, "user_id": "u2", "screen": "priest_panel", "card": "masses", "label": "لوحة الأب الكاهن ← القداسات", "device_type": "موبايل", "opened_at": "2026-12-20T20:04:58Z", "duration_seconds": 340}, {"id": 5, "user_id": "u2", "screen": "priest_panel", "card": "confessions", "label": "لوحة الأب الكاهن ← الاعترافات", "device_type": "موبايل", "opened_at": "2026-12-20T20:10:38Z", "duration_seconds": 485}, {"id": 6, "user_id": "u2", "screen": "priest_panel", "card": "hub", "label": "لوحة الأب الكاهن", "device_type": "موبايل", "opened_at": "2026-12-20T20:18:43Z", "duration_seconds": 302}, {"id": 9, "user_id": "u2", "screen": "trips_office", "card": "hub", "label": "مكتب الرحلات", "device_type": "كمبيوتر", "opened_at": "2026-12-19T15:00:00Z", "duration_seconds": 263}, {"id": 11, "user_id": "u2", "screen": "priest_panel", "card": "family_visitation", "label": "لوحة الأب الكاهن ← افتقاد الأسر", "device_type": "كمبيوتر", "opened_at": "2026-12-19T15:04:23Z", "duration_seconds": 345}, {"id": 13, "user_id": "u2", "screen": "priest_panel", "card": "masses", "label": "لوحة الأب الكاهن ← القداسات", "device_type": "كمبيوتر", "opened_at": "2026-12-19T15:10:08Z", "duration_seconds": 399}, {"id": 15, "user_id": "u2", "screen": "priest_panel", "card": "family_visitation", "label": "لوحة الأب الكاهن ← افتقاد الأسر", "device_type": "كمبيوتر", "opened_at": "2026-12-19T15:16:47Z", "duration_seconds": 408}, {"id": 17, "user_id": "u2", "screen": "priest_panel", "card": "hub", "label": "لوحة الأب الكاهن", "device_type": "موبايل", "opened_at": "2026-12-18T23:00:00Z", "duration_seconds": 419}, {"id": 19, "user_id": "u2", "screen": "priest_panel", "card": "masses", "label": "لوحة الأب الكاهن ← القداسات", "device_type": "موبايل", "opened_at": "2026-12-18T23:06:59Z", "duration_seconds": 324}, {"id": 20, "user_id": "u2", "screen": "priest_panel", "card": "masses", "label": "لوحة الأب الكاهن ← القداسات", "device_type": "موبايل", "opened_at": "2026-12-18T23:12:23Z", "duration_seconds": 385}, {"id": 21, "user_id": "u2", "screen": "priest_panel", "card": "masses", "label": "لوحة الأب الكاهن ← القداسات", "device_type": "موبايل", "opened_at": "2026-12-18T23:18:48Z", "duration_seconds": 222}], "activity_logs": [{"id": "l0", "user_id": "u2", "action_type": "دخول_الموقع", "created_at": "2026-12-20T20:00:00Z", "description": "", "target_table": "user_sessions"}, {"id": "l2", "user_id": "u2", "action_type": "تلقائي_إضافة", "created_at": "2026-12-20T20:04:48Z", "description": "إضافة في «القداسات»: القداس الإلهي", "target_table": "x"}, {"id": "l4", "user_id": "u2", "action_type": "تلقائي_إضافة", "created_at": "2026-12-20T20:10:28Z", "description": "إضافة في «القداسات»: القداس الإلهي", "target_table": "x"}, {"id": "l7", "user_id": "u2", "action_type": "تلقائي_إضافة", "created_at": "2026-12-20T20:23:35Z", "description": "حذف في «مواعيد الاعتراف»", "target_table": "x"}, {"id": "l8", "user_id": "u2", "action_type": "دخول_الموقع", "created_at": "2026-12-19T15:00:00Z", "description": "", "target_table": "user_sessions"}, {"id": "l10", "user_id": "u2", "action_type": "تلقائي_إضافة", "created_at": "2026-12-19T15:04:13Z", "description": "تعديل في «الأسر (الافتقاد)»: أسرة تجريبية", "target_table": "x"}, {"id": "l12", "user_id": "u2", "action_type": "تلقائي_إضافة", "created_at": "2026-12-19T15:09:58Z", "description": "إضافة في «القداسات»: القداس الإلهي", "target_table": "x"}, {"id": "l14", "user_id": "u2", "action_type": "تلقائي_إضافة", "created_at": "2026-12-19T15:16:37Z", "description": "إضافة في «مواعيد الاعتراف»: موعد السبت 6 م", "target_table": "x"}, {"id": "l16", "user_id": "u2", "action_type": "دخول_الموقع", "created_at": "2026-12-18T23:00:00Z", "description": "", "target_table": "user_sessions"}, {"id": "l18", "user_id": "u2", "action_type": "تلقائي_إضافة", "created_at": "2026-12-18T23:06:49Z", "description": "إضافة في «الافتقاد»: زيارة أسرة تجريبية", "target_table": "x"}], "user_sessions": [{"id": "s0", "user_id": "u2", "user_name": "القمص تجريبي", "device_type": "موبايل", "os_browser": "Android / Chrome", "opened_at": "2026-12-20T20:00:00Z", "closed_at": "2026-12-20T20:25:00Z", "duration_seconds": 1500}, {"id": "s1", "user_id": "u2", "user_name": "القمص تجريبي", "device_type": "كمبيوتر", "os_browser": "Android / Chrome", "opened_at": "2026-12-19T15:00:00Z", "closed_at": "2026-12-19T15:25:00Z", "duration_seconds": 1500}, {"id": "s2", "user_id": "u2", "user_name": "القمص تجريبي", "device_type": "موبايل", "os_browser": "Android / Chrome", "opened_at": "2026-12-18T23:00:00Z", "closed_at": "2026-12-18T23:25:00Z", "duration_seconds": 1500}]};

export { DEMO_PASSWORD };
export const DEMO_ACCOUNTS = [
  { username: 'demo', label: 'كل الصلاحيات (إدارة)' },
  { username: 'priest', label: 'أب كاهن' },
  { username: 'servant', label: 'خادم' },
  { username: 'member', label: 'مخدوم' },
  { username: 'parent', label: 'ولي أمر' }
];

const DAY = 86400000;
const iso = (offsetDays, hh = 10) => { const t = new Date(Date.now() + offsetDays * DAY); t.setHours(hh, 0, 0, 0); return t.toISOString(); };
const day = (offsetDays) => { const t = new Date(Date.now() + offsetDays * DAY); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };
const shift = (s) => { /* يحوّل تواريخ ديسمبر 2026 الثابتة لتواريخ قريبة من النهارده */
  if (typeof s !== 'string' || !/^2026-12-\d\d/.test(s)) return s;
  const off = Number(s.slice(8, 10)) - 21;
  return s.length > 10 ? iso(off, Number(s.slice(11, 13)) || 10) : day(off);
};
const shiftRow = (r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, shift(v)]));

const U = (id, full_name, username, role, extra = {}) => ({
  id, full_name, username, role, password: DEMO_PASSWORD, status: 'active', permissions: {},
  phone: '0100000' + String(1000 + Number(id.replace(/\D/g, '') || 0)).slice(-4), created_at: '2026-01-01T00:00:00Z', ...extra
});

export function buildDemoSeed() {
  const users = [
    U('u1', 'مدير النظام', 'admin', 'admin', { gender: 'ذكر', password: DEMO_ADMIN_PASSWORD }),
    // حساب الزوار: يشوف ويعمل كل حاجة، ماعدا اسم الكنيسة وشكلها (fakeSupabase بيمنعها)
    U('u14', 'حساب التجربة (كل الصلاحيات)', 'demo', 'admin', { gender: 'ذكر', demo_guest: true }),
    U('u2', 'أبونا يوحنا (تجريبي)', 'priest', 'priest', { gender: 'ذكر' }),
    U('u3', 'مينا الخادم (تجريبي)', 'servant', 'servant', { gender: 'ذكر', assigned_class: 'ثانوي بنين', service_stage: 'ثانوي' }),
    U('u4', 'كيرلس مخدوم (تجريبي)', 'member', 'member', { gender: 'ذكر', assigned_class: 'ثانوي بنين', service_stage: 'ثانوي', dob: '2009-04-12', father_id: 'u7', mother_id: 'u12' }),
    U('u5', 'مارك سامح (تجريبي)', 'member2', 'member', { gender: 'ذكر', assigned_class: 'ثانوي بنين', service_stage: 'ثانوي', dob: '2009-' + day(3).slice(5) }),
    U('u6', 'بيشوي عادل (تجريبي)', 'member3', 'member', { gender: 'ذكر', assigned_class: 'ثانوي بنين', service_stage: 'ثانوي', dob: '2010-02-20' }),
    U('u7', 'سامي نبيل (ولي أمر تجريبي)', 'parent', 'parent', { gender: 'ذكر', dob: '1978-06-01', father_id: 'u10' }),
    U('u8', 'مريم الخادمة (تجريبي)', 'servant2', 'servant', { gender: 'أنثى', assigned_class: 'إعدادي بنات', service_stage: 'إعدادي' }),
    U('u9', 'مارينا جرجس (تجريبي)', 'member4', 'member', { gender: 'أنثى', assigned_class: 'إعدادي بنات', service_stage: 'إعدادي', dob: '2012-09-09' }),
    U('u10', 'نبيل حنا (جد تجريبي)', 'grand1', 'member', { gender: 'ذكر', dob: '1950-01-01' }),
    U('u11', 'يوسف سامي (تجريبي)', 'member5', 'member', { gender: 'ذكر', assigned_class: 'ابتدائي', service_stage: 'ابتدائي', dob: '2016-03-03', father_id: 'u7', mother_id: 'u12' }),
    U('u12', 'ماري فايز (تجريبي)', 'mother1', 'parent', { gender: 'أنثى', dob: '1982-01-15' }),
    U('u13', 'طلب انضمام جديد (تجريبي)', 'newuser', 'member', { gender: 'ذكر', status: 'pending' })
  ];

  const services = [
    { id: 's1', class_name: 'ثانوي بنين', stage_name: 'ثانوي', created_at: iso(-90) },
    { id: 's2', class_name: 'إعدادي بنات', stage_name: 'إعدادي', created_at: iso(-90) },
    { id: 's3', class_name: 'ابتدائي', stage_name: 'ابتدائي', created_at: iso(-90) }
  ];
  const groups = [
    { id: 'g1', group_name: 'ثانوي', sort_order: 1, created_at: iso(-90) },
    { id: 'g2', group_name: 'إعدادي', sort_order: 2, created_at: iso(-90) },
    { id: 'g3', group_name: 'ابتدائي', sort_order: 3, created_at: iso(-90) }
  ];

  // حضور آخر 6 أسابيع لمخدومين ثانوي
  const acts = [];
  ['u4', 'u5', 'u6'].forEach((m, mi) => {
    for (let w = 0; w < 6; w++) {
      const present = !(mi === 2 && w % 2 === 0);
      acts.push({
        id: `a-${m}-${w}`, member_id: m, servant_id: 'u3', activity_date: day(-7 * w - 1), activity_type: 'مدارس أحد',
        status_code: present ? 'present' : 'absent', attended: present, check_in_time: present ? '18:05' : null,
        expected_time: '18:00', delay_minutes: 0, notes: '', created_at: iso(-7 * w - 1)
      });
    }
  });

  const families = [
    { id: 'pf1', case_number: 1, head_name: 'أسرة تجريبية ١', spouse_full_name: 'زوجة تجريبية', phone: '01000002001', area: 'حي تجريبي', poverty_level: 'متوسط', housing: 'إيجار', case_notes: 'مثال لحالة رعاية (بيانات وهمية).', created_at: iso(-60) },
    { id: 'pf2', case_number: 2, head_name: 'أسرة تجريبية ٢', spouse_full_name: 'زوجة تجريبية ٢', phone: '01000002002', area: 'حي تجريبي ٢', poverty_level: 'شديد', housing: 'تمليك', case_notes: 'زيارة شهرية.', created_at: iso(-40) }
  ];
  const children = [
    { id: 'fc1', family_id: 'pf1', child_name: 'طفل تجريبي', dob: '2015-05-05', created_at: iso(-60) },
    { id: 'fc2', family_id: 'pf2', child_name: 'طفلة تجريبية', dob: '2013-08-08', created_at: iso(-40) }
  ];

  const db = {
    church_users: users,
    role_screens: [],
    church_settings: [{ id: 1, church_name: DEMO_CHURCH_NAME, virgin_mary_image_url: '', log_retention_months: 3 }],
    church_services: services,
    service_groups: groups,
    member_activities: acts,
    attendance_records: [],
    church_events: [
      { id: 'e1', title: 'اجتماع ثانوي', event_type: 'اجتماع', day_of_week: 5, event_time: '18:00', created_at: iso(-30) },
      { id: 'e2', title: 'اجتماع الشباب', event_type: 'اجتماع', day_of_week: 4, event_time: '19:30', created_at: iso(-30) }
    ],
    priest_masses: [
      { id: 'pm1', mass_name: 'القداس الإلهي', mass_date: day(1), mass_time: '07:00', church_name: 'الكنيسة الكبرى', is_available: true, priest_id: 'u2' },
      { id: 'pm2', mass_name: 'عشية', mass_date: day(2), mass_time: '18:00', church_name: 'الكنيسة الكبرى', is_available: true, priest_id: 'u2' }
    ],
    priest_confession_slots: [
      { id: 'cs1', priest_id: 'u2', slot_date: day(2), start_time: '17:00', end_time: '19:00', is_available: true }
    ],
    confession_bookings: [],
    church_trips: [
      { id: 't1', title: 'رحلة دير تجريبية', trip_date: day(5), is_public: true, source_type: 'general_office', price: 250, capacity: 50, destination: 'وادي النطرون', created_at: iso(-10) }
    ],
    pastoral_families: families,
    family_children: children,
    church_notifications: [
      { id: 'n1', title: 'أهلاً بك في النسخة التجريبية', message: 'كل البيانات هنا وهمية — جرّب براحتك.', type: 'info', target_role: 'all', is_read: false, created_at: iso(0, 8) },
      { id: 'n2', title: 'رحلة جديدة', message: 'تم فتح الحجز لرحلة الدير التجريبية.', type: 'trip', target_role: 'all', is_read: false, created_at: iso(-1) }
    ],
    spiritual_notes: [], case_categories: [], priest_custom_cards: [], servant_member_notes: [],
    priest_personal_schedule: [], priest_invitations: [], joseph_arimathea_cases: [], joseph_memorial_requests: []
  };
  Object.entries(STATIC).forEach(([k, rows]) => { db[k] = rows.map(shiftRow); });
  // اسم الكنيسة في الديمو
  applyDemoIdentity(db);
  return db;
}

/* يطبّق اسم الكنيسة والنصوص على بيانات الديمو.
   المصدر: كارت "إعدادات الديمو" في البرنامج الحقيقي (remote)، ولو مش متاح: demoConfig.js.
   بيتعاد تلقائي عند كل الزوار لما أي قيمة تتغير. */
export function applyDemoIdentity(db, remote = null) {
  const pick = (k, fallback) => {
    const v = remote && typeof remote[k] === 'string' ? remote[k].trim() : '';
    return v || fallback;
  };
  const cfg = {
    church: pick('church_name', DEMO_CHURCH_NAME),
    saint: pick('saint_name', DEMO_SAINT_NAME),
    tagline: pick('tagline', ''),
    history: pick('history', ''),
    priest: pick('priest_name', '')
  };
  const key = JSON.stringify(cfg);
  if (db._identity === key) return false;
  if (Array.isArray(db.church_settings) && db.church_settings[0]) db.church_settings[0].church_name = cfg.church;
  db.church_public_content = (db.church_public_content || []).map(r => {
    if (r.kind === 'logo') return { ...r, title: cfg.church, ...(cfg.tagline ? { time_text: cfg.tagline } : {}) };
    if (r.kind === 'history') return { ...r, title: 'تاريخ ' + cfg.church, ...(cfg.history ? { body: cfg.history } : {}) };
    if (r.kind === 'theme_config') {
      let body = {};
      try { body = JSON.parse(r.body || '{}'); } catch { /* ignore */ }
      return { ...r, body: JSON.stringify({ ...body, saint_name: cfg.saint, mary_caption: '' }) };
    }
    return r;
  });
  if (cfg.priest) {
    const pr = (db.church_users || []).find(u => u.id === 'u2');
    if (pr) pr.full_name = cfg.priest;
  }
  db._identity = key;
  return true;
}
