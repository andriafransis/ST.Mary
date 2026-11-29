import { useRef, useState, useMemo, useEffect } from 'react';
import { Church, ChevronLeft, ChevronRight } from 'lucide-react';
import { pickPrimaryScreens, roleKeyFor } from '../lib/mobileNav';

// الشريط السفلي للموبايل: ٤ تبويبات ثابتة + زر «الكنيسة» دائري في النص.
// الضغط على الزر يفتح عجلة صفحات نصف دائرية: لفّها بإصبعك يمين/شمال وصفحتك تيجي فوق، واضغط عليها تفتح.
const R = 120;          // نصف قطر حلقة الأيقونات
const STEP = 32;        // الزاوية بين كل أيقونة والتانية
const DISC = 176;       // نصف قطر خلفية العجلة
const PX_PER_STEP = 62; // كام بكسل سحب = أيقونة واحدة

export default function MobileBottomNav({ items: rawItems, config, embedded = false }) {
  const [open, setOpen] = useState(false);
  const [cur, setCur] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [baseGap, setBaseGap] = useState(22);
  const dialRef = useRef(null);
  const navRef = useRef(null);
  const g = useRef({ down: false, moved: false, sx: 0, startCur: 0, blockClick: false, wasOpen: false });

  // تطبيق إعدادات الأدمن: أسماء مخصصة، ٤ ثابتة، ترتيب العجلة، إخفاء
  const roleKey = useMemo(() => roleKeyFor(rawItems.map(i => i.id)), [rawItems]);
  const setup = config?.roles?.[roleKey];
  const labelled = useMemo(() => rawItems.map(i => ({ ...i, short: config?.labels?.[i.id] || i.short })), [rawItems, config]);
  const primary = useMemo(() => {
    const byId = (id) => labelled.find(i => i.id === id);
    let ids = (setup?.tabs || []).filter(id => byId(id));
    const defaults = pickPrimaryScreens(labelled.map(i => i.id).filter(id => id !== 'public_page'));
    defaults.forEach(id => { if (ids.length < 4 && !ids.includes(id)) ids.push(id); });
    return ids.slice(0, 4).map(byId);
  }, [labelled, setup]);
  const items = useMemo(() => {
    let list = labelled.filter(i => !(setup?.hidden || []).includes(i.id));
    if (setup?.order?.length) {
      const pos = (id) => { const k = setup.order.indexOf(id); return k < 0 ? 999 : k; };
      list = [...list].sort((a, b) => pos(a.id) - pos(b.id));
    }
    return list.length ? list : labelled;
  }, [labelled, setup]);
  const active = labelled.find(i => i.on);
  const n = items.length;
  const clamp = (v) => Math.max(0, Math.min(n - 1, v));
  const dialOnly = config?.mode !== 'bar';
  const right = dialOnly ? [] : primary.slice(0, 2);
  const left = dialOnly ? [] : primary.slice(2, 4);
  const dialCfg = config?.dial || {};

  useEffect(() => { setCur((c) => clamp(c)); /* eslint-disable-next-line */ }, [n]);

  const openWheel = () => {
    const ai = items.findIndex(i => i.on);
    setCur(ai >= 0 ? ai : 0);
    const d = dialRef.current?.getBoundingClientRect();
    const nv = navRef.current?.getBoundingClientRect();
    if (d && nv) setBaseGap(Math.max(8, d.top + d.height / 2 - nv.top));
    setOpen(true);
  };

  // لفّ العجلة (سواء من الزر أو من العجلة نفسها)
  const startDrag = (e, fromDial) => {
    g.current = { down: true, moved: false, sx: e.clientX, startCur: cur, blockClick: false, wasOpen: open, fromDial };
  };
  const moveDrag = (e) => {
    const s = g.current;
    if (!s.down) return;
    const dx = e.clientX - s.sx;
    if (!s.moved && Math.abs(dx) > 8) {
      s.moved = true; s.blockClick = true; setDragging(true);
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    }
    if (s.moved) setCur(clamp(s.startCur + dx / PX_PER_STEP)); // سحب لليمين = الصفحة اللي على الشمال تيجي
  };
  const endDrag = () => {
    const s = g.current;
    if (!s.down) return;
    s.down = false;
    setDragging(false);
    if (s.moved) setCur((c) => clamp(Math.round(c)));
  };

  const dialDown = (e) => {
    startDrag(e, true);
    if (!open) openWheel();
  };
  const dialUp = () => {
    const s = g.current;
    const wasOpen = s.wasOpen, moved = s.moved;
    endDrag();
    if (wasOpen && !moved) setOpen(false);
  };

  const go = (it) => { setOpen(false); it.go(); };
  const centerItem = items[Math.round(clamp(cur))];

  const Tab = ({ it }) => {
    const Icon = it.Icon;
    const on = it.on && !open;
    return (
      <button type="button" onClick={() => go(it)} className="relative flex flex-col items-center justify-center gap-0.5 pt-2 pb-1.5 cursor-pointer">
        <span className={`relative flex items-center justify-center w-12 h-7 rounded-full transition ${on ? 'bg-[#7a1c24]/12 text-[#7a1c24]' : 'text-gray-500'}`}>
          <Icon size={21} strokeWidth={on ? 2.4 : 1.9} />
          {it.badge > 0 && <span className="absolute -top-1 right-1 px-1 min-w-4 text-center bg-red-600 text-white rounded-full text-[9px] font-black">{it.badge}</span>}
        </span>
        <span className={`text-[10px] leading-tight ${on ? 'font-black text-[#7a1c24]' : 'font-bold text-gray-500'}`}>{it.short}</span>
      </button>
    );
  };

  const totalBadge = items.filter(i => dialOnly || !primary.includes(i)).reduce((s, i) => s + (i.badge || 0), 0);

  return (
    <>
      {open && <button type="button" aria-label="إغلاق" onClick={() => setOpen(false)} className={`${embedded ? 'absolute' : 'lg:hidden fixed'} inset-0 z-40 bg-black/65 cursor-default`} />}
      <nav ref={navRef} className={`${embedded ? 'absolute' : 'lg:hidden fixed'} bottom-0 inset-x-0 z-50 ${dialOnly ? 'pointer-events-none' : 'bg-white border-t border-gray-200 shadow-[0_-6px_20px_rgba(0,0,0,0.12)]'}`} style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <div className={dialOnly ? 'flex justify-center items-end' : 'grid grid-cols-5 max-w-lg mx-auto items-end'}>
          {right.map(it => <Tab key={it.key} it={it} />)}

          <div className={`relative flex flex-col items-center justify-end pb-1.5 ${dialOnly ? 'pointer-events-auto' : ''}`}>
            <div className="relative -mt-6 w-16 h-16">
              {open && (
                <div className="absolute pointer-events-none" style={{ left: 32 - DISC, width: DISC * 2, bottom: `calc(50% + ${baseGap}px)`, height: DISC, overflow: 'hidden' }}>
                  <div className="absolute inset-x-0 bottom-0 pointer-events-auto touch-none"
                    style={{ height: DISC, touchAction: 'none' }}
                    onPointerDown={(e) => startDrag(e, false)} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag}>
                    {/* خلفية العجلة */}
                    <div className="absolute rounded-full shadow-2xl"
                      style={{ width: DISC * 2, height: DISC * 2, left: 0, bottom: -(DISC + baseGap), background: 'radial-gradient(circle at 50% 50%, #8a2630 0%, #5a1218 55%, #3a0a0f 100%)', border: '3px solid rgba(251,191,36,0.55)' }} />
                    <div className="absolute rounded-full" style={{ width: R * 2 + 70, height: R * 2 + 70, left: DISC - R - 35, bottom: -(R + 35 + baseGap), border: '1px dashed rgba(251,191,36,0.35)' }} />
                    {/* الأيقونات */}
                    {items.map((it, i) => {
                      const d = i - cur;
                      if (Math.abs(d) > 2.3) return null;
                      const ang = (90 + d * STEP) * Math.PI / 180;
                      const x = Math.cos(ang) * R;
                      const y = Math.sin(ang) * R;
                      const near = Math.max(0, 1 - Math.abs(d) * 0.5);
                      const isTop = Math.abs(d) < 0.5;
                      const Icon = it.Icon;
                      return (
                        <button key={it.key} type="button"
                          onClick={() => { if (g.current.blockClick) return; go(it); }}
                          className="absolute flex flex-col items-center cursor-pointer"
                          style={{
                            left: DISC + x - 30, bottom: y - baseGap - 30, width: 60,
                            transform: `scale(${isTop ? 1.18 : 0.88})`,
                            opacity: Math.min(1, near + 0.25),
                            transition: dragging ? 'none' : 'all .22s ease'
                          }}>
                          <span className={`relative w-[54px] h-[54px] rounded-full flex items-center justify-center shadow-lg border-[3px] ${isTop ? 'bg-amber-400 text-[#4a0e14] border-white' : it.on ? 'bg-white text-[#7a1c24] border-amber-300' : 'bg-[#fdf3e3] text-[#7a1c24] border-[#fdf3e3]/70'}`}>
                            <Icon size={24} strokeWidth={2.2} />
                            {it.badge > 0 && <span className="absolute -top-1 -right-1 px-1 min-w-4 text-center bg-red-600 text-white rounded-full text-[9px] font-black">{it.badge}</span>}
                          </span>
                          <span className="mt-1 text-[10px] font-black text-white whitespace-nowrap">{it.short}</span>
                        </button>
                      );
                    })}
                    {/* مؤشرات اللف */}
                    {cur > 0.4 && <ChevronRight size={22} className="absolute text-amber-300/90" style={{ right: 6, bottom: 40 }} />}
                    {cur < n - 1.4 && <ChevronLeft size={22} className="absolute text-amber-300/90" style={{ left: 6, bottom: 40 }} />}
                  </div>
                </div>
              )}
              <button ref={dialRef} type="button" aria-label="قائمة الصفحات"
                onPointerDown={dialDown} onPointerMove={moveDrag} onPointerUp={dialUp} onPointerCancel={endDrag}
                style={{
                  touchAction: 'none',
                  ...(dialCfg.color && !open ? { backgroundColor: dialCfg.color } : {}),
                  ...(dialCfg.ring ? { borderColor: dialCfg.ring } : {}),
                  ...(dialCfg.shadow === false ? { boxShadow: 'none' } : {})
                }}
                className={`relative z-10 w-16 h-16 rounded-full flex items-center justify-center border-4 border-white ${dialCfg.shadow === false ? '' : 'shadow-xl'} select-none cursor-pointer transition ${open ? 'bg-amber-500 text-[#4a0e14]' : 'bg-[#7a1c24] text-white'}`}>
                <Church size={28} />
                {!open && totalBadge > 0 && <span className="absolute -top-1 -right-1 px-1.5 min-w-4 text-center bg-red-600 text-white rounded-full text-[10px] font-black">{totalBadge}</span>}
              </button>
            </div>
            <span className={`text-[10px] font-black leading-tight mt-0.5 ${dialOnly && !open ? 'text-[#7a1c24] bg-white/90 px-1.5 rounded-full shadow-sm' : 'text-[#7a1c24]'}`}>
              {open ? (centerItem?.short || 'اختر صفحة') : (active && !primary.includes(active) ? active.short : 'الكنيسة')}
            </span>
          </div>

          {left.map(it => <Tab key={it.key} it={it} />)}
        </div>
      </nav>
    </>
  );
}
