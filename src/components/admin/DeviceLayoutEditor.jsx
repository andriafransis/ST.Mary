import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUp, ArrowDown, Eye, EyeOff, Save, RotateCcw, Smartphone, Monitor, Upload, Plus, Trash2 } from 'lucide-react';
import { useServiceCards, saveServiceCards } from '../../lib/serviceCards';
import { useDeviceLayout, saveDeviceLayout, EMPTY_BG, EMPTY_CARD, bgStyle, defaultCardColors } from '../../lib/deviceLayout';
import MobileNavEditor, { NavLivePreview } from './MobileNavEditor';
import LiveStreamEditor from './LiveStreamEditor';
import { uploadChurchMedia } from '../../lib/mediaUpload';
import { baseCards } from './ServiceCardsEditor';

const input = 'w-full p-2.5 border rounded-xl bg-white text-xs font-bold';
const SHADOWS = [{ id: 'default', label: 'عادي' }, { id: 'none', label: 'بدون شادو' }, { id: 'strong', label: 'شادو قوي' }];

// إطار المعاينة الحيّة: الصفحة العامة الحقيقية بعرض الجهاز، بتستقبل المسودة قبل الحفظ
function LivePreview({ device, draft, cards }) {
  const ref = useRef(null);
  const isMobile = device === 'mobile';
  const W = isMobile ? 390 : 1280; const H = isMobile ? 760 : 800; const S = isMobile ? 0.82 : 0.5;
  const src = `${import.meta.env.BASE_URL}?pp_preview=1`;
  const send = () => { try { ref.current?.contentWindow?.postMessage({ type: 'pp-draft', deviceLayout: draft, serviceCards: cards }, window.location.origin); } catch { /* ignore */ } };
  useEffect(() => { send(); /* eslint-disable-next-line */ }, [draft, cards]);
  useEffect(() => () => { try { sessionStorage.removeItem('pp_open_section'); } catch { /* ignore */ } }, []);
  return (
    <div className="bg-white p-4 rounded-3xl border shadow-sm xl:sticky xl:top-20">
      <p className="text-[11px] font-black text-gray-500 mb-2">👁️ معاينة حيّة — {isMobile ? 'شاشة موبايل' : 'شاشة كمبيوتر'} (بتتغيّر وأنت بتعدّل، والحفظ بينزّلها للناس)</p>
      <div dir="ltr" className={`mx-auto overflow-hidden border-gray-800 bg-gray-900 ${isMobile ? 'rounded-[2rem] border-[6px]' : 'rounded-xl border-4'}`} style={{ width: W * S + (isMobile ? 12 : 8), height: H * S + (isMobile ? 12 : 8) }}>
        <iframe ref={ref} title="معاينة" src={src} onLoad={send} style={{ width: W, height: H, border: 0, transform: `scale(${S})`, transformOrigin: 'top left', background: '#fff' }} />
      </div>
    </div>
  );
}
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
  const savedShared = useServiceCards();
  const [sc, setSc] = useState(savedShared);
  const shared = sc;
  const [form, setForm] = useState({ icon: '📌', title: '', url: '' });
  const [sub, setSub] = useState('home');
  const [sel, setSel] = useState('');
  const [navDraft, setNavDraft] = useState({ cfg: { roles: {}, labels: {}, mode: 'dial', dial: {} }, role: 'member_panel' });
  useEffect(() => { setSc(savedShared); }, [savedShared]);
  const [all, setAll] = useState(saved);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  useEffect(() => { setAll(saved); }, [saved]);

  useEffect(() => {
    const on = (e) => {
      if (e.origin !== window.location.origin || e.data?.type !== 'pp-card-click') return;
      setSub('home'); setSel(e.data.key);
      setTimeout(() => document.getElementById(`card-row-${e.data.key}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
    };
    window.addEventListener('message', on);
    return () => window.removeEventListener('message', on);
  }, []);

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
    return merged.map((c, i) => ({ ...c, baseTitle: c.title, title: shared.labels?.[c.key] || c.title, _i: i }))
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

  const setCardStyle = (k, p) => patch({ cardStyles: { ...(cur.cardStyles || {}), [k]: { ...(cur.cardStyles?.[k] || {}), ...p } } });
  const clearCardStyle = (k) => { const n = { ...(cur.cardStyles || {}) }; delete n[k]; patch({ cardStyles: n }); };
  const patchCard = (p) => patch({ card: { ...EMPTY_CARD, ...(cur.card || {}), ...p } });

  const setLabel = (k, v) => setSc((c) => ({ ...c, labels: { ...c.labels, [k]: v } }));
  const patchCustom = (id, p) => setSc((c) => ({ ...c, custom: c.custom.map((x) => (x.id === id ? { ...x, ...p } : x)) }));
  const delCustom = (id) => {
    setSc((c) => ({ ...c, custom: c.custom.filter((x) => x.id !== id) }));
    setAll((a) => Object.fromEntries(Object.entries(a).map(([d, v]) => [d, { ...v, order: v.order.filter((k) => k !== `custom-${id}`), hidden: v.hidden.filter((k) => k !== `custom-${id}`) }])));
  };
  const addCustom = () => {
    if (!form.title.trim()) return;
    if (form.url.trim() && !/^https?:\/\//i.test(form.url.trim())) { setMsg('❌ الرابط لازم يبدأ بـ https://'); return; }
    const id = Math.random().toString(36).slice(2, 9);
    setSc((c) => ({ ...c, custom: [...c.custom, { id, icon: form.icon || '📌', title: form.title.trim(), url: form.url.trim() }] }));
    setForm({ icon: '📌', title: '', url: '' }); setMsg('');
  };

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
    const r1 = await saveServiceCards(sc);
    const { error: e2 } = await saveDeviceLayout(all);
    const error = r1.error || e2;
    setBusy(false);
    setMsg(error ? `❌ تعذر الحفظ: ${error.message || ''}` : '✅ اتحفظ — الصفحة العامة بتتحدّث فورًا');
  };

  const bg = cur.bg || EMPTY_BG;
  const prev = bgStyle(bg);

  return (
    <div className="grid xl:grid-cols-[minmax(0,1fr)_auto] gap-5 items-start">
    <div className="space-y-4 min-w-0">
      <div className="bg-white p-5 rounded-3xl border shadow-sm">
        <h3 className="text-sm font-black text-[#7a1c24] inline-flex items-center gap-2">
          {isMobile ? <Smartphone size={16} /> : <Monitor size={16} />}
          {isMobile ? 'إعدادات شكل الموبايل' : 'إعدادات شكل الكمبيوتر'}
        </h3>
        <p className="text-[11px] text-gray-500 mt-0.5">
          اللي بتغيّره هنا بيظهر على {isMobile ? 'الموبايل' : 'الكمبيوتر'} بس. الجهاز التاني ليه تابته المستقلة.
        </p>
      </div>

      {isMobile && (
        <div className="flex gap-1.5 bg-white p-1.5 rounded-2xl border shadow-2xs" role="tablist">
          {[{ id: 'home', label: '🏠 الصفحة الرئيسية' }, { id: 'services', label: '🙏 خدماتي (بعد الدخول)' }].map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={sub === t.id} onClick={() => setSub(t.id)}
              className={`flex-1 px-3 py-2.5 rounded-xl text-xs font-black cursor-pointer ${sub === t.id ? 'bg-[#7a1c24] text-white shadow' : 'text-gray-600 hover:bg-gray-100'}`}>{t.label}</button>
          ))}
        </div>
      )}

      {isMobile && sub === 'services' && <MobileNavEditor onDraft={(cfg, role) => setNavDraft({ cfg, role })} />}

      {(!isMobile || sub === 'home') && (<>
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
        <h4 className="text-xs font-black text-[#7a1c24]">🃏 شكل كل الكروت</h4>
        <div className="grid sm:grid-cols-3 gap-3 items-end">
          <label className="space-y-1 block"><span className="text-[11px] font-black text-gray-600">لون الكارت</span>
            <div className="flex gap-1.5"><input type="color" className="h-10 w-14 rounded-xl border cursor-pointer" value={cur.card?.bg || defaultCardColors('x').bg} onChange={(e) => patchCard({ bg: e.target.value })} />
              <button type="button" onClick={() => patchCard({ bg: '' })} className="px-2 text-[11px] border rounded-xl cursor-pointer">افتراضي</button></div></label>
          <label className="space-y-1 block"><span className="text-[11px] font-black text-gray-600">لون الإطار</span>
            <div className="flex gap-1.5"><input type="color" className="h-10 w-14 rounded-xl border cursor-pointer" value={cur.card?.border || defaultCardColors('x').border} onChange={(e) => patchCard({ border: e.target.value })} />
              <button type="button" onClick={() => patchCard({ border: '' })} className="px-2 text-[11px] border rounded-xl cursor-pointer">افتراضي</button></div></label>
          <div className="space-y-1"><span className="text-[11px] font-black text-gray-600 block">الشادو</span>
            <div className="flex flex-wrap gap-1">{SHADOWS.map((s) => (
              <button key={s.id} type="button" onClick={() => patchCard({ shadow: s.id })} className={`px-2.5 py-2 rounded-xl text-[11px] font-black cursor-pointer border ${(cur.card?.shadow || 'default') === s.id ? 'bg-[#7a1c24] text-white border-[#7a1c24]' : 'bg-white text-gray-700'}`}>{s.label}</button>
            ))}</div></div>
        </div>
        <p className="text-[11px] text-gray-500">وكل كارت له لونه وإطاره الخاص في القائمة اللي تحت (مربعين الألوان)، وبيغلب الشكل العام.</p>
      </div>

      <div className="bg-white p-5 rounded-3xl border shadow-sm space-y-3">
        <div>
          <h4 className="text-xs font-black text-[#7a1c24]">🗂️ ترتيب وظهور كروت الخدمات</h4>
          <p className="text-[11px] text-gray-500 mt-0.5">رتّب وأخفِ ولوّن لـ{isMobile ? 'الموبايل' : 'الكمبيوتر'} بس. الاسم والكروت المضافة مشتركة بين الجهازين — لو كارت عايزه على جهاز واحد، اخفيه من التاني.</p>
        </div>
        <div className="space-y-2">
          {cards.map((c, idx) => {
            const off = hidden.includes(c.key);
            return (
              <div key={c.key} id={`card-row-${c.key}`} onClick={() => setSel(c.key)} className={`p-2.5 rounded-2xl border flex flex-wrap items-center gap-2.5 ${sel === c.key ? 'ring-2 ring-amber-400 border-amber-400' : ''} ${off ? 'bg-gray-100 opacity-80' : 'bg-[#fbfaf7]'}`}>
                <span className="w-7 h-7 rounded-full bg-[#7a1c24] text-white text-xs font-black flex items-center justify-center shrink-0">{idx + 1}</span>
                <span className="text-xl shrink-0" aria-hidden>{c.icon}</span>
                {c.custom ? (
                  <div className="flex-1 basis-[220px] min-w-[160px] space-y-1">
                    <input className={input} value={c.custom.title} onChange={(e) => patchCustom(c.custom.id, { title: e.target.value })} aria-label="اسم الكارت" />
                    <input className={input} dir="ltr" placeholder="https://..." value={c.custom.url} onChange={(e) => patchCustom(c.custom.id, { url: e.target.value })} aria-label="الرابط" />
                  </div>
                ) : (
                  <input className={`${input} flex-1 basis-[180px] min-w-[140px]`} value={shared.labels?.[c.key] ?? ''} placeholder={c.baseTitle} onChange={(e) => setLabel(c.key, e.target.value)} aria-label={`اسم كارت ${c.baseTitle}`} />
                )}
                <input type="color" title="لون الكارت" className="w-8 h-8 min-h-0 shrink-0 p-0.5 rounded-lg border cursor-pointer" value={cur.cardStyles?.[c.key]?.bg || cur.card?.bg || defaultCardColors(c.key).bg} onChange={(e) => setCardStyle(c.key, { bg: e.target.value })} />
                <input type="color" title="لون الإطار" className="w-8 h-8 min-h-0 shrink-0 p-0.5 rounded-lg border cursor-pointer" value={cur.cardStyles?.[c.key]?.border || cur.card?.border || defaultCardColors(c.key).border} onChange={(e) => setCardStyle(c.key, { border: e.target.value })} />
                {cur.cardStyles?.[c.key] && <button type="button" onClick={() => clearCardStyle(c.key)} className="text-[10px] font-black underline cursor-pointer">مسح</button>}
                <button type="button" disabled={idx === 0} onClick={() => move(idx, -1)} className="p-2 bg-white border rounded-xl cursor-pointer disabled:opacity-30" title="لأعلى"><ArrowUp size={14} /></button>
                <button type="button" disabled={idx === cards.length - 1} onClick={() => move(idx, 1)} className="p-2 bg-white border rounded-xl cursor-pointer disabled:opacity-30" title="لأسفل"><ArrowDown size={14} /></button>
                {c.custom && <button type="button" onClick={() => delCustom(c.custom.id)} className="p-2 bg-red-50 text-red-700 border border-red-200 rounded-xl cursor-pointer" title="حذف الكارت"><Trash2 size={14} /></button>}
                <button type="button" onClick={() => toggle(c.key)} className={`px-3 py-2 rounded-xl text-[11px] font-black inline-flex items-center gap-1 cursor-pointer ${off ? 'bg-gray-800 text-white' : 'bg-white border text-gray-700'}`}>
                  {off ? <><EyeOff size={13} /> مخفي</> : <><Eye size={13} /> ظاهر</>}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="bg-white p-5 rounded-3xl border shadow-sm space-y-3">
        <h4 className="text-xs font-black text-[#7a1c24]">➕ إضافة كارت جديد (برابط)</h4>
        <div className="grid sm:grid-cols-[4rem_1fr_1.5fr_auto] gap-2.5 items-end">
          <label className="space-y-1 block"><span className="text-[11px] font-black text-gray-600">أيقونة</span>
            <input className={`${input} text-center text-lg`} value={form.icon} maxLength={4} onChange={(e) => setForm({ ...form, icon: e.target.value })} /></label>
          <label className="space-y-1 block"><span className="text-[11px] font-black text-gray-600">اسم الكارت</span>
            <input className={input} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="مثلًا: صفحتنا على فيسبوك" /></label>
          <label className="space-y-1 block"><span className="text-[11px] font-black text-gray-600">الرابط</span>
            <input className={input} dir="ltr" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="https://..." /></label>
          <button type="button" onClick={addCustom} className="px-4 py-2.5 bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-950 rounded-xl text-xs font-black inline-flex items-center gap-1 cursor-pointer"><Plus size={14} /> إضافة</button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={save} disabled={busy} className="px-5 py-2.5 bg-[#7a1c24] hover:bg-[#5c1319] text-white rounded-xl font-black cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-60 text-xs"><Save size={14} /> {busy ? 'جاري الحفظ…' : 'حفظ'}</button>
        <button type="button" onClick={() => patch({ order: [], hidden: [], bg: { ...EMPTY_BG }, card: { ...EMPTY_CARD }, cardStyles: {} })} className="px-4 py-2.5 border rounded-xl cursor-pointer hover:bg-gray-50 text-xs font-black inline-flex items-center gap-1.5 bg-white"><RotateCcw size={14} /> استرجاع الافتراضي</button>
        {msg && <span className="text-xs font-black">{msg}</span>}
      </div>

      <div className="space-y-2 pt-2">
        <h3 className="text-sm font-black text-[#7a1c24]">📺 البث المباشر (واحد لكل الأجهزة)</h3>
        <LiveStreamEditor />
      </div>
      </>)}
    </div>
    {isMobile && sub === 'services' ? <NavLivePreview cfg={navDraft.cfg} role={navDraft.role} /> : <LivePreview device={device} draft={all} cards={sc} />}
    </div>
  );
}
