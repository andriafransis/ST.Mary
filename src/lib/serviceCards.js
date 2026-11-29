import { useEffect, useState } from 'react';
import { supabase } from './supabase';

// ترتيب وإخفاء وتسمية كروت «الخدمات الإلكترونية» في الصفحة العامة + كروت مخصصة (رابط).
// الشكل: { order: [keys], hidden: [keys], labels: { key: 'اسم' }, custom: [{ id, icon, title, url }] }
const KIND = 'service_cards_config';
const EMPTY = { order: [], hidden: [], labels: {}, custom: [] };
let cache = null;
const listeners = new Set();
const emit = () => listeners.forEach((fn) => fn(cache));

const strs = (x) => (Array.isArray(x) ? x.filter((s) => typeof s === 'string') : []);
export const sanitizeServiceCards = (c) => {
  const labels = {};
  Object.entries(c?.labels || {}).forEach(([k, v]) => { const t = String(v || '').trim().slice(0, 40); if (t) labels[k] = t; });
  const custom = (Array.isArray(c?.custom) ? c.custom : [])
    .map((x) => ({ id: String(x?.id || '').slice(0, 40), icon: String(x?.icon || '📌').slice(0, 4), title: String(x?.title || '').trim().slice(0, 40), url: String(x?.url || '').trim().slice(0, 500) }))
    .filter((x) => x.id && x.title);
  return { order: strs(c?.order), hidden: strs(c?.hidden), labels, custom };
};

export async function loadServiceCards() {
  try {
    const { data, error } = await supabase.from('church_public_content').select('id,body').eq('kind', KIND)
      .order('created_at', { ascending: true }).limit(1);
    cache = !error && data?.[0]?.body ? sanitizeServiceCards(JSON.parse(data[0].body)) : EMPTY;
  } catch { cache = EMPTY; }
  emit();
  return cache;
}

export async function saveServiceCards(config) {
  const next = sanitizeServiceCards(config);
  const body = JSON.stringify(next);
  const { data: rows, error: readErr } = await supabase.from('church_public_content').select('id').eq('kind', KIND)
    .order('created_at', { ascending: true }).limit(1);
  if (readErr) return { error: readErr };
  const res = rows?.[0]?.id
    ? await supabase.from('church_public_content').update({ body }).eq('id', rows[0].id)
    : await supabase.from('church_public_content').insert([{ kind: KIND, title: KIND, body, location: 'hidden', sort_order: 0 }]);
  if (!res.error) { cache = next; emit(); }
  return { error: res.error || null, config: next };
}

export function applyDraftServiceCards(config) { cache = sanitizeServiceCards(config); emit(); }

export function useServiceCards() {
  const [cfg, setCfg] = useState(cache || EMPTY);
  useEffect(() => {
    listeners.add(setCfg);
    if (!cache) loadServiceCards(); else setCfg(cache);
    return () => { listeners.delete(setCfg); };
  }, []);
  return cfg;
}
