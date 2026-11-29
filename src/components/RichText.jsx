import { useMemo, useState } from 'react';
import { toRichHtml } from '../lib/richText';

const KEY = 'church_reader_scale';
const clamp = (n) => Math.min(2, Math.max(0.8, n));

function loadScale() {
  try { return clamp(parseFloat(localStorage.getItem(KEY)) || 1); } catch { return 1; }
}

// عرض نص منسّق (HTML آمن) مع أزرار تكبير/تصغير الخط للقارئ
export default function RichText({ value, controls = true, className = '', emptyText = '' }) {
  const html = useMemo(() => toRichHtml(value), [value]);
  const [scale, setScale] = useState(loadScale);

  const change = (next) => {
    const n = clamp(Math.round(next * 100) / 100);
    setScale(n);
    try { localStorage.setItem(KEY, String(n)); } catch { /* ignore */ }
  };

  if (!html) return emptyText ? <p className="text-gray-400 text-center py-4">{emptyText}</p> : null;

  return (
    <div>
      {controls && (
        <div className="flex items-center gap-1 justify-end mb-1.5 print:hidden" dir="rtl">
          <button type="button" onClick={() => change(scale - 0.1)} className="w-8 h-8 rounded-lg border bg-white text-xs font-black text-gray-700 cursor-pointer" title="تصغير الخط">أ-</button>
          <button type="button" onClick={() => change(1)} className="px-2 h-8 rounded-lg border bg-white text-[11px] font-bold text-gray-500 cursor-pointer" title="الحجم الأصلي">{Math.round(scale * 100)}%</button>
          <button type="button" onClick={() => change(scale + 0.1)} className="w-8 h-8 rounded-lg border bg-white text-base font-black text-gray-700 cursor-pointer" title="تكبير الخط">أ+</button>
        </div>
      )}
      <div
        className={`rich-content ${className}`}
        style={{ fontSize: `${scale}em` }}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  );
}
