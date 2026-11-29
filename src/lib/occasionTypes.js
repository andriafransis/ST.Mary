import { useEffect, useState } from 'react';
import { supabase } from './supabase';

// أنواع المناسبات والصلوات الكهنوتية (طشت، معمودية، إكليل، الثالث...). الأدمن بيديرها من الداتابيز.
export const DEFAULT_OCCASION_TYPES = [
  'معمودية ✝',
  'صلاة طشت 💧',
  'إكليل (فرح) 👑',
  'خطوبة 💍',
  'صلاة تبريك منزل 🏠',
  'افتقاد / مناولة منزلية 🕊️',
  'صلاة أربعين / ذكرى سنوية 🕯️',
  'مناسبة خاصة أخرى 📅'
];

// أنواع ليها منطق خاص في جدول الكاهن (رحلة / مؤتمر) فبتفضل ثابتة
export const FIXED_SCHEDULE_TYPES = ['رحلة كنسية 🚌', 'مؤتمر روحي 🏕️'];

const KIND = 'priest_occasion_types';
let cache = null;
const listeners = new Set();

const clean = (list) => {
  const seen = new Set();
  return (Array.isArray(list) ? list : [])
    .map((x) => String(x || '').trim())
    .filter((x) => x && !seen.has(x) && seen.add(x));
};

export async function loadOccasionTypes() {
  try {
    const { data, error } = await supabase
      .from('church_public_content')
      .select('id,body')
      .eq('kind', KIND)
      .order('created_at', { ascending: true })
      .limit(1);
    if (!error && data?.[0]?.body) {
      const parsed = clean(JSON.parse(data[0].body));
      cache = parsed.length ? parsed : DEFAULT_OCCASION_TYPES;
    } else {
      cache = DEFAULT_OCCASION_TYPES;
    }
  } catch {
    cache = DEFAULT_OCCASION_TYPES;
  }
  listeners.forEach((fn) => fn(cache));
  return cache;
}

export async function saveOccasionTypes(list) {
  const next = clean(list);
  const body = JSON.stringify(next);
  const { data: rows, error: readErr } = await supabase
    .from('church_public_content')
    .select('id')
    .eq('kind', KIND)
    .order('created_at', { ascending: true })
    .limit(1);
  if (readErr) return { error: readErr };
  const res = rows?.[0]?.id
    ? await supabase.from('church_public_content').update({ body }).eq('id', rows[0].id)
    : await supabase.from('church_public_content').insert([{ kind: KIND, title: KIND, body, location: 'hidden', sort_order: 0 }]);
  if (!res.error) {
    cache = next;
    listeners.forEach((fn) => fn(cache));
  }
  return { error: res.error || null, list: next };
}

export function useOccasionTypes() {
  const [types, setTypes] = useState(cache || DEFAULT_OCCASION_TYPES);
  useEffect(() => {
    listeners.add(setTypes);
    if (!cache) loadOccasionTypes();
    else setTypes(cache);
    return () => { listeners.delete(setTypes); };
  }, []);
  return types;
}
