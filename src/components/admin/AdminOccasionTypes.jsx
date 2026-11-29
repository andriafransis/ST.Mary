import { useEffect, useState } from 'react';
import { Plus, Trash2, ArrowUp, ArrowDown, Save, RotateCcw, Pencil, Check, X } from 'lucide-react';
import { DEFAULT_OCCASION_TYPES, FIXED_SCHEDULE_TYPES, loadOccasionTypes, saveOccasionTypes } from '../../lib/occasionTypes';

export default function AdminOccasionTypes() {
  const [list, setList] = useState([]);
  const [newName, setNewName] = useState('');
  const [editIdx, setEditIdx] = useState(null);
  const [editVal, setEditVal] = useState('');
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    loadOccasionTypes().then((l) => setList(l));
  }, []);

  const update = (next) => { setList(next); setDirty(true); setMsg(''); };

  const add = () => {
    const v = newName.trim();
    if (!v) return;
    if (list.includes(v)) return setMsg('النوع ده موجود بالفعل.');
    update([...list, v]);
    setNewName('');
  };
  const remove = (i) => {
    if (!confirm(`مسح "${list[i]}" من القائمة؟ (المناسبات المسجّلة بيه قبل كده هتفضل زي ما هي)`)) return;
    update(list.filter((_, k) => k !== i));
  };
  const move = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= list.length) return;
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    update(next);
  };
  const commitEdit = () => {
    const v = editVal.trim();
    if (!v) return setEditIdx(null);
    if (list.some((x, k) => x === v && k !== editIdx)) return setMsg('الاسم ده موجود بالفعل.');
    update(list.map((x, k) => (k === editIdx ? v : x)));
    setEditIdx(null);
  };

  const save = async () => {
    setSaving(true);
    const { error } = await saveOccasionTypes(list);
    setSaving(false);
    if (error) return alert('تعذر الحفظ: ' + error.message);
    setDirty(false);
    setMsg('تم الحفظ ✅ — القائمة الجديدة ظهرت في الدعوات وجدول الكاهن.');
  };

  return (
    <div className="space-y-3 text-xs md:text-sm" dir="rtl">
      <div className="bg-white p-4 rounded-3xl border shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-black text-[#7a1c24]">🕯️ أنواع المناسبات والصلوات</h3>
            <p className="text-xs text-gray-500 mt-0.5">اللي هنا بيظهر كقائمة اختيار في دعوات الكاهن وجدوله الخاص (صلاة قنديل، طشت، معمودية، ثالث...). ضيف وعدّل وامسح بحرية.</p>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => { if (confirm('الرجوع للقائمة الافتراضية؟')) update([...DEFAULT_OCCASION_TYPES]); }} className="px-3 py-2 bg-gray-100 rounded-xl font-bold flex items-center gap-1 cursor-pointer"><RotateCcw size={13} /> الافتراضي</button>
            <button type="button" onClick={save} disabled={saving || !dirty} className={`px-4 py-2 rounded-xl font-black flex items-center gap-1 cursor-pointer ${dirty ? 'bg-[#7a1c24] text-white' : 'bg-gray-200 text-gray-500'}`}>
              <Save size={14} /> {saving ? 'جاري الحفظ...' : 'حفظ'}
            </button>
          </div>
        </div>

        <div className="flex gap-2">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }}
            placeholder="اكتب نوع جديد... مثال: صلاة قنديل 🕯️ (تقدر تضيف إيموجي)"
            className="flex-1 p-2.5 border rounded-xl bg-[#fbfaf7] outline-none focus:border-[#7a1c24]"
          />
          <button type="button" onClick={add} className="px-4 py-2.5 bg-emerald-700 text-white rounded-xl font-black flex items-center gap-1 cursor-pointer"><Plus size={15} /> إضافة</button>
        </div>
        {msg && <p className="text-[12px] font-bold text-amber-800">{msg}</p>}

        <div className="grid gap-2">
          {list.map((t, i) => (
            <div key={t} className="flex items-center gap-2 p-2.5 bg-[#fbfaf7] border rounded-2xl">
              <span className="w-6 text-center text-gray-400 font-black">{i + 1}</span>
              {editIdx === i ? (
                <>
                  <input autoFocus value={editVal} onChange={(e) => setEditVal(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') commitEdit(); if (e.key === 'Escape') setEditIdx(null); }} className="flex-1 p-2 border rounded-xl bg-white" />
                  <button type="button" onClick={commitEdit} className="p-2 bg-emerald-100 text-emerald-800 rounded-lg cursor-pointer"><Check size={14} /></button>
                  <button type="button" onClick={() => setEditIdx(null)} className="p-2 bg-gray-100 rounded-lg cursor-pointer"><X size={14} /></button>
                </>
              ) : (
                <>
                  <span className="flex-1 font-black text-gray-900">{t}</span>
                  <button type="button" onClick={() => move(i, -1)} className="p-1.5 bg-white border rounded-lg cursor-pointer" title="فوق"><ArrowUp size={13} /></button>
                  <button type="button" onClick={() => move(i, 1)} className="p-1.5 bg-white border rounded-lg cursor-pointer" title="تحت"><ArrowDown size={13} /></button>
                  <button type="button" onClick={() => { setEditIdx(i); setEditVal(t); }} className="p-1.5 bg-amber-50 text-amber-900 border border-amber-200 rounded-lg cursor-pointer" title="تعديل الاسم"><Pencil size={13} /></button>
                  <button type="button" onClick={() => remove(i)} className="p-1.5 bg-red-50 text-red-700 border border-red-200 rounded-lg cursor-pointer" title="مسح"><Trash2 size={13} /></button>
                </>
              )}
            </div>
          ))}
          {list.length === 0 && <p className="text-center text-gray-400 py-4 font-bold">القائمة فاضية — ضيف أول نوع.</p>}
        </div>

        <p className="text-[11px] text-gray-500">
          ملحوظة: في جدول الكاهن الخاص بيتضاف دايمًا نوعين ثابتين ({FIXED_SCHEDULE_TYPES.join(' و ')}) لأن ليهم شاشات خاصة (أتوبيسات ومؤتمرات).
        </p>
      </div>
    </div>
  );
}
