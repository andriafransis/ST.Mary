import { useRef, useState, useMemo } from 'react';
import { Church } from 'lucide-react';
import { pickPrimaryScreens } from '../lib/mobileNav';

// الشريط السفلي للموبايل: ٤ تبويبات ثابتة + زر «الكنيسة» دائري في النص.
// الضغط على الزر يفتح عجلة صفحات (أعلى/يمين/شمال)، أو اضغط واسحب لحد الصفحة وسيب.
const RING1 = { r: 98, max: 5, from: 18, to: 162 };
const RING2 = { r: 170, max: 9, from: 12, to: 168 };

function layout(count) {
  const ring1 = Math.min(count, RING1.max);
  const rest = Math.min(count - ring1, RING2.max);
  const place = (cfg, n, offset) => Array.from({ length: n }, (_, i) => {
    const t = n === 1 ? 90 : cfg.from + ((cfg.to - cfg.from) * i) / (n - 1);
    const rad = (t * Math.PI) / 180;
    return { idx: offset + i, x: Math.cos(rad) * cfg.r, y: Math.sin(rad) * cfg.r };
  });
  return [...place(RING1, ring1, 0), ...place(RING2, rest, ring1)];
}

export default function MobileBottomNav({ items }) {
  const [open, setOpen] = useState(false);
  const [hover, setHover] = useState(null);
  const dialRef = useRef(null);
  const drag = useRef({ down: false, moved: false });

  const primaryIds = useMemo(() => pickPrimaryScreens(items.map(i => i.id).filter(id => id !== 'public_page')), [items]);
  const primary = primaryIds.map(id => items.find(i => i.id === id)).filter(Boolean);
  const fanItems = items.slice(0, RING1.max + RING2.max);
  const pos = useMemo(() => layout(fanItems.length), [fanItems.length]);
  const active = items.find(i => i.on);

  const left = primary.slice(0, 2);
  const right = primary.slice(2, 4);

  const centerOf = () => {
    const r = dialRef.current?.getBoundingClientRect();
    return r ? { cx: r.left + r.width / 2, cy: r.top + r.height / 2 } : { cx: 0, cy: 0 };
  };
  const nearest = (px, py) => {
    const { cx, cy } = centerOf();
    let best = null, bestD = 34;
    pos.forEach(p => {
      const d = Math.hypot(px - (cx + p.x), py - (cy - p.y));
      if (d < bestD) { bestD = d; best = p.idx; }
    });
    return best;
  };

  const onDown = (e) => {
    drag.current = { down: true, moved: false, sx: e.clientX, sy: e.clientY, wasOpen: open };
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    setOpen(true);
  };
  const onMove = (e) => {
    if (!drag.current.down) return;
    if (Math.hypot(e.clientX - drag.current.sx, e.clientY - drag.current.sy) > 12) drag.current.moved = true;
    if (drag.current.moved) setHover(nearest(e.clientX, e.clientY));
  };
  const onUp = (e) => {
    if (!drag.current.down) return;
    const { moved, wasOpen } = drag.current;
    drag.current.down = false;
    const target = moved ? nearest(e.clientX, e.clientY) : null;
    setHover(null);
    if (target != null) { setOpen(false); fanItems[target]?.go(); return; }
    if (moved) { setOpen(false); return; }
    setOpen(!wasOpen); // ضغطة عادية: فتح/غلق العجلة
  };

  const Tab = ({ it }) => {
    const Icon = it.Icon;
    const on = it.on && !open;
    return (
      <button type="button" onClick={() => { setOpen(false); it.go(); }} className="relative flex flex-col items-center justify-center gap-0.5 pt-2 pb-1.5 cursor-pointer">
        <span className={`relative flex items-center justify-center w-12 h-7 rounded-full transition ${on ? 'bg-[#7a1c24]/12 text-[#7a1c24]' : 'text-gray-500'}`}>
          <Icon size={21} strokeWidth={on ? 2.4 : 1.9} />
          {it.badge > 0 && <span className="absolute -top-1 right-1 px-1 min-w-4 text-center bg-red-600 text-white rounded-full text-[9px] font-black">{it.badge}</span>}
        </span>
        <span className={`text-[10px] leading-tight ${on ? 'font-black text-[#7a1c24]' : 'font-bold text-gray-500'}`}>{it.short}</span>
      </button>
    );
  };

  const totalBadge = items.filter(i => !primary.includes(i)).reduce((n, i) => n + (i.badge || 0), 0);

  return (
    <>
      {open && <button type="button" aria-label="إغلاق" onClick={() => setOpen(false)} className="lg:hidden fixed inset-0 z-40 bg-black/60 cursor-default" />}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-50 bg-white border-t border-gray-200 shadow-[0_-6px_20px_rgba(0,0,0,0.12)]" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <div className="grid grid-cols-5 max-w-lg mx-auto items-end">
          {right.map(it => <Tab key={it.key} it={it} />)}
          <div className="relative flex flex-col items-center justify-end pb-1.5">
            {open && (
              <div className="absolute left-1/2 pointer-events-none" style={{ bottom: 34, width: 0, height: 0 }}>
                {pos.map(p => {
                  const it = fanItems[p.idx];
                  const Icon = it.Icon;
                  const hot = hover === p.idx;
                  return (
                    <button key={it.key} type="button" style={{ position: 'absolute', left: p.x - 26, bottom: p.y - 26, width: 52, pointerEvents: 'auto', transform: hot ? 'scale(1.18)' : 'scale(1)' }}
                      onClick={() => { setOpen(false); it.go(); }} className="flex flex-col items-center gap-1 transition-transform cursor-pointer">
                      <span className={`relative w-[52px] h-[52px] rounded-full flex items-center justify-center shadow-lg border-2 ${it.on || hot ? 'bg-[#7a1c24] text-white border-amber-300' : 'bg-white text-[#7a1c24] border-white'}`}>
                        <Icon size={23} />
                        {it.badge > 0 && <span className="absolute -top-1 -right-1 px-1 min-w-4 text-center bg-red-600 text-white rounded-full text-[9px] font-black">{it.badge}</span>}
                      </span>
                      <span className="text-[10px] font-black text-white whitespace-nowrap drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">{it.short}</span>
                    </button>
                  );
                })}
              </div>
            )}
            <button ref={dialRef} type="button" aria-label="قائمة الصفحات" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={() => { drag.current.down = false; setHover(null); }}
              style={{ touchAction: 'none' }}
              className={`relative -mt-6 w-16 h-16 rounded-full flex items-center justify-center border-4 border-white shadow-xl select-none cursor-pointer transition ${open ? 'bg-amber-500 text-[#4a0e14] rotate-12' : 'bg-[#7a1c24] text-white'}`}>
              <Church size={28} />
              {!open && totalBadge > 0 && <span className="absolute -top-1 -right-1 px-1.5 min-w-4 text-center bg-red-600 text-white rounded-full text-[10px] font-black">{totalBadge}</span>}
            </button>
            <span className="text-[10px] font-black text-[#7a1c24] leading-tight mt-0.5">{open ? 'اختر صفحة' : (active && !primary.includes(active) ? active.short : 'الكنيسة')}</span>
          </div>
          {left.map(it => <Tab key={it.key} it={it} />)}
        </div>
      </nav>
    </>
  );
}
