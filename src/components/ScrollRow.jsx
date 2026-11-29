import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

// شريط أفقي قابل للتمرير بأسهم يمين/شمال (بتظهر بس لو في محتوى مخفي). متوافق مع RTL.
export default function ScrollRow({ children, className = '', innerRef, arrowTone = 'light', ...rest }) {
  const local = useRef(null);
  const ref = innerRef || local;
  const [canStart, setCanStart] = useState(false); // في محتوى مخفي ناحية اليمين (بداية RTL)
  const [canEnd, setCanEnd] = useState(false);

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const pos = Math.abs(el.scrollLeft);
    setCanStart(pos > 4);
    setCanEnd(max - pos > 4);
  }, [ref]);

  useEffect(() => {
    update();
    const el = ref.current;
    if (!el) return undefined;
    el.addEventListener('scroll', update, { passive: true });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    ro?.observe(el);
    window.addEventListener('resize', update);
    return () => { el.removeEventListener('scroll', update); ro?.disconnect(); window.removeEventListener('resize', update); };
  }, [update, ref, children]);

  const go = (dir) => {
    const el = ref.current;
    if (!el) return;
    // dir: +1 = ناحية اليمين (بداية)، -1 = ناحية الشمال (نهاية). في RTL scrollLeft سالب.
    const step = Math.max(160, el.clientWidth * 0.6);
    const rtl = getComputedStyle(el).direction === 'rtl';
    el.scrollBy({ left: dir * step * (rtl ? 1 : -1), behavior: 'smooth' });
  };

  const tone = arrowTone === 'dark'
    ? 'bg-black/50 text-white hover:bg-black/70'
    : 'bg-white text-[#7a1c24] border border-gray-200 hover:bg-gray-50 shadow';

  return (
    <div className="relative">
      {canStart && (
        <button type="button" aria-label="السابق" onClick={() => go(1)} className={`absolute right-0 top-1/2 -translate-y-1/2 z-10 w-7 h-7 rounded-full flex items-center justify-center cursor-pointer ${tone}`}>
          <ChevronRight size={15} />
        </button>
      )}
      {canEnd && (
        <button type="button" aria-label="التالي" onClick={() => go(-1)} className={`absolute left-0 top-1/2 -translate-y-1/2 z-10 w-7 h-7 rounded-full flex items-center justify-center cursor-pointer ${tone}`}>
          <ChevronLeft size={15} />
        </button>
      )}
      <div ref={ref} className={`${className} no-scrollbar scroll-smooth`} {...rest}>{children}</div>
    </div>
  );
}
