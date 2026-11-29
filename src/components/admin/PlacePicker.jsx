import { useState } from 'react';
import { Plus, X, Settings2, Trash2 } from 'lucide-react';
import { useChurchPlaces, saveChurchPlaces, composePlace, parsePlace } from '../../lib/churchPlaces';

const inputCls = 'w-full p-2.5 border border-gray-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#7a1c24]/25 focus:border-[#7a1c24]/50';
const OTHER = '__other__';

// اختيار المكان: الكنيسة ← المذبح (من قايمة تديرها بنفسك) أو «مكان آخر» تكتبه
export default function PlacePicker({ value, onChange }) {
  const places = useChurchPlaces();
  const parsed = parsePlace(value, places);
  const [custom, setCustom] = useState(false);
  const [manage, setManage] = useState(false);
  const [newChurch, setNewChurch] = useState('');
  const [newAltar, setNewAltar] = useState({});
  const [msg, setMsg] = useState('');

  const isCustom = custom || (value && !parsed.church);
  const church = places.find((c) => c.name === parsed.church);

  const persist = async (next) => {
    const { error } = await saveChurchPlaces(next);
    setMsg(error ? `❌ تعذر الحفظ: ${error.message}` : '');
  };
  const addChurch = () => {
    const n = newChurch.trim();
    if (!n) return;
    if (places.some((c) => c.name === n)) { setMsg('❌ الكنيسة دي موجودة'); return; }
    persist([...places, { id: Math.random().toString(36).slice(2, 9), name: n, altars: [] }]);
    setNewChurch('');
  };
  const delChurch = (c) => { if (confirm(`مسح كنيسة "${c.name}" ومذابحها من القايمة؟ (المواعيد المسجّلة هتفضل زي ما هي)`)) persist(places.filter((x) => x.id !== c.id)); };
  const addAltar = (c) => {
    const a = (newAltar[c.id] || '').trim();
    if (!a) return;
    const parts = a.split(/[,،\n]/).map((x) => x.trim()).filter(Boolean);
    persist(places.map((x) => (x.id === c.id ? { ...x, altars: [...new Set([...x.altars, ...parts])] } : x)));
    setNewAltar({ ...newAltar, [c.id]: '' });
  };
  const delAltar = (c, a) => persist(places.map((x) => (x.id === c.id ? { ...x, altars: x.altars.filter((y) => y !== a) } : x)));

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        <select value={isCustom ? OTHER : parsed.church} onChange={(e) => {
          const v = e.target.value;
          if (v === OTHER) { setCustom(true); onChange(''); return; }
          setCustom(false); onChange(composePlace(v, ''));
        }} className={`${inputCls} flex-1 min-w-40`} required={!value}>
          <option value="">اختر الكنيسة…</option>
          {places.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
          <option value={OTHER}>✏️ مكان آخر (اكتبه)</option>
        </select>
        {!isCustom && church && (
          <select value={parsed.altar} onChange={(e) => onChange(composePlace(church.name, e.target.value))} className={`${inputCls} flex-1 min-w-40`}>
            <option value="">— من غير مذبح محدد —</option>
            {church.altars.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        )}
        <button type="button" onClick={() => setManage((m) => !m)} className="px-3 rounded-xl border bg-white text-[11px] font-black cursor-pointer inline-flex items-center gap-1" title="إدارة الكنايس والمذابح"><Settings2 size={14} /> الكنايس والمذابح</button>
      </div>
      {isCustom && <input required placeholder="اكتب المكان" className={inputCls} value={value || ''} onChange={(e) => onChange(e.target.value)} />}

      {manage && (
        <div className="rounded-2xl border border-[#7a1c24]/20 bg-[#fbfaf7] p-3 space-y-3">
          <p className="text-[11px] font-black text-[#7a1c24]">إدارة الكنايس والمذابح</p>
          {places.length === 0 && <p className="text-[11px] text-gray-500 font-bold">لسه مفيش كنايس. أضف أول كنيسة (مثال: الكنيسة الكبرى) وبعدها مذابحها.</p>}
          {places.map((c) => (
            <div key={c.id} className="bg-white rounded-xl border p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <strong className="text-[13px]">⛪ {c.name}</strong>
                <button type="button" onClick={() => delChurch(c)} className="p-1.5 rounded-lg bg-red-50 text-red-700 cursor-pointer" title="مسح الكنيسة"><Trash2 size={13} /></button>
              </div>
              <div className="flex flex-wrap gap-1">
                {c.altars.map((a) => (
                  <span key={a} className="inline-flex items-center gap-1 pl-1.5 pr-2.5 py-1 rounded-full text-[11px] font-black bg-amber-100 text-amber-950">
                    {a}<button type="button" onClick={() => delAltar(c, a)} className="w-4 h-4 rounded-full hover:bg-black/10 flex items-center justify-center cursor-pointer" aria-label="مسح"><X size={10} /></button>
                  </span>
                ))}
                {c.altars.length === 0 && <span className="text-[11px] text-gray-500 font-bold">لسه مفيش مذابح</span>}
              </div>
              <div className="flex gap-1.5">
                <input value={newAltar[c.id] || ''} onChange={(e) => setNewAltar({ ...newAltar, [c.id]: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addAltar(c); } }} placeholder="اسم مذبح (أو أكتر بفاصلة) ثم Enter" className={inputCls} />
                <button type="button" onClick={() => addAltar(c)} className="px-3 rounded-xl bg-[#7a1c24] text-white cursor-pointer"><Plus size={15} /></button>
              </div>
            </div>
          ))}
          <div className="flex gap-1.5">
            <input value={newChurch} onChange={(e) => setNewChurch(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addChurch(); } }} placeholder="كنيسة جديدة (مثال: كنيسة أبو سيفين)" className={inputCls} />
            <button type="button" onClick={addChurch} className="px-4 rounded-xl bg-emerald-700 text-white font-black text-[12px] cursor-pointer inline-flex items-center gap-1"><Plus size={14} /> كنيسة</button>
          </div>
          {msg && <p className="text-[11px] font-black text-red-700">{msg}</p>}
        </div>
      )}
    </div>
  );
}
