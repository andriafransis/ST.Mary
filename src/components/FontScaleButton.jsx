import { useState } from 'react';
import { FONT_SCALES, getFontScale, setFontScale } from '../lib/fontScale';

// زر صغير في هيدر المستخدم المسجّل: يفتح قائمة بأحجام الخط
export default function FontScaleButton() {
  const [open, setOpen] = useState(false);
  const [scale, setScale] = useState(getFontScale());
  const pick = (n) => { setScale(setFontScale(n)); setOpen(false); };
  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen(v => !v)} title="حجم الخط" aria-label="حجم الخط"
        className="px-2.5 py-1.5 rounded-xl text-[12px] font-black bg-white/15 hover:bg-white/25 text-white cursor-pointer transition">أأ</button>
      {open && (
        <>
          <button type="button" aria-label="إغلاق" onClick={() => setOpen(false)} className="fixed inset-0 z-40 cursor-default" />
          <div className="absolute left-0 top-10 z-50 w-40 bg-white text-gray-900 rounded-2xl shadow-2xl border border-amber-300 p-2 space-y-1">
            <p className="text-[11px] font-black text-[#7a1c24] px-2 pt-1">حجم الخط</p>
            {FONT_SCALES.map(n => (
              <button key={n} type="button" onClick={() => pick(n)}
                className={`w-full text-right px-3 py-2 rounded-xl text-xs font-black cursor-pointer ${scale === n ? 'bg-[#7a1c24] text-white' : 'hover:bg-gray-100'}`}>
                {n === 100 ? 'عادي' : n === 112 ? 'كبير' : n === 125 ? 'كبير جدًا' : 'ضخم'} <span className="opacity-70">({n}%)</span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
