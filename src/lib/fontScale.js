// تكبير الخط: الوحيد المسموح بيه كتكبير (للي نظره ضعيف). التكبير بإيد المستخدم بالتطبيق مش بالإصبعين.
const KEY = 'church_font_scale';
export const FONT_SCALES = [100, 112, 125, 140];

export function getFontScale() {
  try {
    const n = Number(localStorage.getItem(KEY));
    return FONT_SCALES.includes(n) ? n : 100;
  } catch { return 100; }
}

export function applyFontScale(n = getFontScale()) {
  try { document.body.style.zoom = n === 100 ? '' : String(n / 100); } catch { /* ignore */ }
}

export function setFontScale(n) {
  const v = FONT_SCALES.includes(n) ? n : 100;
  try { localStorage.setItem(KEY, String(v)); } catch { /* ignore */ }
  applyFontScale(v);
  return v;
}
