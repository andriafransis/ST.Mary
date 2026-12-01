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
  const { data, error } = await supabase
    .from('join_requests')
    .insert([{ username, full_name: payload.full_name || '', payload: { ...payload, username }, status: 'pending' }])
    .select()
    .single();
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
  created_at: r.created_at
});
