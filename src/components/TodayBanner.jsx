import { eventsOn, KIND_STYLE, copticLabel } from '../lib/copticCalendar';

// بانر خفيف: النهارده صيام ولا إفطار + المناسبة — بيتحسب تلقائي من التقويم الكنسي.
export default function TodayBanner({ compact = false, light = false, heritage = false }) {
  const now = new Date();
  const evs = eventsOn(now);
  const greg = now.toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' });
  const fasting = evs.some((e) => e.kind === 'fast' || e.kind === 'weekly');
  const top = evs.find((e) => e.kind === 'major') || evs.find((e) => e.kind === 'feast') || evs.find((e) => e.kind === 'season');
  const upcoming = [];
  for (let i = 1; i <= 14 && upcoming.length < 2; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const e = eventsOn(d).find((x) => x.kind === 'major' || x.kind === 'feast');
    if (e) upcoming.push({ ...e, d, i });
  }
  return (
    <div dir="rtl" className={`font-bold ${heritage ? 'rounded-xl border border-[#d6b26a]/40 text-[#f4ead8]' : light ? 'rounded-2xl bg-white border border-[#e6dccb] text-[#5c1319]' : 'rounded-3xl text-white'} ${compact ? (light ? 'px-3 py-2' : 'p-3') : 'p-4'}`} style={light || heritage ? undefined : { background: 'var(--ui-sel-bg, linear-gradient(to left,#7a1c24,#a8404b))' }}>
      <div className={`flex flex-wrap items-center gap-2 text-xs ${compact ? 'justify-center text-center' : ''}`}>
        <span className={`${light || heritage ? 'hidden' : 'flex'} w-9 h-9 items-center justify-center text-lg shrink-0`} style={{ background: 'var(--ui-icon-bg, linear-gradient(135deg,#f0cf7a,#c8962e))', color: 'var(--ui-icon-fg, #4a0e13)', borderRadius: 'var(--ui-icon-radius, 0.75rem)', border: 'var(--ui-icon-border, none)', boxShadow: 'var(--ui-icon-shadow, none)' }}>{fasting ? '🌿' : '🍽️'}</span>
        <div className="min-w-0">
          <div className="text-sm font-black leading-relaxed">
            <span>{greg} م — {copticLabel(now)} قبطي</span>
            {/* على الموبايل في الصفحة العامة: المناسبة (زي صوم الميلاد) في سطر تحت التاريخ */}
            <span className={`opacity-90 font-bold ${heritage ? 'max-md:block' : ''}`}><span className={heritage ? 'max-md:hidden' : ''}> • </span>{top ? `${KIND_STYLE[top.kind].icon} ${top.name}` : evs.length ? evs.map((e) => e.name).join(' • ') : 'لا مناسبة خاصة اليوم'}</span>
          </div>
        </div>
        {upcoming.length > 0 && (
          <div className={`text-[11px] opacity-90 ${compact ? 'w-full text-center' : 'mr-auto text-left'}`}>
            {upcoming.map((u) => <div key={u.name}>قريبًا: {u.name} (بعد {u.i} يوم)</div>)}
          </div>
        )}
      </div>
    </div>
  );
}
