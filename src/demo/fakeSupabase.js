/* ───────────────────────────────────────────────────────────────
   نسخة الديمو: قاعدة بيانات وهمية جوه المتصفح بدل Supabase.
   - مفيش أي اتصال بالداتابيز الحقيقية خالص.
   - البيانات وهمية (من demoSeed.js) وبتتحفظ على جهاز اللي بيجرب بس.
   - أي حاجة يضيفها أو يعدلها بتفضل عنده لحد ما يدوس "إعادة الديمو".
   ─────────────────────────────────────────────────────────────── */
import { buildDemoSeed, applyDemoIdentity } from './demoSeed';

const STORE_KEY = 'church_demo_db_v2';
let DB = null;

function load() {
  if (DB) return DB;
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) DB = JSON.parse(raw);
  } catch { DB = null; }
  if (!DB || typeof DB !== 'object') DB = buildDemoSeed();
  if (applyDemoIdentity(DB, readRemoteCache())) {
    try { localStorage.removeItem('church_public_theme_cache'); } catch { /* ignore */ }
    save();
  }
  return DB;
}

const REMOTE_KEY = 'church_demo_remote_identity';
function readRemoteCache() {
  try { return JSON.parse(localStorage.getItem(REMOTE_KEY) || 'null'); } catch { return null; }
}

/* بيقرا إعدادات الديمو (اسم الكنيسة والنصوص) من جدول demo_config بس — قراءة فقط.
   ده الاتصال الوحيد بالشبكة في الديمو كله، ومفيش في الجدول ده أي بيانات أشخاص.
   لو القيم اتغيرت عن آخر مرة، الصفحة بتتعمل لها تحديث مرة واحدة عشان تبان. */
export async function syncDemoIdentity() {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) return;
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 6000);
    const res = await fetch(`${url}/rest/v1/demo_config?id=eq.1&select=church_name,saint_name,tagline,history,priest_name`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` }, signal: ctrl.signal
    });
    clearTimeout(t);
    if (!res.ok) return;
    const rows = await res.json();
    const remote = Array.isArray(rows) ? rows[0] : null;
    if (!remote) return;
    const before = localStorage.getItem(REMOTE_KEY);
    const now = JSON.stringify(remote);
    if (before === now) return;
    localStorage.setItem(REMOTE_KEY, now);
    if (applyDemoIdentity(load(), remote)) {
      try { localStorage.removeItem('church_public_theme_cache'); } catch { /* ignore */ }
      try { localStorage.setItem(STORE_KEY, JSON.stringify(DB)); } catch { /* ignore */ }
      window.location.reload();
    }
  } catch { /* مفيش نت أو الجدول مش موجود: نكمل بالقيم الحالية */ }
}

let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(DB)); } catch { /* المساحة خلصت: نكمل من غير حفظ */ }
  }, 150);
}

export function resetDemo() {
  try { localStorage.removeItem(STORE_KEY); } catch { /* ignore */ }
  DB = null;
}

const table = (name) => {
  const db = load();
  if (!Array.isArray(db[name])) db[name] = [];
  return db[name];
};

let idSeq = Date.now();
const newId = () => (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `demo-${++idSeq}`);
const clone = (x) => (x == null ? x : JSON.parse(JSON.stringify(x)));

/* ---------- مقارنات الفلاتر ---------- */
const norm = (v) => (v === undefined ? null : v);
const cmp = (a, b) => {
  if (a == null && b == null) return 0;
  if (a == null) return -1;
  if (b == null) return 1;
  const na = Number(a), nb = Number(b);
  if (typeof a !== 'boolean' && a !== '' && b !== '' && !Number.isNaN(na) && !Number.isNaN(nb) && typeof a !== 'object') return na - nb;
  return String(a).localeCompare(String(b));
};
const likeToRe = (pat, flags) => new RegExp('^' + String(pat).replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.') + '$', flags);
const parseVal = (v) => {
  if (v === 'null') return null;
  if (v === 'true') return true;
  if (v === 'false') return false;
  return v;
};

function test(row, col, op, val) {
  const v = norm(row[col]);
  switch (op) {
    case 'eq': return val === null ? v === null : (v != null && String(v) === String(val));
    case 'neq': return val === null ? v !== null : String(v) !== String(val);
    case 'gt': return v != null && cmp(v, val) > 0;
    case 'gte': return v != null && cmp(v, val) >= 0;
    case 'lt': return v != null && cmp(v, val) < 0;
    case 'lte': return v != null && cmp(v, val) <= 0;
    case 'is': return val === null ? v === null : v === val;
    case 'in': return (val || []).map(String).includes(String(v));
    case 'like': return v != null && likeToRe(val, '').test(String(v));
    case 'ilike': return v != null && likeToRe(val, 'i').test(String(v));
    case 'contains':
      if (Array.isArray(v)) return [].concat(val).every(x => v.includes(x));
      if (v && typeof v === 'object') return Object.entries(val || {}).every(([k, x]) => String(v[k]) === String(x));
      return false;
    case 'overlaps': return Array.isArray(v) && [].concat(val).some(x => v.includes(x));
    default: return true;
  }
}

function parseOr(expr) {
  // "a.eq.1,b.ilike.%x%" (بدون تداخل and/or)
  return String(expr || '').split(/,(?![^(]*\))/).map(part => {
    const m = part.match(/^([^.]+)\.(not\.)?([a-z]+)\.(.*)$/);
    if (!m) return () => true;
    const [, col, not, op, rawVal] = m;
    let val = rawVal;
    if (op === 'in') val = rawVal.replace(/^\(|\)$/g, '').split(',').map(s => s.replace(/^"|"$/g, ''));
    else val = parseVal(rawVal);
    return (row) => (not ? !test(row, col, op, val) : test(row, col, op, val));
  });
}

/* ---------- حساب الزوار: كل حاجة متاحة ماعدا هوية الكنيسة ---------- */
const LOCK_MSG = 'في النسخة التجريبية: تغيير اسم الكنيسة وشعارها وشكلها متاح للأدمن بس';
const IDENTITY_KINDS = new Set(['logo', 'theme_config']);
const IDENTITY_COLS = ['church_name', 'logo_url', 'virgin_mary_image_url'];
function isGuest() {
  try {
    const id = localStorage.getItem('church_app_logged_user_id');
    const u = (load().church_users || []).find(x => String(x.id) === String(id));
    return Boolean(u?.demo_guest);
  } catch { return false; }
}
function guardGuest(tableName, st, rows, match) {
  if (st.action === 'select' || !isGuest()) return null;
  const list = [].concat(st.payload || []);
  if (tableName === 'church_settings') {
    if (list.some(p => IDENTITY_COLS.some(c => p && c in p))) return LOCK_MSG;
  }
  if (tableName === 'church_public_content') {
    if (list.some(p => p && IDENTITY_KINDS.has(p.kind))) return LOCK_MSG;
    if ((st.action === 'update' || st.action === 'delete') && rows.some(r => match(r) && IDENTITY_KINDS.has(r.kind))) return LOCK_MSG;
  }
  if (tableName === 'church_users') {
    // مايقدرش يغيّر صلاحيات نفسه أو حساب الأدمن
    if ((st.action === 'update' || st.action === 'delete') && rows.some(r => match(r) && (r.demo_guest || r.id === 'u1'))) return 'في النسخة التجريبية: الحساب ده مقفول';
  }
  return null;
}

/* ---------- Query builder (نفس شكل supabase-js) ---------- */
function query(tableName) {
  const st = {
    action: 'select', payload: null, filters: [], orders: [], limit: null, range: null,
    single: false, maybe: false, returning: false, count: null, head: false, onConflict: null
  };

  const run = () => {
    const rows = table(tableName);
    const match = (r) => st.filters.every(f => f(r));
    let out = [];
    let error = null;

    const blocked = guardGuest(tableName, st, rows, match);
    if (blocked) return { data: null, error: { message: blocked, code: 'DEMO_LOCKED' } };

    if (st.action === 'insert' || st.action === 'upsert') {
      const list = [].concat(st.payload || []);
      list.forEach(item => {
        const row = { ...item };
        if (st.action === 'upsert') {
          const keys = st.onConflict ? st.onConflict.split(',').map(s => s.trim()) : ['id'];
          const existing = rows.find(r => keys.every(k => row[k] !== undefined && String(r[k]) === String(row[k])));
          if (existing) { Object.assign(existing, row); out.push(existing); return; }
        }
        if (row.id === undefined || row.id === null) row.id = newId();
        if (!row.created_at) row.created_at = new Date().toISOString();
        rows.push(row);
        out.push(row);
      });
      save();
    } else if (st.action === 'update') {
      rows.forEach(r => { if (match(r)) { Object.assign(r, st.payload || {}); out.push(r); } });
      save();
    } else if (st.action === 'delete') {
      const keep = [];
      rows.forEach(r => (match(r) ? out.push(r) : keep.push(r)));
      rows.length = 0;
      rows.push(...keep);
      save();
    } else {
      out = rows.filter(match);
    }

    if (st.action === 'select' || st.returning) {
      if (st.orders.length) {
        out = [...out].sort((a, b) => {
          for (const o of st.orders) {
            const c = cmp(a[o.col], b[o.col]);
            if (c !== 0) return o.asc ? c : -c;
          }
          return 0;
        });
      }
      const total = out.length;
      if (st.range) out = out.slice(st.range[0], st.range[1] + 1);
      if (st.limit != null) out = out.slice(0, st.limit);
      out = clone(out).map(r => {
        // علاقة الأبناء الوحيدة المستخدمة في البرنامج: children:family_children(*)
        if (tableName === 'pastoral_families' && st.withChildren) {
          r.children = clone(table('family_children').filter(c => String(c.family_id) === String(r.id)));
        }
        return r;
      });
      if (st.single || st.maybe) {
        if (out.length === 0) return { data: null, error: st.single ? { message: 'No rows found', code: 'PGRST116' } : null };
        return { data: out[0], error: null, count: total };
      }
      return { data: st.head ? null : out, error, count: total };
    }
    return { data: null, error, count: out.length };
  };

  const api = {
    select(cols, opts = {}) {
      if (st.action === 'select') {
        if (opts.count) st.count = opts.count;
        if (opts.head) st.head = true;
      } else st.returning = true;
      if (typeof cols === 'string' && cols.includes('family_children')) st.withChildren = true;
      return api;
    },
    insert(p) { st.action = 'insert'; st.payload = clone(p); return api; },
    upsert(p, opts = {}) { st.action = 'upsert'; st.payload = clone(p); st.onConflict = opts.onConflict || null; return api; },
    update(p) { st.action = 'update'; st.payload = clone(p); return api; },
    delete() { st.action = 'delete'; return api; },
    eq(c, v) { st.filters.push(r => test(r, c, 'eq', v)); return api; },
    neq(c, v) { st.filters.push(r => test(r, c, 'neq', v)); return api; },
    gt(c, v) { st.filters.push(r => test(r, c, 'gt', v)); return api; },
    gte(c, v) { st.filters.push(r => test(r, c, 'gte', v)); return api; },
    lt(c, v) { st.filters.push(r => test(r, c, 'lt', v)); return api; },
    lte(c, v) { st.filters.push(r => test(r, c, 'lte', v)); return api; },
    is(c, v) { st.filters.push(r => test(r, c, 'is', v)); return api; },
    in(c, v) { st.filters.push(r => test(r, c, 'in', v)); return api; },
    like(c, v) { st.filters.push(r => test(r, c, 'like', v)); return api; },
    ilike(c, v) { st.filters.push(r => test(r, c, 'ilike', v)); return api; },
    contains(c, v) { st.filters.push(r => test(r, c, 'contains', v)); return api; },
    overlaps(c, v) { st.filters.push(r => test(r, c, 'overlaps', v)); return api; },
    match(obj) { Object.entries(obj || {}).forEach(([c, v]) => st.filters.push(r => test(r, c, 'eq', v))); return api; },
    not(c, op, v) {
      const val = op === 'in' ? String(v).replace(/^\(|\)$/g, '').split(',') : parseVal(v);
      st.filters.push(r => !test(r, c, op, val)); return api;
    },
    filter(c, op, v) { st.filters.push(r => test(r, c, op, parseVal(v))); return api; },
    or(expr) { const parts = parseOr(expr); st.filters.push(r => parts.some(p => p(r))); return api; },
    textSearch(c, v) { st.filters.push(r => String(r[c] || '').includes(String(v))); return api; },
    order(col, opts = {}) { st.orders.push({ col, asc: opts.ascending !== false }); return api; },
    limit(n) { st.limit = n; return api; },
    range(a, b) { st.range = [a, b]; return api; },
    single() { st.single = true; return api; },
    maybeSingle() { st.maybe = true; return api; },
    abortSignal() { return api; },
    returns() { return api; },
    throwOnError() { return api; },
    then(ok, bad) {
      let res;
      try { res = run(); } catch (e) { res = { data: null, error: { message: String(e?.message || e) } }; }
      return new Promise(r => setTimeout(() => r(res), 40)).then(ok, bad);
    },
    catch(bad) { return api.then(x => x, bad); },
    finally(fn) { return api.then(x => { fn?.(); return x; }); }
  };
  return api;
}

/* ---------- الملفات المرفوعة: بتتحفظ كرابط مؤقت على الجهاز ---------- */
const blobs = new Map();
const storage = {
  from: () => ({
    async upload(path, file) {
      try { blobs.set(path, URL.createObjectURL(file)); } catch { /* ignore */ }
      return { data: { path }, error: null };
    },
    getPublicUrl(path) { return { data: { publicUrl: blobs.get(path) || '' } }; },
    async remove() { return { data: [], error: null }; },
    async list() { return { data: [], error: null }; },
    async createSignedUrl(path) { return { data: { signedUrl: blobs.get(path) || '' }, error: null }; }
  })
};

const channelStub = () => {
  const ch = { on() { return ch; }, subscribe(cb) { try { cb?.('SUBSCRIBED'); } catch { /* ignore */ } return ch; }, unsubscribe() { return Promise.resolve('ok'); }, send() { return Promise.resolve('ok'); } };
  return ch;
};

const client = {
  from: (t) => query(t),
  rpc: async () => ({ data: null, error: null }),
  channel: () => channelStub(),
  removeChannel: async () => 'ok',
  removeAllChannels: async () => [],
  storage,
  functions: { invoke: async () => ({ data: { demo: true }, error: null }) },
  auth: {
    getSession: async () => ({ data: { session: null }, error: null }),
    getUser: async () => ({ data: { user: null }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    signOut: async () => ({ error: null })
  },
  supabaseUrl: '', // فاضي عمداً: يمنع أي اتصال مباشر بالشبكة
  supabaseKey: ''
};

export const createClient = () => client;
export default { createClient };
