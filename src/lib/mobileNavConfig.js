import { useEffect, useState } from 'react';
import { supabase } from './supabase';

// إعدادات الشريط السفلي والعجلة على الموبايل — يديرها الأدمن من محرر الصفحة العامة.
// الشكل: { roles: { [homeScreenId|'other']: { tabs: [ids], order: [ids], hidden: [ids] } }, labels: { [id]: 'اسم' } }
const KIND = 'mobile_nav_config';
const hexc = (v) => (/^#[0-9a-f]{6}$/i.test(String(v || '')) ? v : '');
const EMPTY = { roles: {}, labels: {}, mode: 'dial', dial: { color: '', ring: '', shadow: true } };
let cache = null;
const listeners = new Set();
const emit = () => listeners.forEach((fn) => fn(cache));

const sanitize = (c) => {
  const roles = {};
  Object.entries(c?.roles || {}).forEach(([k, v]) => {
    const arr = (x) => (Array.isArray(x) ? x.filter((s) => typeof s === 'string') : []);
    roles[k] = { tabs: arr(v?.tabs).slice(0, 4), order: arr(v?.order), hidden: arr(v?.hidden) };
  });
  const labels = {};
  Object.entries(c?.labels || {}).forEach(([k, v]) => { const t = String(v || '').trim().slice(0, 14); if (t) labels[k] = t; });
  const mode = c?.mode === 'bar' ? 'bar' : 'dial';
  const dial = { color: hexc(c?.dial?.color), ring: hexc(c?.dial?.ring), shadow: c?.dial?.shadow !== false };
  return { roles, labels, mode, dial };
};

export async function loadMobileNavConfig() {
  try {
    const { data, error } = await supabase.from('church_public_content').select('id,body').eq('kind', KIND)
      .order('created_at', { ascending: true }).limit(1);
    cache = !error && data?.[0]?.body ? sanitize(JSON.parse(data[0].body)) : EMPTY;
  } catch { cache = EMPTY; }
  emit();
  return cache;
}

export async function saveMobileNavConfig(config) {
  const next = sanitize(config);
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

export function useMobileNavConfig() {
  const [cfg, setCfg] = useState(cache || EMPTY);
  useEffect(() => {
    listeners.add(setCfg);
    if (!cache) loadMobileNavConfig(); else setCfg(cache);
    return () => { listeners.delete(setCfg); };
  }, []);
  return cfg;
}
