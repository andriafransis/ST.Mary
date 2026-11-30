import { useState, useEffect } from 'react';
import { useCardStyle, saveCardStyle, sanitizeCardStyle, cssVarsFor, SEL_COLORS, ICON_BGS, SHAPES, DEFAULTS } from '../../lib/cardStyle';

const Chip = ({ on, onClick, children }) => (
  <button type="button" onClick={onClick}
    className={`px-3 py-1.5 rounded-xl text-xs font-black border cursor-pointer ${on ? 'bg-[#7a1c24] text-white border-[#7a1c24]' : 'bg-white text-gray-700 hover:bg-[#f9ecee]'}`}>{children}</button>
);

export default function AdminCardStyle() {
  const saved = useCardStyle();
  const [cfg, setCfg] = useState(saved);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { setCfg(saved); }, [saved]);
  const set = (patch) => { setCfg((c) => sanitizeCardStyle({ ...c, ...patch })); setMsg(''); };
  const vars = cssVarsFor(cfg);
  const tile = { background: vars['--ui-icon-bg'], color: vars['--ui-icon-fg'], borderRadius: vars['--ui-icon-radius'], border: vars['--ui-icon-border'], boxShadow: vars['--ui-icon-shadow'] };

  const save = async () => {
    setBusy(true);
    const r = await saveCardStyle(cfg);
    setBusy(false);
    setMsg(r.error ? '❌ ' + (r.error.message || 'تعذر الحفظ') : '✅ تم الحفظ — الشكل اتطبق على كل الكروت في التطبيق');
  };

  return (
    <div className="space-y-4 font-bold text-xs">
      <div className="rounded-3xl border border-[#e8c9cd] bg-white p-4 space-y-3">
        <h3 className="text-sm font-black text-[#7a1c24]">معاينة مباشرة</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {['كارت مفتوح', 'كارت عادي', 'كارت تاني'].map((t, i) => (
            <div key={t} className={`p-3 rounded-2xl border-2 flex items-center gap-2.5 ${i === 0 ? 'text-white border-[#7a1c24]' : 'bg-white border-gray-200'}`}
              style={i === 0 ? { background: vars['--ui-sel-bg'] } : undefined}>
              <span className="w-11 h-11 flex items-center justify-center text-xl shrink-0" style={tile}>{['📖', '🕯️', '🧸'][i]}</span>
              <strong>{t}</strong>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-3xl border bg-white p-4 space-y-2.5">
        <h3 className="text-sm font-black text-[#7a1c24] flex items-center gap-2"><span className="w-6 h-6 rounded-full bg-[#7a1c24] text-white text-xs flex items-center justify-center">1</span> لون الكارت المفتوح والعناوين</h3>
        <div className="flex flex-wrap gap-2">
          {Object.entries(SEL_COLORS).map(([k, v]) => (
            <button key={k} type="button" onClick={() => set({ sel: k })} title={v.label}
              className={`px-3 py-1.5 rounded-xl text-white text-[11px] font-black cursor-pointer border-2 ${cfg.sel === k ? 'border-black' : 'border-transparent'}`}
              style={{ background: `linear-gradient(to left, ${v.a}, ${v.b})` }}>{v.label}</button>
          ))}
        </div>
      </div>

      <div className="rounded-3xl border bg-white p-4 space-y-2.5">
        <h3 className="text-sm font-black text-[#7a1c24] flex items-center gap-2"><span className="w-6 h-6 rounded-full bg-[#7a1c24] text-white text-xs flex items-center justify-center">2</span> لون مربع الأيقونة</h3>
        <div className="flex flex-wrap gap-2">
          {Object.entries(ICON_BGS).map(([k, v]) => <Chip key={k} on={cfg.icon === k} onClick={() => set({ icon: k })}>{v.label}</Chip>)}
        </div>
        {cfg.icon === 'custom' && (
          <div className="flex flex-wrap gap-4 items-center">
            <label className="flex items-center gap-2">لون الخلفية <input type="color" value={cfg.customBg} onChange={(e) => set({ customBg: e.target.value })} /></label>
            <label className="flex items-center gap-2">لون الأيقونة <input type="color" value={cfg.customFg} onChange={(e) => set({ customFg: e.target.value })} /></label>
          </div>
        )}
      </div>

      <div className="rounded-3xl border bg-white p-4 space-y-2.5">
        <h3 className="text-sm font-black text-[#7a1c24] flex items-center gap-2"><span className="w-6 h-6 rounded-full bg-[#7a1c24] text-white text-xs flex items-center justify-center">3</span> شكل الإطار حوالين الأيقونة</h3>
        <div className="flex flex-wrap gap-2">
          {Object.entries(SHAPES).map(([k, v]) => <Chip key={k} on={cfg.shape === k} onClick={() => set({ shape: k })}>{v.label}</Chip>)}
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2">لون الإطار <input type="color" value={cfg.borderColor} onChange={(e) => set({ borderColor: e.target.value })} /></label>
          <label className="flex items-center gap-2">السُمك
            <input type="range" min="0" max="5" value={cfg.borderWidth} onChange={(e) => set({ borderWidth: e.target.value })} />
            <span className="w-8 text-center">{cfg.borderWidth === 0 ? 'بدون' : cfg.borderWidth + 'px'}</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={cfg.shadow} onChange={(e) => set({ shadow: e.target.checked })} /> ظل خفيف</label>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={save} disabled={busy} style={{ background: 'linear-gradient(135deg,#f0cf7a,#c8962e)', color: '#4a0e13' }} className="px-6 py-3 rounded-2xl font-black shadow-lg cursor-pointer disabled:opacity-60">{busy ? 'جاري الحفظ...' : '💾 حفظ وتطبيق على كل الكروت'}</button>
        <button type="button" onClick={() => set(DEFAULTS)} className="px-4 py-3 rounded-2xl bg-gray-100 font-black cursor-pointer">رجوع للشكل الأصلي</button>
        {msg && <span className="font-black">{msg}</span>}
      </div>
    </div>
  );
}
