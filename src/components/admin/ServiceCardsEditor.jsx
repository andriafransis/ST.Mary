import { useEffect, useMemo, useState } from 'react';
import { ArrowUp, ArrowDown, Eye, EyeOff, Plus, Trash2, Save, RotateCcw } from 'lucide-react';
import { readSections, readSubSections } from '../../lib/publicContent';
import { useServiceCards, saveServiceCards } from '../../lib/serviceCards';

const input = 'w-full p-2.5 border rounded-xl bg-white text-xs font-bold';

// أساس الكروت (قبل أي تعديل): أقسام الصفحة + المركز التعليمي + يوسف الرامي + التسجيل + الدخول
export function baseCards(items, theme) {
  const subs = readSubSections(items);
  const list = [];
  readSections(items).filter((s) => s.key !== 'summary').forEach((s) => {
    if (s.key === 'masses_trips') {
      list.push({ key: 'sec-masses', icon: '⛪', title: subs[0].title });
      list.push({ key: 'sec-trips', icon: '🚌', title: subs[1].title });
    } else list.push({ key: s.anchor, icon: s.icon, title: s.title });
  });
  list.push({ key: 'edu', icon: '🎓', title: theme?.label_edu || 'المركز التعليمي' });
  list.push({ key: 'joseph', icon: '🕊️', title: theme?.label_joseph || 'خدمة يوسف الرامي' });
  list.push({ key: 'register', icon: '📝', title: theme?.label_register || 'تسجيل جديد' });
  list.push({ key: 'login', icon: '👤', title: theme?.label_login || 'تسجيل الدخول' });
  return list;
}

export default function ServiceCardsEditor({ items = [], theme = {} }) {
  const saved = useServiceCards();
  const [cfg, setCfg] = useState(saved);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ icon: '📌', title: '', url: '' });
  useEffect(() => { setCfg(saved); }, [saved]);

  const base = useMemo(() => baseCards(items, theme), [items, theme]);
  const all = useMemo(() => {
    const merged = [...base, ...(cfg.custom || []).map((c) => ({ key: `custom-${c.id}`, icon: c.icon, title: c.title, custom: c }))];
    const pos = (k) => { const i = (cfg.order || []).indexOf(k); return i < 0 ? 999 : i; };
    return merged.map((c, i) => ({ ...c, _i: i })).sort((a, b) => pos(a.key) - pos(b.key) || a._i - b._i);
  }, [base, cfg]);

  const setOrder = (keys) => setCfg((c) => ({ ...c, order: keys }));
  const move = (idx, dir) => {
    const j = idx + dir; if (j < 0 || j >= all.length) return;
    const keys = all.map((c) => c.key);
    [keys[idx], keys[j]] = [keys[j], keys[idx]];
    setOrder(keys);
  };
  const toggleHide = (k) => setCfg((c) => ({ ...c, hidden: c.hidden.includes(k) ? c.hidden.filter((x) => x !== k) : [...c.hidden, k] }));
  const setLabel = (k, v) => setCfg((c) => ({ ...c, labels: { ...c.labels, [k]: v } }));
  const addCustom = () => {
    if (!form.title.trim()) return;
    if (form.url.trim() && !/^https?:\/\//i.test(form.url.trim())) { setMsg('❌ الرابط لازم يبدأ بـ https://'); return; }
    const id = Math.random().toString(36).slice(2, 9);
    setCfg((c) => ({ ...c, custom: [...c.custom, { id, icon: form.icon || '📌', title: form.title.trim(), url: form.url.trim() }] }));
    setForm({ icon: '📌', title: '', url: '' });
    setMsg('');
  };
  const delCustom = (id) => setCfg((c) => ({ ...c, custom: c.custom.filter((x) => x.id !== id), order: c.order.filter((k) => k !== `custom-${id}`), hidden: c.hidden.filter((k) => k !== `custom-${id}`) }));
  const patchCustom = (id, p) => setCfg((c) => ({ ...c, custom: c.custom.map((x) => (x.id === id ? { ...x, ...p } : x)) }));

  const save = async () => {
    setBusy(true); setMsg('');
    const keys = all.map((c) => c.key);
    const { error } = await saveServiceCards({ ...cfg, order: keys });
    setBusy(false);
    setMsg(error ? `❌ تعذر الحفظ: ${error.message || ''}` : '✅ اتحفظ — الصفحة العامة بتتحدّث فورًا');
  };

  return (
    <div className="space-y-4">
      <div className="bg-white p-5 rounded-3xl border shadow-sm space-y-3">
        <div>
          <h3 className="text-sm font-black text-[#7a1c24]">كروت الخدمات الإلكترونية</h3>
          <p className="text-[11px] text-gray-500 mt-0.5">رتّب الكروت بالأسهم، غيّر اسم أي كارت، اخفِ اللي مش عايزه، أو أضف كارت برابط خاص بيك. كارتا «تسجيل جديد» و«تسجيل الدخول» بيفضلوا فوق دايمًا، والترتيب بينهم هنا.</p>
        </div>
        <div className="space-y-2">
          {all.map((c, idx) => {
            const off = cfg.hidden.includes(c.key);
            return (
              <div key={c.key} className={`p-3 rounded-2xl border flex flex-wrap items-center gap-2.5 ${off ? 'bg-gray-100 opacity-80' : 'bg-[#fbfaf7]'}`}>
                <span className="w-7 h-7 rounded-full bg-[#7a1c24] text-white text-xs font-black flex items-center justify-center shrink-0">{idx + 1}</span>
                {c.custom ? (
                  <input className="w-12 p-2 border rounded-xl text-center text-lg bg-white" value={c.custom.icon} maxLength={4} onChange={(e) => patchCustom(c.custom.id, { icon: e.target.value })} aria-label="أيقونة" />
                ) : <span className="text-xl shrink-0" aria-hidden>{c.icon}</span>}
                <div className="flex-1 min-w-[180px] space-y-1">
                  {c.custom ? (
                    <>
                      <input className={input} value={c.custom.title} onChange={(e) => patchCustom(c.custom.id, { title: e.target.value })} aria-label="اسم الكارت" />
                      <input className={input} dir="ltr" placeholder="https://..." value={c.custom.url} onChange={(e) => patchCustom(c.custom.id, { url: e.target.value })} aria-label="الرابط" />
                    </>
                  ) : (
                    <input className={input} value={cfg.labels[c.key] ?? ''} placeholder={c.title} onChange={(e) => setLabel(c.key, e.target.value)} aria-label={`اسم كارت ${c.title}`} />
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <button type="button" disabled={idx === 0} onClick={() => move(idx, -1)} className="p-2 bg-white border rounded-xl cursor-pointer disabled:opacity-30" title="لأعلى"><ArrowUp size={14} /></button>
                  <button type="button" disabled={idx === all.length - 1} onClick={() => move(idx, 1)} className="p-2 bg-white border rounded-xl cursor-pointer disabled:opacity-30" title="لأسفل"><ArrowDown size={14} /></button>
                  <button type="button" onClick={() => toggleHide(c.key)} className={`px-3 py-2 rounded-xl text-[11px] font-black inline-flex items-center gap-1 cursor-pointer ${off ? 'bg-gray-800 text-white' : 'bg-white border text-gray-700'}`}>
                    {off ? <><EyeOff size={13} /> مخفي</> : <><Eye size={13} /> ظاهر</>}
                  </button>
                  {c.custom && <button type="button" onClick={() => delCustom(c.custom.id)} className="p-2 bg-red-50 text-red-700 border border-red-200 rounded-xl cursor-pointer" title="حذف الكارت"><Trash2 size={14} /></button>}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="bg-white p-5 rounded-3xl border shadow-sm space-y-3">
        <h4 className="text-xs font-black text-[#7a1c24]">➕ إضافة كارت جديد</h4>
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
        <button type="button" onClick={save} disabled={busy} className="px-5 py-2.5 bg-[#7a1c24] hover:bg-[#5c1319] text-white rounded-xl font-black cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-60 text-xs"><Save size={14} /> {busy ? 'جاري الحفظ…' : 'حفظ الكروت'}</button>
        <button type="button" onClick={() => setCfg({ order: [], hidden: [], labels: {}, custom: [] })} className="px-4 py-2.5 border rounded-xl cursor-pointer hover:bg-gray-50 text-xs font-black inline-flex items-center gap-1.5 bg-white"><RotateCcw size={14} /> استرجاع الافتراضي</button>
        {msg && <span className="text-xs font-black">{msg}</span>}
      </div>
    </div>
  );
}
