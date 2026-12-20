import { useEffect, useState } from 'react';
import { supabase } from './supabase';

// شكل الكروت في كل التطبيق — بيتحكم فيه الأدمن. بيتطبق عن طريق متغيّرات CSS على الصفحة كلها.
const KIND = 'card_style';

export const SEL_COLORS = {
  burgundy: { label: 'نبيتي', a: '#7a1c24', b: '#a8404b' },
  wine: { label: 'نبيتي غامق', a: '#5c1319', b: '#8a2630' },
  rose: { label: 'وردي دافي', a: '#94303a', b: '#c0646c' },
  gold: { label: 'ذهبي', a: '#a87b1f', b: '#d4a63a' },
  olive: { label: 'أخضر زيتي', a: '#4d5a1f', b: '#7a8a35' },
  brown: { label: 'بني', a: '#5a3a22', b: '#8a5a3a' },
  teal: { label: 'تركواز', a: '#1f5f5b', b: '#3a8a85' },
  navy: { label: 'كحلي', a: '#1e3a5f', b: '#3a5f8a' }
};
export const ICON_BGS = {
  gold: { label: 'ذهبي', bg: 'linear-gradient(135deg,#f0cf7a,#c8962e)', fg: '#4a0e13' },
  cream: { label: 'بيج', bg: 'linear-gradient(135deg,#fbf3e2,#ecd9b0)', fg: '#7a1c24' },
  white: { label: 'أبيض', bg: '#ffffff', fg: '#7a1c24' },
  burgundy: { label: 'نبيتي', bg: 'linear-gradient(135deg,#7a1c24,#a8404b)', fg: '#ffffff' },
  olive: { label: 'أخضر زيتي', bg: 'linear-gradient(135deg,#9aa84a,#5d6c26)', fg: '#ffffff' },
  navy: { label: 'كحلي', bg: 'linear-gradient(135deg,#3a5f8a,#1e3a5f)', fg: '#ffffff' },
  custom: { label: 'لون من عندي', bg: '', fg: '' }
};
export const SHAPES = {
  rounded: { label: 'مربع مدوّر', radius: '0.75rem' },
  circle: { label: 'دايرة', radius: '9999px' },
  square: { label: 'مربع حاد', radius: '0.25rem' },
  soft: { label: 'مدوّر أكتر', radius: '1.1rem' }
};
export const DEFAULTS = { sel: 'burgundy', icon: 'cream', customBg: '#c8962e', customFg: '#4a0e13', shape: 'rounded', borderColor: '#ffffff', borderWidth: 0, shadow: true };

const hex = (v, d) => (/^#[0-9a-f]{6}$/i.test(String(v || '')) ? v : d);
export const sanitizeCardStyle = (raw = {}) => ({
  sel: SEL_COLORS[raw.sel] ? raw.sel : DEFAULTS.sel,
  icon: ICON_BGS[raw.icon] ? raw.icon : DEFAULTS.icon,
  customBg: hex(raw.customBg, DEFAULTS.customBg),
  customFg: hex(raw.customFg, DEFAULTS.customFg),
  shape: SHAPES[raw.shape] ? raw.shape : DEFAULTS.shape,
  borderColor: hex(raw.borderColor, DEFAULTS.borderColor),
  borderWidth: Math.min(5, Math.max(0, Number(raw.borderWidth) || 0)),
  shadow: raw.shadow !== false
});

export function cssVarsFor(cfg) {
  const c = sanitizeCardStyle(cfg);
  const ib = ICON_BGS[c.icon];
  const sel = SEL_COLORS[c.sel];
  return {
    '--ui-icon-bg': c.icon === 'custom' ? c.customBg : ib.bg,
    '--ui-icon-fg': c.icon === 'custom' ? c.customFg : ib.fg,
    '--ui-icon-radius': SHAPES[c.shape].radius,
    '--ui-icon-border': c.borderWidth ? `${c.borderWidth}px solid ${c.borderColor}` : '0 solid transparent',
    '--ui-icon-shadow': c.shadow ? '0 2px 6px rgba(0,0,0,.18)' : 'none',
    '--ui-sel-bg': `linear-gradient(to left, ${sel.a}, ${sel.b})`
  };
}
export function applyCardStyle(cfg) {
  if (typeof document === 'undefined') return;
  const vars = cssVarsFor(cfg);
  Object.entries(vars).forEach(([k, v]) => document.documentElement.style.setProperty(k, v));
}

let cache = null;
const listeners = new Set();
const emit = () => { applyCardStyle(cache); listeners.forEach((fn) => fn(cache)); };

export async function loadCardStyle() {
  try {
    const { data, error } = await supabase.from('church_public_content').select('id,body').eq('kind', KIND)
      .order('created_at', { ascending: true }).limit(1);
    cache = !error && data?.[0]?.body ? sanitizeCardStyle(JSON.parse(data[0].body)) : sanitizeCardStyle({});
  } catch { cache = sanitizeCardStyle({}); }
  emit();
  return cache;
}

export async function saveCardStyle(cfg) {
  const next = sanitizeCardStyle(cfg);
  const body = JSON.stringify(next);
  const { data: rows, error: readErr } = await supabase.from('church_public_content').select('id').eq('kind', KIND)
    .order('created_at', { ascending: true }).limit(1);
  if (readErr) return { error: readErr };
  const res = rows?.[0]?.id
    ? await supabase.from('church_public_content').update({ body }).eq('id', rows[0].id).select('id')
    : await supabase.from('church_public_content').insert([{ kind: KIND, title: KIND, body, location: 'hidden', sort_order: 0 }]).select('id');
  if (res.error) return { error: res.error };
  if (!res.data?.length) return { error: { message: 'لم يتم الحفظ (راجع صلاحيات الجدول church_public_content)' } };
  cache = next; emit();
  return { error: null, cfg: next };
}

export function useCardStyle() {
  const [cfg, setCfg] = useState(cache || sanitizeCardStyle({}));
  useEffect(() => {
    listeners.add(setCfg);
    if (!cache) loadCardStyle(); else setCfg(cache);
    return () => { listeners.delete(setCfg); };
  }, []);
  return cfg;
}
