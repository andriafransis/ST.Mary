// تنظيف العناوين من التكرار (نفس المنطقة/الشارع/العمارة/الدور/الشقة بتتكرر لما العنوان المحفوظ بيحتوي على التفاصيل نفسها)
const toWestern = (s) => String(s || '').replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
const base = (s) => toWestern(s)
  .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[ً-ٟ]/g, '')
  .replace(/(\d)(?=[^\d\s])/g, '$1 ').replace(/([^\d\s])(?=\d)/g, '$1 ');
const STOP = new Set(['ش', 'شارع', 'منطقه', 'عماره', 'عمارتي']);

// كلمات مقارنة: "دور 2" و"شقة 5" بيفضلوا كلمة واحدة (دور2) عشان ما يتشالوش غلط، و"عمارة 40" = الرقم 40
const tokensOf = (s) => {
  const w = base(s).replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').filter(Boolean);
  const out = [];
  for (let i = 0; i < w.length; i++) {
    if ((w[i] === 'دور' || w[i] === 'شقه') && /^\d+$/.test(w[i + 1] || '')) { out.push(w[i] + w[i + 1]); i++; continue; }
    if (STOP.has(w[i])) continue;
    out.push(w[i]);
  }
  return out;
};

export function tidyAddress(text) {
  let t = toWestern(text).replace(/\s+/g, ' ').trim();
  if (!t) return '';
  t = t.replace(/\(([^)]*)\)/g, ' - $1 - ');
  const segs = t.split(/\s*[-–—،,]\s*/).map(x => x.trim()).filter(Boolean);
  const order = segs.map((s, i) => ({ s, i, tk: tokensOf(s) })).sort((a, b) => b.tk.length - a.tk.length);
  const kept = [];
  for (const it of order) {
    if (it.tk.length === 0) continue;
    if (!kept.some(k => it.tk.every(w => k.tk.includes(w)))) kept.push(it);
  }
  return kept.sort((a, b) => a.i - b.i).map(k => k.s).join(' - ');
}

// عنوان فرد من حقوله المنفصلة + النص الحر، من غير تكرار
export function buildUserAddress(u) {
  const bits = [
    u.address,
    u.sector && `منطقة ${u.sector}`,
    u.building_no && `عمارة ${String(u.building_no).trim()}`,
    u.floor_no && `دور ${String(u.floor_no).trim()}`,
    u.apartment_no && `شقة ${String(u.apartment_no).trim()}`,
    u.address_notes
  ].filter(Boolean);
  return tidyAddress(bits.join(' - '));
}
