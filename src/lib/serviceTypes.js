import { useEffect, useState } from 'react';
import { supabase } from './supabase';

// أنواع الخدمات (مدارس أحد، دراسة كتاب، خدمة عامة...). الأدمن بيضيفها ويمسحها بنفسه، ومفيش أنواع جاهزة.
const KIND = 'service_types';
let cache = null;
const listeners = new Set();

const clean = (list) => {
  const seen = new Set();
  return (Array.isArray(list) ? list : [])
    .map((x) => String(x || '').trim())
    .filter((x) => x && !seen.has(x) && seen.add(x));
};

export async function loadServiceTypes() {
  try {
    const { data, error } = await supabase
      .from('church_public_content')
      .select('id,body')
      .eq('kind', KIND)
      .order('created_at', { ascending: true })
      .limit(1);
    cache = !error && data?.[0]?.body ? clean(JSON.parse(data[0].body)) : [];
  } catch {
    cache = [];
  }
  listeners.forEach((fn) => fn(cache));
  return cache;
}

export async function saveServiceTypes(list) {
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

export function useServiceTypes() {
  const [types, setTypes] = useState(cache || []);
  useEffect(() => {
    listeners.add(setTypes);
    if (!cache) loadServiceTypes();
    else setTypes(cache);
    return () => { listeners.delete(setTypes); };
  }, []);
  return types;
}
