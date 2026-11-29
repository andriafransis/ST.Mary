import { useState } from 'react';

const DAYS = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];
const inputCls = 'w-full p-2.5 border border-gray-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#7a1c24]/25 focus:border-[#7a1c24]/50';
const labelCls = 'block text-[11px] font-black text-gray-600 mb-1';

// "07:00" ← → "7:00 ص" (٢٤ ساعة ↔ ١٢ ساعة بالعربي)
const to12 = (t) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(t || '');
  if (!m) return '';
  const h = Number(m[1]);
  return `${h % 12 === 0 ? 12 : h % 12}:${m[2]} ${h < 12 ? 'ص' : 'م'}`;
};
const to24 = (h12, min, ap) => {
  let h = Number(h12) % 12;
  if (ap === 'م') h += 12;
  return `${String(h).padStart(2, '0')}:${min}`;
};

export function composeTime({ days = [], start = '', end = '' }) {
  const d = days.join('، ');
  if (start && end) return `${d ? d + ' ' : ''}من ${to12(start)} إلى ${to12(end)}`;
  if (start) return `${d ? d + ' ' : ''}الساعة ${to12(start)}`;
  return d;
}
// بيقرا النص لو اتكتب بنفس الصيغة؛ غير كده بيرجّع null (وضع كتابة حرة)
export function parseTime(text) {
  const v = String(text || '').trim();
  if (!v) return { days: [], start: '', end: '' };
  const days = DAYS.filter((d) => v.includes(d));
  const times = [...v.matchAll(/(\d{1,2}):(\d{2})\s*(ص|م)/g)].map((m) => to24(m[1], m[2], m[3]));
  const p = { days, start: times[0] || '', end: times[1] || '' };
  return composeTime(p) === v ? p : null;
}

// اختيار ميعاد: أيام + من الساعة + إلى الساعة. بيطلّع نص زي «الأربعاء من 7:00 ص إلى 9:00 ص».
export default function EventTimePicker({ value, onChange }) {
  const parsed = parseTime(value);
  const [free, setFree] = useState(false);
  const isFree = free || parsed === null;
  const cur = parsed || { days: [], start: '', end: '' };
  const emit = (patch) => onChange(composeTime({ ...cur, ...patch }));

  return (
    <div className="space-y-2">
      {!isFree ? (
        <>
          <div className="flex flex-wrap gap-1">
            {DAYS.map((d) => {
              const on = cur.days.includes(d);
              return (
                <button key={d} type="button" onClick={() => emit({ days: on ? cur.days.filter((x) => x !== d) : DAYS.filter((x) => x === d || cur.days.includes(x)) })} className={`px-3 py-1.5 rounded-full text-[12px] font-black border cursor-pointer ${on ? 'bg-[#7a1c24] text-white border-[#7a1c24]' : 'bg-white text-gray-700 border-gray-300'}`}>{d}</button>
              );
            })}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div><label className={labelCls}>من الساعة</label><input type="time" value={cur.start} onChange={(e) => emit({ start: e.target.value })} className={inputCls} /></div>
            <div><label className={labelCls}>إلى الساعة (اختياري)</label><input type="time" value={cur.end} onChange={(e) => emit({ end: e.target.value })} className={inputCls} /></div>
          </div>
          {value && <p className="text-[11px] font-black text-emerald-800">هيظهر كده: {value}</p>}
        </>
      ) : (
        <input placeholder="مثال: الأربعاء 7 صباحًا" className={inputCls} value={value || ''} onChange={(e) => onChange(e.target.value)} />
      )}
      <button type="button" onClick={() => { if (isFree && parsed === null) onChange(''); setFree(!isFree); }} className="text-[11px] font-black underline text-[#7a1c24] cursor-pointer">
        {isFree ? '⏰ اختار اليوم والساعة' : '✏️ كتابة حرة'}
      </button>
    </div>
  );
}
