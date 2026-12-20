import { useEffect, useState } from 'react';
import { supabase } from './supabase';

// ألوان صفحة الكاهن — بيتحكم فيها الأدمن (كريتور) من الشاشة نفسها.
// الشكل: { all: 'burgundy', cards: { confessions: 'olive', ... }, icon: 'gold' }
const KIND = 'priest_theme';

export const PALETTE = {
  burgundy: { label: 'نبيتي', a: '#7a1c24', b: '#a8404b' },
  wine: { label: 'نبيتي غامق', a: '#5c1319', b: '#8a2630' },
  rose: { label: 'وردي دافي', a: '#94303a', b: '#c0646c' },
  gold: { label: 'ذهبي', a: '#a87b1f', b: '#d4a63a' },
  olive: { label: 'أخضر زيتي', a: '#4d5a1f', b: '#7a8a35' },
  brown: { label: 'بني', a: '#5a3a22', b: '#8a5a3a' },
  teal: { label: 'تركواز هادي', a: '#1f5f5b', b: '#3a8a85' },
  navy: { label: 'كحلي', a: '#1e3a5f', b: '#3a5f8a' }
};
export const ICON_STYLES = {
  gold: { label: 'ذهبي', bg: 'linear-gradient(135deg,#f0cf7a,#c8962e)', color: '#4a0e13' },
  cream: { label: 'بيج', bg: 'linear-gradient(135deg,#fbf3e2,#ecd9b0)', color: '#7a1c24' },
  white: { label: 'أبيض', bg: '#ffffff', color: '#7a1c24' },
  olive: { label: 'أخضر زيتي', bg: 'linear-gradient(135deg,#9aa84a,#5d6c26)', color: '#ffffff' }
};
const EMPTY = { all: 'burgundy', cards: {}, icon: 'cream' };

let cache = null;
const listeners = new Set();
const emit = () => listeners.forEach((fn) => fn(cache));

export const sanitizeTheme = (raw) => {
  const all = PALETTE[raw?.all] ? raw.all : 'burgundy';
  const cards = {};
  Object.entries(raw?.cards || {}).forEach(([k, v]) => { if (PALETTE[v]) cards[String(k).slice(0, 40)] = v; });
  const icon = ICON_STYLES[raw?.icon] ? raw.icon : 'cream';
  return { all, cards, icon };
};

export async function loadPriestTheme() {
  try {
    const { data, error } = await supabase.from('church_public_content').select('id,body').eq('kind', KIND)
      .order('created_at', { ascending: true }).limit(1);
    cache = !error && data?.[0]?.body ? sanitizeTheme(JSON.parse(data[0].body)) : EMPTY;
  } catch { cache = EMPTY; }
  emit();
  return cache;
}

export async function savePriestTheme(cfg) {
  const next = sanitizeTheme(cfg);
  const body = JSON.stringify(next);
  const { data: rows, error: readErr } = await supabase.from('church_public_content').select('id').eq('kind', KIND)
    .order('created_at', { ascending: true }).limit(1);
  if (readErr) return { error: readErr };
  const res = rows?.[0]?.id
    ? await supabase.from('church_public_content').update({ body }).eq('id', rows[0].id)
    : await supabase.from('church_public_content').insert([{ kind: KIND, title: KIND, body, location: 'hidden', sort_order: 0 }]);
  if (!res.error) { cache = next; emit(); }
  return { error: res.error || null, cfg: next };
}

export function usePriestTheme() {
  const [cfg, setCfg] = useState(cache || EMPTY);
  useEffect(() => {
    listeners.add(setCfg);
    if (!cache) loadPriestTheme(); else setCfg(cache);
    return () => { listeners.delete(setCfg); };
  }, []);
  return cfg;
}

export const gradFor = (cfg, cardId) => {
  const p = PALETTE[cfg?.cards?.[cardId]] || PALETTE[cfg?.all] || PALETTE.burgundy;
  return `linear-gradient(to left, ${p.a}, ${p.b})`;
};
export const solidFor = (cfg, cardId) => (PALETTE[cfg?.cards?.[cardId]] || PALETTE[cfg?.all] || PALETTE.burgundy).a;
export const iconStyleFor = (cfg) => {
  const s = ICON_STYLES[cfg?.icon] || ICON_STYLES.cream;
  return { background: s.bg, color: s.color };
};
