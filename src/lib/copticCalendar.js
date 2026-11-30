// التقويم الكنسي: صيام، أعياد، مواسم — محسوب تلقائيًا (بدون إدخال يدوي).
const day = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return day(x); };
export const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// عيد القيامة (حساب الإسكندرية/جوليان + 13 يوم)
export function copticEaster(year) {
  const a = year % 4, b = year % 7, c = year % 19;
  const d = (19 * c + 15) % 30;
  const e = (2 * a + 4 * b - d + 34) % 7;
  const month = Math.floor((d + e + 114) / 31);
  const dd = ((d + e + 114) % 31) + 1;
  const julian = new Date(year, month - 1, dd);
  return addDays(julian, 13);
}

export function copticParts(date) {
  try {
    const parts = new Intl.DateTimeFormat('en-u-ca-coptic', { year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(date);
    const g = (t) => Number(parts.find((p) => p.type === t)?.value);
    return { y: g('year'), m: g('month'), d: g('day') };
  } catch { return null; }
}
export const COPTIC_MONTH_NAMES = ['', 'توت', 'بابه', 'هاتور', 'كيهك', 'طوبة', 'أمشير', 'برمهات', 'برمودة', 'بشنس', 'بؤونة', 'أبيب', 'مسرى', 'النسيء'];
export const copticLabel = (date) => { const p = copticParts(date); return p ? `${p.d} ${COPTIC_MONTH_NAMES[p.m]}` : ''; };

// أعياد ثابتة بالتاريخ القبطي [شهر، يوم، اسم، نوع]
const FIXED = [
  [1, 1, 'عيد النيروز (رأس السنة القبطية)', 'feast'],
  [1, 17, 'عيد الصليب المجيد', 'feast'],
  [4, 29, 'عيد الميلاد المجيد', 'major'],
  [5, 11, 'عيد الغطاس المجيد', 'major'],
  [5, 13, 'عرس قانا الجليل', 'feast'],
  [6, 8, 'دخول المسيح الهيكل', 'feast'],
  [7, 29, 'عيد البشارة', 'major'],
  [9, 24, 'دخول السيد المسيح أرض مصر', 'feast'],
  [11, 5, 'عيد الرسل (استشهاد بطرس وبولس)', 'feast'],
  [12, 13, 'عيد التجلي', 'major'],
  [12, 16, 'نياحة السيدة العذراء', 'major']
];
// أصوام ثابتة بالتاريخ القبطي: [شهر بداية، يوم بداية، شهر نهاية، يوم نهاية، اسم]
const FIXED_FASTS = [
  [3, 15, 4, 28, 'صوم الميلاد'],
  [12, 1, 12, 15, 'صوم السيدة العذراء'],
  [5, 10, 5, 10, 'برامون الغطاس'],
  [4, 28, 4, 28, 'برامون الميلاد']
];

export const KIND_STYLE = {
  major: { label: 'عيد سيدي', color: '#7a1c24', icon: '👑' },
  feast: { label: 'عيد', color: '#a87b1f', icon: '🎉' },
  fast: { label: 'صوم', color: '#1f5f5b', icon: '🌿' },
  season: { label: 'موسم', color: '#1e3a5f', icon: '✝' },
  weekly: { label: 'صوم أسبوعي', color: '#5a3a22', icon: '🥗' }
};

// أحداث يوم معيّن
export function eventsOn(date) {
  const d = day(date);
  const y = d.getFullYear();
  const E = copticEaster(y);
  const diff = Math.round((d - E) / 86400000);
  const out = [];
  const push = (name, kind) => out.push({ name, kind });

  // متحركة
  if (diff >= -97 && diff <= -95) push('صوم يونان', 'fast');
  if (diff === -94) push('فصح يونان', 'feast');
  if (diff >= -55 && diff <= -1) push(diff >= -7 ? 'أسبوع الآلام' : 'الصوم الكبير', diff >= -7 ? 'season' : 'fast');
  if (diff === -8) push('سبت لعازر', 'feast');
  if (diff === -7) push('أحد الشعانين (السعف)', 'major');
  if (diff === -3) push('خميس العهد', 'season');
  if (diff === -2) push('الجمعة العظيمة', 'season');
  if (diff === -1) push('سبت النور', 'season');
  if (diff === 0) push('عيد القيامة المجيد', 'major');
  if (diff > 0 && diff < 50) push('الخماسين المقدسة (لا صوم ولا ركوع)', 'season');
  if (diff === 39) push('عيد الصعود', 'major');
  if (diff === 49) push('عيد العنصرة (حلول الروح القدس)', 'major');
  // صوم الرسل: من اليوم التالي للعنصرة حتى 5 أبيب
  const cp = copticParts(d);
  if (cp) {
    if (diff >= 50 && d.getMonth() <= 6 && cp.m >= 9 && (cp.m <= 10 || (cp.m === 11 && cp.d <= 4))) push('صوم الرسل', 'fast');
    FIXED.forEach(([m, dd, name, kind]) => { if (cp.m === m && cp.d === dd) push(name, kind); });
    FIXED_FASTS.forEach(([m1, d1, m2, d2, name]) => {
      const a = cp.m * 100 + cp.d, s = m1 * 100 + d1, e = m2 * 100 + d2;
      if (a >= s && a <= e) push(name, 'fast');
    });
  }
  // صيام الأربعاء والجمعة (ما عدا الخماسين)
  const wd = d.getDay();
  if ((wd === 3 || wd === 5) && !(diff >= 0 && diff < 50) && !out.some((o) => o.kind === 'fast')) {
    push(wd === 3 ? 'صوم الأربعاء' : 'صوم الجمعة', 'weekly');
  }
  return out;
}

export const isFastDay = (date) => eventsOn(date).some((e) => e.kind === 'fast' || e.kind === 'weekly' || e.name === 'الجمعة العظيمة');
