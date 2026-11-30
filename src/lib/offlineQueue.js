import { supabase } from './supabase';

// طابور عدم الاتصال: لو مفيش نت وقت تسجيل حضور/نشاط، يتحفظ على الجهاز ويترفع تلقائي لما النت يرجع.
const KEY = 'church_offline_queue_v1';

const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };
const write = (q) => { try { localStorage.setItem(KEY, JSON.stringify(q)); } catch { /* ignore */ } window.dispatchEvent(new Event('offline-queue-changed')); };

export const pendingCount = () => read().length;

export const isNetworkError = (err) => {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
  const m = String(err?.message || err || '').toLowerCase();
  return m.includes('failed to fetch') || m.includes('network') || m.includes('load failed') || m.includes('fetch');
};

export function enqueue(table, row) {
  const q = read();
  q.push({ id: Date.now() + '-' + Math.random().toString(36).slice(2, 7), table, row, at: new Date().toISOString() });
  write(q);
}

let flushing = false;
// بيرفع المحفوظ؛ onSaved(table, savedRow) علشان الشاشة تتحدث.
export async function flushQueue(onSaved) {
  if (flushing || (typeof navigator !== 'undefined' && navigator.onLine === false)) return 0;
  flushing = true;
  let ok = 0;
  try {
    for (const item of read()) {
      const { data, error } = await supabase.from(item.table).insert([item.row]).select().single();
      if (error) {
        if (isNetworkError(error)) break; // النت لسه واقع — نحاول بعدين
        // خطأ بيانات حقيقي: نسيبه في الطابور عشان ما نضيعوش، لكن نكمل الباقي
        continue;
      }
      write(read().filter((x) => x.id !== item.id));
      ok += 1;
      if (onSaved) onSaved(item.table, data);
    }
  } finally { flushing = false; }
  return ok;
}
