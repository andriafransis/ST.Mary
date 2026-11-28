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

function watchWrite(builder, table, action) {
  let byId = false;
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
  wrapMethod('eq', ([col]) => { if (col === 'id') byId = true; });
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
      } catch { /* ignore */ }
      return res;
    }).then(onFulfilled, onRejected);
  };
  return builder;
}

const rawFrom = supabase.from.bind(supabase);
supabase.from = (table) => {
  const qb = rawFrom(table);
  ['insert', 'update', 'upsert', 'delete'].forEach(action => {
    const orig = qb[action]?.bind(qb);
    if (!orig) return;
    qb[action] = (...args) => watchWrite(orig(...args), table, action);
  });
  return qb;
};
