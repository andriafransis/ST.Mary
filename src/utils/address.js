// تنضيف العنوان المتكرر: العنوان القديم ممكن يكون اتحفظ كذا مرة بنفس التفاصيل بين أقواس "(منطقة …)".
// بنفضل على الجزء اليدوي (قبل أول قوس منطقة) + آخر تفاصيل مفصّلة بس.
export function cleanAddress(addr) {
  const s = String(addr || '').trim();
  if (!s) return '';
  const first = s.indexOf('(منطقة');
  if (first < 0) return s;
  const base = s.slice(0, first).trim();
  const last = s.lastIndexOf('(منطقة');
  const detail = s.slice(last + 1).replace(/\)+\s*$/, '').trim();
  return base ? `${base} — ${detail}` : detail;
}
