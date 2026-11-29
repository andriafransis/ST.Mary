import { useEffect, useState } from 'react';
import { supabase } from './supabase';

// الكنايس ومذابحها (الكنيسة الكبرى ← مذبح مارجرجس...) — يديرها الأدمن من شاشة القداسات.
// الشكل: [{ id, name, altars: ['مذبح 1', ...] }]
const KIND = 'church_places';
let cache = null;
const listeners = new Set();
const emit = () => listeners.forEach((fn) => fn(cache));

export const sanitizePlaces = (list) => {
  const seen = new Set();
  return (Array.isArray(list) ? list : []).map((c) => {
    const altarSeen = new Set();
    return {
      id: String(c?.id || Math.random().toString(36).slice(2, 9)).slice(0, 40),
      name: String(c?.name || '').trim().slice(0, 60),
      altars: (Array.isArray(c?.altars) ? c.altars : []).map((a) => String(a || '').trim().slice(0, 60)).filter((a) => a && !altarSeen.has(a) && altarSeen.add(a))
    };
  }).filter((c) => c.name && !seen.has(c.name) && seen.add(c.name));
};

export async function loadChurchPlaces() {
  try {
    const { data, error } = await supabase.from('church_public_content').select('id,body').eq('kind', KIND)
      .order('created_at', { ascending: true }).limit(1);
    cache = !error && data?.[0]?.body ? sanitizePlaces(JSON.parse(data[0].body)) : [];
  } catch { cache = []; }
  emit();
  return cache;
}

export async function saveChurchPlaces(list) {
  const next = sanitizePlaces(list);
  const body = JSON.stringify(next);
  const { data: rows, error: readErr } = await supabase.from('church_public_content').select('id').eq('kind', KIND)
    .order('created_at', { ascending: true }).limit(1);
  if (readErr) return { error: readErr };
  const res = rows?.[0]?.id
    ? await supabase.from('church_public_content').update({ body }).eq('id', rows[0].id)
    : await supabase.from('church_public_content').insert([{ kind: KIND, title: KIND, body, location: 'hidden', sort_order: 0 }]);
  if (!res.error) { cache = next; emit(); }
  return { error: res.error || null, list: next };
}

export function useChurchPlaces() {
  const [list, setList] = useState(cache || []);
  useEffect(() => {
    listeners.add(setList);
    if (!cache) loadChurchPlaces(); else setList(cache);
    return () => { listeners.delete(setList); };
  }, []);
  return list;
}

export const SEP = ' — ';
// المكان النهائي كنص (بيتخزن في church_events.place): "الكنيسة الكبرى — مذبح مارجرجس"
export const composePlace = (church, altar) => [church, altar].filter(Boolean).join(SEP);
export function parsePlace(value, places) {
  const v = String(value || '').trim();
  if (!v) return { church: '', altar: '', known: true };
  for (const c of places) {
    if (v === c.name) return { church: c.name, altar: '', known: true };
    if (v.startsWith(c.name + SEP)) {
      const altar = v.slice(c.name.length + SEP.length);
      return { church: c.name, altar, known: c.altars.includes(altar) };
    }
  }
  return { church: '', altar: '', known: false };
}
