import { supabase } from './supabase';
import { SCREEN_LABELS } from './permissions';
import { stripEmoji } from './text';

/* ───────────────────────────────────────────────────────────────
   متابعة الصفحات: كل شاشة أو كارت بيفتحه المستخدم بيتسجل في
   جدول page_views بوقت الدخول والخروج والوقت الفعلي.
   الوقت الفعلي = الوقت اللي الشاشة فيه ظاهرة والمستخدم بيتعامل
   (لو ساب الموبايل مفتوح أكتر من 3 دقايق من غير لمس مش بيتحسب).
   ─────────────────────────────────────────────────────────────── */

const CARD_LABELS = {
  "admin_panel": {
    "users": "الحسابات",
    "roles_permissions": "الصلاحيات والأدوار",
    "occasion_types": "أنواع الصلوات والمناسبات",
    "nested_cards": "تخصيص الكروت",
    "logs": "سجل النشاط",
    "insights": "التقارير والتكريم",
    "backup": "النسخ الاحتياطي",
    "card_style": "شكل الكروت والأيقونات",
    "db_health": "فحص الاتصال بالبيانات",
    "demo_settings": "إعدادات الديمو",
    "setup_hub": "الإعدادات SETUP",
    "master_sheet": "شيت التسلسل الرسمي",
    "social_status": "الحالة الاجتماعية والوظيفية",
    "families": "الأسر",
    "event_invitations": "دعوات المناسبات (QR)",
    "events": "مواعيد القداسات والاجتماعات",
    "services": "الخدمات والفصول",
    "edu_center": "المركز التعليمي",
    "joseph_arimathea": "خدمة يوسف الرامي",
    "burial_and_caskets": "أماكن الدفن والصناديق وألحان يوسف الرامي",
    "categories": "تصنيفات بحث الحالة",
    "custom_cards": "كروت إضافية للكاهن",
    "hub": "الرئيسية",
    "settings": "الإعدادات"
  },
  "priest_panel": {
    "hub": "الرئيسية",
    "service_hub": "الخدمة",
    "confessions": "الاعترافات",
    "family_visitation": "افتقاد الأسر",
    "event_invitations": "دعوات المناسبات",
    "insights": "التقويم والتقارير",
    "certificates": "الشهادات الكنسية",
    "masses": "القداسات",
    "personal": "الجدول الخاص",
    "cases": "بحث الحالة",
    "edu_center": "المركز التعليمي",
    "joseph_arimathea": "يوسف الرامي"
  },
  "servant_panel": {
    "search": "كشف وبحث المخدومين",
    "attendance": "تسجيل الحضور الفوري",
    "followup": "افتقاد وغياب",
    "cases": "المتابعة وملاحظات الحالة",
    "my_invites": "دعواتي QR",
    "trips": "الرحلات",
    "analytics": "تحليلات ومكافآت الشهر",
    "growth": "النمو الروحي",
    "insights": "التقويم والمكتبة",
    "group_msg": "رسائل للفصل",
    "birthdays": "أعياد الميلاد",
    "invite": "دعوة لأبونا لمناسبة",
    "event_invites": "دعوات المناسبات (QR)",
    "hub": "الرئيسية"
  },
  "parent_panel": {
    "children": "الأبناء والمتابعة",
    "my_invites": "دعواتي QR",
    "linking": "ربط الأبناء",
    "campaigns": "العروض والرحلات",
    "masses": "القداسات والاجتماعات",
    "services": "الفصول والخدمات",
    "hub": "الرئيسية"
  },
  "member_panel": {
    "services": "خدماتي",
    "confessions": "مواعيد الاعتراف",
    "masses": "القداسات والصلوات",
    "trips": "الرحلات",
    "my_invites": "دعواتي QR",
    "invite": "دعوة لأبونا",
    "growth": "نموي الروحي"
  },
  "trips_office": {
    "hub": "الرئيسية",
    "add": "إضافة رحلة",
    "منتظمة": "الرحلات المنتظمة",
    "موسمية": "الرحلات الموسمية",
    "مصيفية": "الرحلات المصيفية",
    "مبيت": "رحلات المبيت والمؤتمرات"
  }
};

const IDLE_MS = 3 * 60 * 1000;
const TICK_MS = 5000;
const MIN_SECONDS = 3;
const SESSION_KEY = 'church_active_session_id';

let user = null;
let current = null; // { screen, card, label, openedAt, activeMs }
let lastInteraction = Date.now();
let ticker = null;
let listenersOn = false;

export function screenLabel(screen) {
  return stripEmoji(SCREEN_LABELS[screen] || ({ hidden_families: 'خدمة الأسر المستترة' })[screen] || screen || '');
}

export function viewLabel(screen, card) {
  const base = screenLabel(screen);
  if (!card || card === 'hub') return base;
  const c = CARD_LABELS[screen]?.[card] || card;
  return `${base} ← ${c}`;
}

function deviceType() {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  if (/iPad|Tablet/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) return 'تابلت';
  if (/Mobi|Android|iPhone|iPod/i.test(ua)) return 'موبايل';
  return 'كمبيوتر';
}

function visible() {
  return typeof document === 'undefined' || document.visibilityState === 'visible';
}

function tick() {
  if (!current) return;
  if (visible() && Date.now() - lastInteraction < IDLE_MS) current.activeMs += TICK_MS;
}

function flush(useBeacon = false) {
  if (!current || !user?.id) { current = null; return; }
  const v = current;
  current = null;
  const seconds = Math.round(v.activeMs / 1000);
  if (seconds < MIN_SECONDS) return;
  const row = {
    session_id: (typeof sessionStorage !== 'undefined' && sessionStorage.getItem(SESSION_KEY)) || null,
    user_id: String(user.id),
    user_name: user.full_name || user.username || 'مستخدم',
    user_role: user.role || '',
    screen: v.screen,
    card: v.card || null,
    label: v.label,
    device_type: deviceType(),
    opened_at: new Date(v.openedAt).toISOString(),
    closed_at: new Date().toISOString(),
    duration_seconds: seconds
  };
  try {
    if (useBeacon && supabase.supabaseUrl && supabase.supabaseKey) {
      fetch(`${supabase.supabaseUrl}/rest/v1/page_views`, {
        method: 'POST',
        keepalive: true,
        headers: {
          'Content-Type': 'application/json',
          apikey: supabase.supabaseKey,
          Authorization: `Bearer ${supabase.supabaseKey}`,
          Prefer: 'return=minimal'
        },
        body: JSON.stringify(row)
      }).catch(() => {});
    } else {
      supabase.from('page_views').insert([row]).then(() => {}, () => {});
    }
  } catch { /* المتابعة عمرها ما توقف البرنامج */ }
}

function onInteract() { lastInteraction = Date.now(); }

function onVisibility() {
  if (!visible()) {
    // خرج من البرنامج أو قفل الشاشة: نقفل الزيارة الحالية ونبدأ واحدة جديدة لما يرجع
    const keep = current && { screen: current.screen, card: current.card, label: current.label };
    flush(true);
    if (keep) current = { ...keep, openedAt: null, activeMs: 0, paused: true };
  } else if (current?.paused) {
    current = { ...current, openedAt: Date.now(), activeMs: 0, paused: false };
    lastInteraction = Date.now();
  }
}

function onLeave() { flush(true); }

function ensureListeners() {
  if (listenersOn || typeof window === 'undefined') return;
  listenersOn = true;
  ['pointerdown', 'keydown', 'scroll', 'touchstart'].forEach(ev => window.addEventListener(ev, onInteract, { passive: true, capture: true }));
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', onLeave);
  ticker = setInterval(tick, TICK_MS);
}

export function setTrackerUser(u) {
  if (user?.id && (!u || u.id !== user.id)) flush(true);
  user = u || null;
  if (user) ensureListeners();
}

/** سجّل إن المستخدم فتح شاشة (screen) أو كارت جوه الشاشة (card) */
export function trackView(screen, card = null) {
  if (!user?.id || !screen) return;
  if (current && current.screen === screen && (current.card || null) === (card || null)) return;
  flush(false);
  current = { screen, card: card || null, label: viewLabel(screen, card), openedAt: Date.now(), activeMs: 0, paused: !visible() };
  lastInteraction = Date.now();
}

export function stopTracking() {
  flush(true);
  user = null;
}

export function formatSeconds(sec = 0) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) return `${h} س ${m} د`;
  if (m > 0) return r ? `${m} د ${r} ث` : `${m} د`;
  return `${r} ث`;
}
