import { useEffect, useState } from 'react';
import { supabase } from './supabase';

// إعدادات الصفحة العامة لكل جهاز على حدة (موبايل / كمبيوتر):
// { mobile: { order, hidden, bg }, desktop: { order, hidden, bg } }
// bg = { type: 'none'|'color'|'gradient'|'image', color, color2, image, dim }
// order/hidden الفاضيين = يستخدم ترتيب/إخفاء «كروت الخدمات» العام.
const KIND = 'device_layout_config';
export const EMPTY_BG = { type: 'none', color: '#2a0609', color2: '#6e1a22', image: '', dim: 45 };
export const EMPTY_CARD = { bg: '', border: '', shadow: 'default' };
const EMPTY_DEVICE = { order: [], hidden: [], bg: EMPTY_BG, card: EMPTY_CARD, cardStyles: {} };
const EMPTY = { mobile: EMPTY_DEVICE, desktop: EMPTY_DEVICE };
let cache = null;
const listeners = new Set();
const emit = () => listeners.forEach((fn) => fn(cache));

const strs = (x) => (Array.isArray(x) ? x.filter((s) => typeof s === 'string') : []);
const hex = (v, d) => (/^#[0-9a-f]{6}$/i.test(String(v || '')) ? v : d);
const shadowOf = (v) => (['default', 'none', 'strong'].includes(v) ? v : 'default');
const sanitizeDevice = (d) => {
  const b = d?.bg || {};
  const type = ['none', 'color', 'gradient', 'image'].includes(b.type) ? b.type : 'none';
  const image = /^https?:\/\//i.test(String(b.image || '').trim()) ? String(b.image).trim().slice(0, 600) : '';
  const dim = Math.min(85, Math.max(0, Number(b.dim ?? 45) || 0));
  const cardStyles = {};
  Object.entries(d?.cardStyles || {}).forEach(([k, v]) => {
    const bgc = hex(v?.bg, ''); const bd = hex(v?.border, '');
    if (bgc || bd) cardStyles[k] = { bg: bgc, border: bd };
  });
  return {
    order: strs(d?.order),
    hidden: strs(d?.hidden),
    bg: { type, color: hex(b.color, EMPTY_BG.color), color2: hex(b.color2, EMPTY_BG.color2), image, dim },
    card: { bg: hex(d?.card?.bg, ''), border: hex(d?.card?.border, ''), shadow: shadowOf(d?.card?.shadow) },
    cardStyles
  };
};
export const sanitizeDeviceLayout = (c) => ({ mobile: sanitizeDevice(c?.mobile), desktop: sanitizeDevice(c?.desktop) });

export async function loadDeviceLayout() {
  try {
    const { data, error } = await supabase.from('church_public_content').select('id,body').eq('kind', KIND)
      .order('created_at', { ascending: true }).limit(1);
    cache = !error && data?.[0]?.body ? sanitizeDeviceLayout(JSON.parse(data[0].body)) : sanitizeDeviceLayout(EMPTY);
  } catch { cache = sanitizeDeviceLayout(EMPTY); }
  emit();
  return cache;
}

export async function saveDeviceLayout(config) {
  const next = sanitizeDeviceLayout(config);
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

export const isPreviewMode = () => {
  try { return new URLSearchParams(window.location.search).get('pp_preview') === '1'; } catch { return false; }
};

// الألوان الفعلية للكروت (لتظهر في مربعات الألوان بدل لون ثابت)
const CARD_DEFAULTS = {
  normal: { bg: '#672830', border: '#733840' },
  gold: { bg: '#723225', border: '#bb873a' },
  joseph: { bg: '#0e1a45', border: '#475569' }
};
export function defaultCardColors(key) {
  if (key === 'joseph') return CARD_DEFAULTS.joseph;
  if (key === 'sec-masses' || key === 'sec-hanna') return CARD_DEFAULTS.gold;
  return CARD_DEFAULTS.normal;
}

// مسودة (من محرر الأدمن إلى إطار المعاينة) — من غير حفظ في الداتابيز
export function applyDraftDeviceLayout(config) { cache = sanitizeDeviceLayout(config); emit(); }

// ستايل كارت الخدمة حسب إعدادات الجهاز (null = الشكل الافتراضي)
export function cardStyleFor(dev, key) {
  const g = dev?.card || {}; const o = dev?.cardStyles?.[key] || {};
  const bg = o.bg || g.bg; const border = o.border || g.border;
  const style = {};
  if (bg) { style.backgroundColor = bg; style.backgroundImage = 'none'; }
  if (border) style.borderColor = border;
  if (g.shadow === 'none') style.boxShadow = 'none';
  else if (g.shadow === 'strong') style.boxShadow = '0 10px 24px rgba(0,0,0,.45)';
  return Object.keys(style).length ? style : null;
}

export function useDeviceLayout() {
  const [cfg, setCfg] = useState(cache || sanitizeDeviceLayout(EMPTY));
  useEffect(() => {
    listeners.add(setCfg);
    if (!cache) loadDeviceLayout(); else setCfg(cache);
    return () => { listeners.delete(setCfg); };
  }, []);
  return cfg;
}

// هل الشاشة الحالية كمبيوتر؟ (md = 768px زي باقي الصفحة)
export function useIsDesktop() {
  const q = '(min-width: 768px)';
  const get = () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(q).matches : true);
  const [v, setV] = useState(get);
  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const m = window.matchMedia(q);
    const on = () => setV(m.matches);
    on();
    m.addEventListener ? m.addEventListener('change', on) : m.addListener(on);
    return () => { m.removeEventListener ? m.removeEventListener('change', on) : m.removeListener(on); };
  }, []);
  return v;
}

// ستايل الخلفية (للـ pp-root). null = بدون خلفية مخصصة.
export function bgStyle(bg) {
  if (!bg || bg.type === 'none') return null;
  if (bg.type === 'color') return { backgroundColor: bg.color };
  if (bg.type === 'gradient') return { backgroundColor: bg.color, backgroundImage: `linear-gradient(to bottom, ${bg.color}, ${bg.color2})` };
  if (bg.type === 'image' && bg.image) {
    const a = (bg.dim ?? 45) / 100;
    return {
      backgroundColor: bg.color,
      backgroundImage: `linear-gradient(rgba(0,0,0,${a}),rgba(0,0,0,${a})), url("${bg.image.replace(/"/g, '%22')}")`,
      backgroundSize: 'cover', backgroundPosition: 'center', backgroundRepeat: 'no-repeat'
    };
  }
  return null;
}
