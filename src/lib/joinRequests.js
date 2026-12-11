import { supabase } from './supabase';

// طلبات الانضمام تتحفظ في جدول join_requests المنفصل — ولا يتكتب أي صف في church_users
// ولا يتحجز اسم دخول إلا بعد ما الأدمن يضغط "قبول".

export const isMissingTable = (error) => {
  const m = `${error?.code || ''} ${error?.message || ''}`;
  return /42P01|PGRST205|does not exist|schema cache|Could not find the table/i.test(m);
};

export async function usernameInPendingRequests(username) {
  const clean = String(username || '').trim().toLowerCase();
  if (!clean || !supabase || typeof supabase.from !== 'function') return false;
  try {
    const { data, error } = await supabase
      .from('join_requests').select('id').eq('username', clean).eq('status', 'pending').limit(1);
    if (error) return false;
    return Array.isArray(data) && data.length > 0;
  } catch {
    return false;
  }
}

// يرجّع { data, error, legacy } — legacy=true معناها الجدول لسه مش متعمل (شغّل join_requests.sql)
export async function submitJoinRequest(payload) {
  const username = String(payload.username || '').trim().toLowerCase();
  let { data, error } = await supabase
    .from('join_requests')
    .insert([{ username, full_name: payload.full_name || '', phone_norm: normPhone(payload.phone) || null, payload: { ...payload, username }, status: 'pending' }])
    .select()
    .single();
  if (error && /phone_norm/i.test(error.message || '')) {
    ({ data, error } = await supabase
      .from('join_requests')
      .insert([{ username, full_name: payload.full_name || '', payload: { ...payload, username }, status: 'pending' }])
      .select()
      .single());
  }
  if (error) return { data: null, error, legacy: isMissingTable(error) };
  return {
    data: { id: data.id, username, password: payload.password, full_name: payload.full_name, status: 'pending' },
    error: null,
    legacy: false
  };
}

export async function findPendingRequest(username, password) {
  try {
    const { data, error } = await supabase
      .from('join_requests').select('*')
      .eq('username', String(username || '').trim().toLowerCase()).eq('status', 'pending').limit(5);
    if (error || !Array.isArray(data)) return null;
    return data.find((r) => String(r.payload?.password ?? '') === String(password ?? '')) || null;
  } catch {
    return null;
  }
}

// صف الطلب → كائن شبيه بالمستخدم تستخدمه شاشة الموافقات
export const requestToUser = (r) => ({
  ...(r.payload || {}),
  id: r.id,
  _req: true,
  username: r.username,
  full_name: r.full_name || r.payload?.full_name || '',
  status: r.status,
  created_at: r.created_at,
  rejection_reason: r.rejection_reason || '',
  rejected_at: r.rejected_at || null
});

// ───────────── رقم تليفون واحد = حساب واحد ─────────────
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
// يوحّد الرقم: أرقام عربية، +20 / 0020 / 20، والصفر الأول → 01xxxxxxxxx
export function normPhone(raw) {
  let d = String(raw || '').replace(/[٠-٩]/g, (c) => String(AR_DIGITS.indexOf(c))).replace(/\D/g, '');
  if (d.startsWith('0020')) d = d.slice(4);
  else if (d.startsWith('20') && d.length >= 12) d = d.slice(2);
  if (d.length === 10 && !d.startsWith('0')) d = '0' + d;
  return d;
}

const phoneVariants = (n) => {
  const t = n.replace(/^0/, '');
  return [n, t, `20${t}`, `+20${t}`, `0020${t}`];
};

export const PHONE_TAKEN_MSG = 'الرقم ده عليه حساب بالفعل 🙂 مينفعش تعمل حساب تاني بنفس الرقم. لو نسيت اسم المستخدم أو كلمة المرور كلّم الإدارة.';

// بيرجّع true لو الرقم مستخدم في حساب مقبول/معلّق أو في طلب انضمام معلّق
export async function phoneAlreadyRegistered(phone, excludeUserId = null) {
  const n = normPhone(phone);
  if (n.length < 10 || !supabase || typeof supabase.from !== 'function') return false;
  try {
    let q = supabase.from('church_users').select('id,phone').in('phone', phoneVariants(n)).limit(5);
    const { data, error } = await q;
    if (!error && Array.isArray(data) && data.some((r) => String(r.id) !== String(excludeUserId) && normPhone(r.phone) === n)) return true;
    const jr = await supabase.from('join_requests').select('id').eq('phone_norm', n).eq('status', 'pending').limit(1);
    if (!jr.error && Array.isArray(jr.data) && jr.data.length > 0) return true;
  } catch { /* لو الفحص فشل مانمنعش التسجيل */ }
  return false;
}
