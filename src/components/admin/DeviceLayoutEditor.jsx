import { useEffect, useMemo, useState } from 'react';
import { ArrowUp, ArrowDown, Eye, EyeOff, Save, RotateCcw, Smartphone, Monitor, Upload } from 'lucide-react';
import { useServiceCards } from '../../lib/serviceCards';
import { useDeviceLayout, saveDeviceLayout, EMPTY_BG, bgStyle } from '../../lib/deviceLayout';
import { uploadChurchMedia } from '../../lib/mediaUpload';
import { baseCards } from './ServiceCardsEditor';

const input = 'w-full p-2.5 border rounded-xl bg-white text-xs font-bold';
const BG_TYPES = [
  { id: 'none', label: 'الافتراضي' },
  { id: 'color', label: 'لون' },
  { id: 'gradient', label: 'تدرج' },
  { id: 'image', label: 'صورة' }
];

// device: 'mobile' | 'desktop' — كل جهاز له ترتيب وإخفاء وخلفية مستقلة
export default function DeviceLayoutEditor({ device, items = [], theme = {} }) {
  const isMobile = device === 'mobile';
  const saved = useDeviceLayout();
  const shared = useServiceCards();
  const [all, setAll] = useState(saved);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  useEffect(() => { setAll(saved); }, [saved]);

  const cur = all[device];
  const patch = (p) => setAll((a) => ({ ...a, [device]: { ...a[device], ...p } }));
  const patchBg = (p) => patch({ bg: { ...cur.bg, ...p } });

  const cards = useMemo(() => {
    const merged = [
      ...baseCards(items, theme),
      ...(shared.custom || []).map((c) => ({ key: `custom-${c.id}`, icon: c.icon, title: c.title }))
    ];
    const order = cur.order?.length ? cur.order : shared.order || [];
    const pos = (k) => { const i = order.indexOf(k); return i < 0 ? 999 : i; };
    return merged.map((c, i) => ({ ...c, title: shared.labels?.[c.key] || c.title, _i: i }))
      .sort((a, b) => pos(a.key) - pos(b.key) || a._i - b._i);
  }, [items, theme, shared, cur.order]);

  const hidden = cur.hidden?.length || cur.order?.length ? cur.hidden : (shared.hidden || []);
  const move = (idx, dir) => {
    const j = idx + dir; if (j < 0 || j >= cards.length) return;
    const keys = cards.map((c) => c.key);
    [keys[idx], keys[j]] = [keys[j], keys[idx]];
    patch({ order: keys, hidden });
  };
  const toggle = (k) => patch({ order: cards.map((c) => c.key), hidden: hidden.includes(k) ? hidden.filter((x) => x !== k) : [...hidden, k] });

  const onFile = async (e) => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    if (!f.type.startsWith('image/')) { setMsg('❌ لازم تختار صورة'); return; }
    setUploading(true); setMsg('');
    try { patchBg({ type: 'image', image: await uploadChurchMedia(f, 'backgrounds') }); setMsg('✅ اترفعت — اضغط حفظ'); }
    catch (er) { setMsg(`❌ تعذر الرفع: ${er.message}`); }
    setUploading(false);
  };

  const save = async () => {
    setBusy(true); setMsg('');
    const { error } = await saveDeviceLayout(all);
    setBusy(false);
    setMsg(error ? `❌ تعذر الحفظ: ${error.message || ''}` : '✅ اتحفظ — الصفحة العامة بتتحدّث فورًا');
  };

  const bg = cur.bg || EMPTY_BG;
  const prev = bgStyle(bg);

  return (
    <div className="space-y-4">
      <div className="bg-white p-5 rounded-3xl border shadow-sm">
        <h3 className="text-sm font-black text-[#7a1c24] inline-flex items-center gap-2">
          {isMobile ? <Smartphone size={16} /> : <Monitor size={16} />}
          {isMobile ? 'إعدادات شكل الموبايل' : 'إعدادات شكل الكمبيوتر'}
        </h3>
        <p className="text-[11px] text-gray-500 mt-0.5">
          اللي بتغيّره هنا بيظهر على {isMobile ? 'الموبايل' : 'الكمبيوتر'} بس. الجهاز التاني ليه تابته المستقلة.
        </p>
      </div>

      <div className="bg-white p-5 rounded-3xl border shadow-sm space-y-3">
        <h4 className="text-xs font-black text-[#7a1c24]">🎨 خلفية الصفحة</h4>
        <div className="flex flex-wrap gap-1.5">
          {BG_TYPES.map((t) => (
            <button key={t.id} type="button" onClick={() => patchBg({ type: t.id })}
              className={`px-3.5 py-2 rounded-xl text-xs font-black cursor-pointer border ${bg.type === t.id ? 'bg-[#7a1c24] text-white border-[#7a1c24]' : 'bg-white text-gray-700'}`}>{t.label}</button>
          ))}
        </div>
        {(bg.type === 'color' || bg.type === 'gradient' || bg.type === 'image') && (
          <div className="grid sm:grid-cols-2 gap-3">
            <label className="space-y-1 block"><span className="text-[11px] font-black text-gray-600">{bg.type === 'gradient' ? 'لون البداية (فوق)' : 'اللون'}</span>
              <input type="color" className="w-full h-10 rounded-xl border cursor-pointer" value={bg.color} onChange={(e) => patchBg({ color: e.target.value })} /></label>
            {bg.type === 'gradient' && (
              <label className="space-y-1 block"><span className="text-[11px] font-black text-gray-600">لون النهاية (تحت)</span>
                <input type="color" className="w-full h-10 rounded-xl border cursor-pointer" value={bg.color2} onChange={(e) => patchBg({ color2: e.target.value })} /></label>
            )}
          </div>
        )}
        {bg.type === 'image' && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap gap-2 items-center">
              <label className="px-4 py-2.5 bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-950 rounded-xl text-xs font-black inline-flex items-center gap-1.5 cursor-pointer">
                <Upload size={14} /> {uploading ? 'جاري الرفع…' : 'ارفع صورة'}
                <input type="file" accept="image/*" className="hidden" onChange={onFile} disabled={uploading} />
              </label>
              <span className="text-[11px] text-gray-500">أو الصق رابط صورة:</span>
              <input className={`${input} flex-1 min-w-[200px]`} dir="ltr" placeholder="https://..." value={bg.image} onChange={(e) => patchBg({ image: e.target.value })} />
            </div>
            <label className="space-y-1 block"><span className="text-[11px] font-black text-gray-600">تغميق الصورة ({bg.dim}%) — كل ما زاد الكلام بيبان أوضح</span>
              <input type="range" min={0} max={85} value={bg.dim} onChange={(e) => patchBg({ dim: Number(e.target.value) })} className="w-full accent-[#7a1c24]" /></label>
          </div>
        )}
        {bg.type !== 'none' && (
          <div className="h-24 rounded-2xl border" style={prev || {}} aria-label="معاينة الخلفية" />
        )}
      </div>

      <div className="bg-white p-5 rounded-3xl border shadow-sm space-y-3">
        <div>
          <h4 className="text-xs font-black text-[#7a1c24]">🗂️ ترتيب وظهور كروت الخدمات</h4>
          <p className="text-[11px] text-gray-500 mt-0.5">الأسماء والكروت المضافة بتتظبط من تاب «كروت الخدمات». هنا بس الترتيب والإخفاء لـ{isMobile ? 'الموبايل' : 'الكمبيوتر'}.</p>
        </div>
        <div className="space-y-2">
          {cards.map((c, idx) => {
            const off = hidden.includes(c.key);
            return (
              <div key={c.key} className={`p-2.5 rounded-2xl border flex items-center gap-2.5 ${off ? 'bg-gray-100 opacity-80' : 'bg-[#fbfaf7]'}`}>
                <span className="w-7 h-7 rounded-full bg-[#7a1c24] text-white text-xs font-black flex items-center justify-center shrink-0">{idx + 1}</span>
                <span className="text-xl shrink-0" aria-hidden>{c.icon}</span>
                <span className="flex-1 min-w-0 text-xs font-black truncate">{c.title}</span>
                <button type="button" disabled={idx === 0} onClick={() => move(idx, -1)} className="p-2 bg-white border rounded-xl cursor-pointer disabled:opacity-30" title="لأعلى"><ArrowUp size={14} /></button>
                <button type="button" disabled={idx === cards.length - 1} onClick={() => move(idx, 1)} className="p-2 bg-white border rounded-xl cursor-pointer disabled:opacity-30" title="لأسفل"><ArrowDown size={14} /></button>
                <button type="button" onClick={() => toggle(c.key)} className={`px-3 py-2 rounded-xl text-[11px] font-black inline-flex items-center gap-1 cursor-pointer ${off ? 'bg-gray-800 text-white' : 'bg-white border text-gray-700'}`}>
                  {off ? <><EyeOff size={13} /> مخفي</> : <><Eye size={13} /> ظاهر</>}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={save} disabled={busy} className="px-5 py-2.5 bg-[#7a1c24] hover:bg-[#5c1319] text-white rounded-xl font-black cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-60 text-xs"><Save size={14} /> {busy ? 'جاري الحفظ…' : 'حفظ'}</button>
        <button type="button" onClick={() => patch({ order: [], hidden: [], bg: { ...EMPTY_BG } })} className="px-4 py-2.5 border rounded-xl cursor-pointer hover:bg-gray-50 text-xs font-black inline-flex items-center gap-1.5 bg-white"><RotateCcw size={14} /> استرجاع الافتراضي</button>
        {msg && <span className="text-xs font-black">{msg}</span>}
      </div>
    </div>
  );
}
