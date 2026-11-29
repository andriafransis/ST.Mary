import { useEffect, useRef, useState } from 'react';
import { Plus, X, Trash2, Edit3, Check, Layers, BookOpen, Clock, Users, Tag } from 'lucide-react';
import { normalizeGroupStages } from '../ServiceGroupFeed';
import { splitList } from '../../utils/churchHierarchy';
import { useServiceTypes, saveServiceTypes } from '../../lib/serviceTypes';

const DAYS = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];
const GENDERS = [
  { v: 'عام (الكل: ذكور وإناث)', l: '👥 الكل' },
  { v: 'ذكور / بنين فقط', l: '♂️ بنين' },
  { v: 'إناث / بنات فقط', l: '♀️ بنات' },
  { v: 'مقسمة (بنين / بنات)', l: '⚖️ مقسّمة' }
];
const SPLIT_GENDER = 'مقسمة (بنين / بنات)';
const SFX = { boys: ' (بنين)', girls: ' (بنات)' };
const stripSfx = (s) => String(s).replace(/\s*\((بنين|بنات)\)\s*$/, '').trim();
// السنوات بتتخزن بلاحقة الدفعة: "أولى إعدادي (بنين)" — فكل دفعة بتظهر وتتصنّف لوحدها في كل الشاشات
export const splitStages = (list) => {
  const out = { boys: [], girls: [], common: [] };
  list.forEach((s) => {
    if (s.endsWith(SFX.boys)) out.boys.push(stripSfx(s));
    else if (s.endsWith(SFX.girls)) out.girls.push(stripSfx(s));
    else out.common.push(s);
  });
  return out;
};
export const joinStages = ({ boys, girls, common }) => [
  ...common,
  ...[...new Set(boys.map(stripSfx))].map((s) => s + SFX.boys),
  ...[...new Set(girls.map(stripSfx))].map((s) => s + SFX.girls)
];
const ICONS = ['🏫', '📖', '📚', '✝️', '⛪', '🕊️', '🎶', '🧸', '🎓', '👨‍👩‍👧', '🏕️', '🙏'];

const inputCls = 'w-full p-2.5 border border-gray-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#7a1c24]/25 focus:border-[#7a1c24]/50';
const labelCls = 'block text-[11px] font-black text-gray-600 mb-1';

function Section({ icon, title, hint, children }) {
  return (
    <section className="bg-white rounded-2xl border border-gray-200 p-3.5 space-y-2.5">
      <div className="flex items-center gap-1.5">
        <span className="w-7 h-7 rounded-lg bg-[#7a1c24]/10 text-[#7a1c24] flex items-center justify-center">{icon}</span>
        <div>
          <h4 className="text-[13px] font-black text-gray-900 leading-tight">{title}</h4>
          {hint && <p className="text-[10px] font-bold text-gray-500">{hint}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function Chip({ children, onRemove, tone = 'amber' }) {
  const tones = {
    amber: 'bg-amber-100 text-amber-950',
    wine: 'bg-[#7a1c24]/10 text-[#7a1c24]',
    emerald: 'bg-emerald-100 text-emerald-950'
  };
  return (
    <span className={`inline-flex items-center gap-1 pl-1.5 pr-2.5 py-1 rounded-full text-[11px] font-black ${tones[tone]}`}>
      {children}
      {onRemove && (
        <button type="button" onClick={onRemove} className="w-4 h-4 rounded-full hover:bg-black/10 flex items-center justify-center cursor-pointer" aria-label="مسح">
          <X size={10} />
        </button>
      )}
    </span>
  );
}

// ───────── إدارة أنواع الخدمات (إضافة / مسح) ─────────
export function TypePicker({ value, onChange, useTypes = useServiceTypes, saveTypes = saveServiceTypes, emptyHint }) {
  const types = useTypes();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const persist = async (next) => {
    setBusy(true);
    const { error } = await saveTypes(next);
    setBusy(false);
    if (error) setErr('تعذر الحفظ: ' + error.message);
    else setErr('');
    return !error;
  };

  const addType = async () => {
    const v = name.trim();
    if (!v) return;
    if (types.includes(v)) { setErr('النوع ده موجود بالفعل.'); return; }
    if (await persist([...types, v])) {
      onChange(v);
      setName('');
      setAdding(false);
    }
  };

  const removeType = async (t) => {
    if (!confirm(`مسح نوع "${t}" من القائمة؟ (الخدمات المسجّلة بيه هتفضل زي ما هي)`)) return;
    if (await persist(types.filter((x) => x !== t)) && value === t) onChange('');
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {types.map((t) => {
          const on = value === t;
          return (
            <span key={t} className={`inline-flex items-center rounded-full border text-[12px] font-black overflow-hidden ${on ? 'bg-[#7a1c24] text-white border-[#7a1c24]' : 'bg-white text-gray-800 border-gray-300'}`}>
              <button type="button" onClick={() => onChange(on ? '' : t)} className="px-3 py-1.5 cursor-pointer">{t}</button>
              <button type="button" onClick={() => removeType(t)} className={`px-1.5 py-1.5 cursor-pointer ${on ? 'hover:bg-white/20' : 'hover:bg-red-50 text-red-700'}`} title="مسح النوع من القائمة">
                <X size={11} />
              </button>
            </span>
          );
        })}
        {!adding && (
          <button type="button" onClick={() => setAdding(true)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border-2 border-dashed border-[#7a1c24]/40 text-[#7a1c24] text-[12px] font-black cursor-pointer hover:bg-[#7a1c24]/5">
            <Plus size={12} /> نوع جديد
          </button>
        )}
      </div>
      {types.length === 0 && !adding && (
        <p className="text-[11px] text-gray-500 font-bold">{emptyHint || 'لسه مفيش أنواع. اضغط "نوع جديد" وأضف اللي تحبه (مثال: مدارس أحد، دراسة كتاب، خدمة عامة…).'}</p>
      )}
      {adding && (
        <div className="flex gap-1.5">
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addType(); } if (e.key === 'Escape') setAdding(false); }} placeholder="اسم النوع الجديد…" className={inputCls} />
          <button type="button" disabled={busy} onClick={addType} className="px-4 rounded-xl bg-emerald-700 text-white font-black cursor-pointer disabled:opacity-50"><Check size={15} /></button>
          <button type="button" onClick={() => { setAdding(false); setName(''); }} className="px-3 rounded-xl border bg-white cursor-pointer"><X size={15} /></button>
        </div>
      )}
      {err && <p className="text-[11px] text-red-700 font-black">{err}</p>}
    </div>
  );
}

// ───────── إدخال "شرائح" (سنوات / خدام) ─────────
function TagInput({ items, onChange, placeholder, tone }) {
  const [val, setVal] = useState('');
  const add = () => {
    const parts = val.split(/[,،\n]/).map((s) => s.trim()).filter(Boolean);
    if (!parts.length) return;
    onChange([...new Set([...items, ...parts])]);
    setVal('');
  };
  return (
    <div className="space-y-1.5">
      <div className="flex gap-1.5">
        <input value={val} onChange={(e) => setVal(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} placeholder={placeholder} className={inputCls} />
        <button type="button" onClick={add} className="px-4 rounded-xl bg-[#7a1c24] text-white font-black cursor-pointer shrink-0"><Plus size={15} /></button>
      </div>
      {items.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {items.map((it, i) => <Chip key={it + i} tone={tone} onRemove={() => onChange(items.filter((_, k) => k !== i))}>{it}</Chip>)}
        </div>
      )}
    </div>
  );
}

// ميعاد (أيام + من/إلى) — بيتكرر للبنين والبنات لو الخدمة مقسّمة
function ScheduleFields({ value, onChange }) {
  const days = String(value.service_day || '').split(/[،,]/).map((x) => x.trim()).filter(Boolean);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1">
        {DAYS.map((d) => {
          const on = days.includes(d);
          return (
            <button key={d} type="button" onClick={() => onChange({ ...value, service_day: (on ? days.filter((x) => x !== d) : [...days, d]).join('، ') })} className={`px-3 py-1.5 rounded-full text-[12px] font-black border cursor-pointer ${on ? 'bg-[#7a1c24] text-white border-[#7a1c24]' : 'bg-white text-gray-700 border-gray-300'}`}>{d}</button>
          );
        })}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div><label className={labelCls}>من الساعة</label><input type="time" value={value.start_time || ''} onChange={(e) => onChange({ ...value, start_time: e.target.value })} className={inputCls} /></div>
        <div><label className={labelCls}>إلى الساعة</label><input type="time" value={value.end_time || ''} onChange={(e) => onChange({ ...value, end_time: e.target.value })} className={inputCls} /></div>
      </div>
    </div>
  );
}

// المسؤولين: أمين + مساعد (اختياري) + خدام — بيتكرر لكل دفعة لو الخدمة مقسّمة
function ResponsibleFields({ value, onChange, servantsList = [], showVice = false }) {
  const servants = splitList(value.servants_names);
  return (
    <div className="space-y-2.5">
      <div>
        <label className={labelCls}>⭐ أمين الخدمة</label>
        <div className="flex gap-1.5">
          <select value="" onChange={(e) => { if (e.target.value) onChange({ ...value, head_servant_name: e.target.value }); }} className="p-2.5 border border-gray-200 rounded-xl bg-gray-50 max-w-40 text-[12px]">
            <option value="">اختر…</option>
            {servantsList.map((sv) => <option key={sv.id} value={sv.full_name}>{sv.full_name}</option>)}
          </select>
          <input value={value.head_servant_name || ''} onChange={(e) => onChange({ ...value, head_servant_name: e.target.value })} placeholder="اسم الأمين" className={inputCls} />
        </div>
      </div>
      {showVice && (
        <div>
          <label className={labelCls}>🤝 مساعد الأمين</label>
          <div className="flex gap-1.5">
            <select value="" onChange={(e) => { if (e.target.value) onChange({ ...value, vice_head_name: e.target.value }); }} className="p-2.5 border border-gray-200 rounded-xl bg-gray-50 max-w-40 text-[12px]">
              <option value="">اختر…</option>
              {servantsList.map((sv) => <option key={sv.id} value={sv.full_name}>{sv.full_name}</option>)}
            </select>
            <input value={value.vice_head_name || ''} onChange={(e) => onChange({ ...value, vice_head_name: e.target.value })} placeholder="اسم المساعد" className={inputCls} />
          </div>
        </div>
      )}
      <div>
        <label className={labelCls}>👥 الخدام</label>
        <div className="flex gap-1.5">
          <select value="" onChange={(e) => { const v = e.target.value; if (v && !servants.includes(v)) onChange({ ...value, servants_names: [...servants, v].join(', ') }); }} className="p-2.5 border border-gray-200 rounded-xl bg-gray-50 max-w-40 text-[12px]">
            <option value="">+ خادم…</option>
            {servantsList.map((sv) => <option key={sv.id} value={sv.full_name}>{sv.full_name}</option>)}
          </select>
          <div className="flex-1"><TagInput items={servants} onChange={(arr) => onChange({ ...value, servants_names: arr.join(', ') })} placeholder="اكتب اسم خادم واضغط +" tone="amber" /></div>
        </div>
      </div>
    </div>
  );
}

// نص مختصر للميعاد (بيتخزن في service_day عشان أي شاشة قديمة تعرضه)
export const scheduleText = (s = {}) => [s.service_day, s.start_time && s.end_time ? `${s.start_time}–${s.end_time}` : s.start_time].filter(Boolean).join(' ');
export const cohortScheduleSummary = (cs = {}) => [
  scheduleText(cs.boys) && `♂️ بنين: ${scheduleText(cs.boys)}`,
  scheduleText(cs.girls) && `♀️ بنات: ${scheduleText(cs.girls)}`
].filter(Boolean).join(' • ');

// ───────── ① فورم الخدمة / الاجتماع ─────────
export function ServiceGroupForm({ form, setForm, editing, onSubmit, onCancel, servantsList = [], saving }) {
  const [cohortTab, setCohortTab] = useState('boys');
  const isSplit = Boolean(form.has_classes) && form.gender_target === SPLIT_GENDER;
  const stages = normalizeGroupStages(form.stagesText);
  const set = (patch) => setForm({ ...form, ...patch });

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <Section icon={<Tag size={14} />} title="نوع الخدمة واسمها" hint="النوع بتضيفه بنفسك وبيتحفظ في الداتابيز">
        <TypePicker value={form.service_type || ''} onChange={(v) => set({ service_type: v })} />
        <div className="grid grid-cols-[1fr_auto] gap-2">
          <div>
            <label className={labelCls}>اسم الخدمة / الاجتماع *</label>
            <input required value={form.group_name} onChange={(e) => set({ group_name: e.target.value })} placeholder="مثال: حضانة / ابتدائي / شعب عام" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>الترتيب</label>
            <input type="number" min="1" value={form.sort_order} onChange={(e) => set({ sort_order: e.target.value })} className={`${inputCls} w-20 text-center`} />
          </div>
        </div>
        <div>
          <label className={labelCls}>الأيقونة</label>
          <div className="flex flex-wrap items-center gap-1">
            {ICONS.map((ic) => (
              <button key={ic} type="button" onClick={() => set({ icon: ic })} className={`w-9 h-9 rounded-xl text-lg cursor-pointer border ${form.icon === ic ? 'border-[#7a1c24] bg-[#7a1c24]/10' : 'border-gray-200 bg-white hover:bg-gray-50'}`}>{ic}</button>
            ))}
            <input value={form.icon} onChange={(e) => set({ icon: e.target.value })} className="w-14 h-9 text-center border border-gray-200 rounded-xl" aria-label="أيقونة مخصصة" />
          </div>
        </div>
        <div className="grid sm:grid-cols-2 gap-2">
          <div>
            <label className={labelCls}>الهيكل</label>
            <div className="grid grid-cols-2 rounded-xl border border-gray-200 overflow-hidden text-[12px] font-black">
              <button type="button" onClick={() => set({ has_classes: true, icon: form.icon || '🏫' })} className={`py-2.5 cursor-pointer ${form.has_classes ? 'bg-[#7a1c24] text-white' : 'bg-white text-gray-700'}`}>📚 له سنوات وفصول</button>
              <button type="button" onClick={() => set({ has_classes: false, gender_target: 'عام (الكل: ذكور وإناث)' })} className={`py-2.5 cursor-pointer ${!form.has_classes ? 'bg-[#7a1c24] text-white' : 'bg-white text-gray-700'}`}>🕊️ اجتماع واحد</button>
            </div>
          </div>
          <div>
            <label className={labelCls}>المخدومين</label>
            <div className="grid grid-cols-4 rounded-xl border border-gray-200 overflow-hidden text-[11px] font-black">
              {GENDERS.map((g) => (
                <button key={g.v} type="button" onClick={() => set({ gender_target: g.v })} className={`py-2.5 cursor-pointer ${form.gender_target === g.v ? 'bg-[#7a1c24] text-white' : 'bg-white text-gray-700'}`}>{g.l}</button>
              ))}
            </div>
          </div>
        </div>
      </Section>

      {isSplit && (() => {
        const co = splitStages(stages);
        const setCo = (patch) => set({ stagesText: joinStages({ ...co, ...patch }).join(', ') });
        const cs = form.cohort_schedules || {};
        const cur = cohortTab;
        const dat = cs[cur] || {};
        const setDat = (v) => set({ cohort_schedules: { ...cs, [cur]: v } });
        const other = cur === 'boys' ? 'girls' : 'boys';
        const isBoys = cur === 'boys';
        return (
          <Section icon={<Layers size={14} />} title="دفعات الخدمة: بنين وبنات" hint="كل دفعة ليها سنواتها وميعادها وأمينها وخدامها لوحدها — اختار الدفعة من التابات">
            <div className="grid grid-cols-2 rounded-xl border border-gray-200 overflow-hidden text-[13px] font-black" role="tablist">
              {[{ k: 'boys', l: '♂️ دفعة البنين' }, { k: 'girls', l: '♀️ دفعة البنات' }].map((t) => (
                <button key={t.k} type="button" role="tab" aria-selected={cur === t.k} onClick={() => setCohortTab(t.k)} className={`py-3 cursor-pointer ${cur === t.k ? (t.k === 'boys' ? 'bg-sky-700 text-white' : 'bg-pink-700 text-white') : 'bg-white text-gray-700'}`}>{t.l}</button>
              ))}
            </div>
            <div className={`rounded-2xl border p-3 space-y-4 ${isBoys ? 'border-sky-200 bg-sky-50/40' : 'border-pink-200 bg-pink-50/40'}`}>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className={`${labelCls} mb-0`}>📚 سنوات {isBoys ? 'البنين' : 'البنات'}</label>
                  {co[other].length > 0 && co[cur].length === 0 && (
                    <button type="button" onClick={() => setCo({ [cur]: [...co[other]] })} className="px-2.5 py-1 rounded-lg bg-white border border-gray-300 text-gray-800 text-[11px] font-black cursor-pointer">⧉ نفس سنوات {isBoys ? 'البنات' : 'البنين'}</button>
                  )}
                </div>
                <TagInput items={co[cur]} onChange={(arr) => setCo({ [cur]: arr })} placeholder="مثال: أولى إعدادي" tone="wine" />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className={`${labelCls} mb-0`}>⏰ ميعاد {isBoys ? 'البنين' : 'البنات'}</label>
                  {scheduleText(cs[other]) && !scheduleText(dat) && (
                    <button type="button" onClick={() => setDat({ ...dat, service_day: cs[other].service_day, start_time: cs[other].start_time, end_time: cs[other].end_time })} className="px-2.5 py-1 rounded-lg bg-white border border-gray-300 text-gray-800 text-[11px] font-black cursor-pointer">⧉ نفس ميعاد {isBoys ? 'البنات' : 'البنين'}</button>
                  )}
                </div>
                <ScheduleFields value={dat} onChange={(v) => setDat({ ...dat, service_day: v.service_day, start_time: v.start_time, end_time: v.end_time })} />
              </div>

              <div className="space-y-1.5">
                <label className={labelCls}>👤 مسؤولي {isBoys ? 'البنين' : 'البنات'}</label>
                <ResponsibleFields value={dat} onChange={setDat} servantsList={servantsList} showVice />
              </div>
            </div>

            <div className="rounded-xl border border-gray-200 p-2.5 space-y-1.5">
              <label className={labelCls}>سنوات مشتركة للدفعتين (اختياري)</label>
              <TagInput items={co.common} onChange={(arr) => setCo({ common: arr })} placeholder="مثال: ثانوي عام" tone="amber" />
            </div>
            <p className="text-[10px] font-bold text-gray-500">السنوات هتظهر باسم الدفعة، مثلًا «أولى إعدادي (بنين)» و«أولى إعدادي (بنات)».</p>
          </Section>
        );
      })()}

      {form.has_classes && form.gender_target !== SPLIT_GENDER && (
        <Section icon={<Layers size={14} />} title="السنوات / المراحل" hint="اكتب السنة واضغط Enter — تقدر تكتب كذا سنة مفصولة بفاصلة. (لو الخدمة بنين وبنات منفصلين اختار «⚖️ مقسّمة» من فوق)">
          <TagInput items={stages} onChange={(arr) => set({ stagesText: arr.join(', ') })} placeholder="مثال: أولى ابتدائي" tone="wine" />
        </Section>
      )}

      {!isSplit && (
        <Section icon={<Clock size={14} />} title="المواعيد">
          <ScheduleFields value={form} onChange={(v) => set({ service_day: v.service_day, start_time: v.start_time, end_time: v.end_time })} />
        </Section>
      )}

      {!isSplit && (
        <Section icon={<Users size={14} />} title="المسؤولين" hint="اختيار من الخدام أو كتابة اسم">
          <ResponsibleFields value={form} onChange={(v) => set({ head_servant_name: v.head_servant_name, servants_names: v.servants_names })} servantsList={servantsList} />
        </Section>
      )}

      <div className="sticky bottom-2 z-10 flex gap-2 bg-white/90 backdrop-blur rounded-2xl border border-gray-200 p-2 shadow-lg">
        <button type="submit" disabled={saving} className="flex-1 py-3 bg-[#7a1c24] text-white rounded-xl font-black cursor-pointer disabled:opacity-60">
          {saving ? 'جاري الحفظ…' : editing ? '💾 حفظ التعديل' : '➕ حفظ الخدمة'}
        </button>
        {editing && <button type="button" onClick={onCancel} className="px-5 border rounded-xl bg-white font-black cursor-pointer">إلغاء</button>}
      </div>
    </form>
  );
}

// ───────── ② فورم الفصول (إضافة عدة فصول مرة واحدة) ─────────
export function ClassesForm({
  groupsWithClasses, srvForm, setSrvForm, editingSrvId, years, priestsList = [],
  classesHere = [], priestName, onSubmitMany, onCancelEdit, onEditClass, onDeleteClass,
  canEdit = true, canDelete = true
}) {
  const [bulk, setBulk] = useState('');
  const taRef = useRef(null);
  const set = (patch) => setSrvForm({ ...srvForm, ...patch });
  const service = srvForm.stage_name || groupsWithClasses[0]?.group_name || '';
  const names = bulk.split('\n').map((s) => s.trim()).filter(Boolean);

  useEffect(() => { if (editingSrvId) setBulk(''); }, [editingSrvId]);

  const submit = (e) => {
    e.preventDefault();
    if (editingSrvId) return onSubmitMany([String(srvForm.class_name || '').trim()].filter(Boolean));
    onSubmitMany(names).then?.((ok) => { if (ok !== false) { setBulk(''); taRef.current?.focus(); } });
  };

  if (groupsWithClasses.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-dashed border-gray-300 p-6 text-center text-[12px] font-bold text-gray-500">
        <BookOpen size={22} className="mx-auto mb-1.5 text-gray-400" />
        أضف أولًا خدمة "لها سنوات وفصول" من الفورم اللي جنبها، وبعدها تقدر تضيف فصولها من هنا.
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <Section icon={<BookOpen size={14} />} title={editingSrvId ? 'تعديل الفصل' : 'إضافة فصول'} hint="اختار الخدمة والسنة ثم اكتب كل فصل في سطر">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className={labelCls}>الخدمة *</label>
            <select required value={service} onChange={(e) => set({ stage_name: e.target.value, academic_year: '' })} className={inputCls}>
              {groupsWithClasses.map((g, i) => <option key={g.id || i} value={g.group_name}>{g.icon || '🏫'} {g.group_name}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>السنة / المرحلة</label>
            <select value={srvForm.academic_year || ''} onChange={(e) => {
              const y = e.target.value;
              const g = y.endsWith(SFX.boys) ? 'بنين' : y.endsWith(SFX.girls) ? 'بنات' : null;
              set(g ? { academic_year: y, class_gender: g } : { academic_year: y });
            }} className={inputCls}>
              <option value="">بدون سنة محددة</option>
              {years.map((y, i) => <option key={i} value={y}>{y}</option>)}
            </select>
          </div>
        </div>

        {editingSrvId ? (
          <div>
            <label className={labelCls}>اسم الفصل *</label>
            <input required value={srvForm.class_name} onChange={(e) => set({ class_name: e.target.value })} className={inputCls} />
          </div>
        ) : (
          <div>
            <label className={labelCls}>أسماء الفصول (كل فصل في سطر) *</label>
            <textarea ref={taRef} rows={4} value={bulk} onChange={(e) => setBulk(e.target.value)} placeholder={'فصل مارمينا\nفصل مارجرجس\nفصل الأنبا أنطونيوس'} className={`${inputCls} resize-y font-bold`} />
            {names.length > 1 && <p className="text-[10px] text-emerald-800 font-black mt-0.5">هيتضاف {names.length} فصول مرة واحدة</p>}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className={labelCls}>✝ الأب الكاهن</label>
            <select value={srvForm.priest_id || ''} onChange={(e) => set({ priest_id: e.target.value })} className={inputCls}>
              <option value="">بدون</option>
              {priestsList.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>النوع</label>
            <div className="grid grid-cols-3 rounded-xl border border-gray-200 overflow-hidden text-[12px] font-black">
              {['عام', 'بنين', 'بنات'].map((g) => (
                <button key={g} type="button" onClick={() => set({ class_gender: g })} className={`py-2.5 cursor-pointer ${(srvForm.class_gender || 'عام') === g ? 'bg-[#7a1c24] text-white' : 'bg-white text-gray-700'}`}>{g}</button>
              ))}
            </div>
          </div>
          <div><label className={labelCls}>أمين الفصل</label><input value={srvForm.head_servant_name || ''} onChange={(e) => set({ head_servant_name: e.target.value })} className={inputCls} /></div>
          <div><label className={labelCls}>مساعد / خدام</label><input value={srvForm.vice_head_name || ''} onChange={(e) => set({ vice_head_name: e.target.value })} className={inputCls} /></div>
        </div>
        <div><label className={labelCls}>ميعاد وقاعة الفصل</label><input value={srvForm.meeting_time || ''} onChange={(e) => set({ meeting_time: e.target.value })} placeholder="مثال: الجمعة 10 ص — قاعة 2" className={inputCls} /></div>

        <div className="flex gap-2">
          <button type="submit" className="flex-1 py-3 bg-[#7a1c24] text-white rounded-xl font-black cursor-pointer">
            {editingSrvId ? '💾 حفظ التعديل' : names.length > 1 ? `➕ حفظ ${names.length} فصول` : '➕ حفظ الفصل'}
          </button>
          {editingSrvId && <button type="button" onClick={onCancelEdit} className="px-5 border rounded-xl bg-white font-black cursor-pointer">إلغاء</button>}
        </div>
      </Section>

      <Section icon={<Layers size={14} />} title={`الفصول المضافة (${classesHere.length})`} hint={srvForm.academic_year ? `${service} ← ${srvForm.academic_year}` : service}>
        {classesHere.length === 0 ? (
          <p className="text-[11px] font-bold text-gray-500">لسه مفيش فصول هنا.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {classesHere.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-2 py-1.5">
                <div className="min-w-0">
                  <p className="text-[12px] font-black text-gray-900 truncate">{c.class_name}</p>
                  <p className="text-[10px] font-bold text-gray-500 truncate">{[priestName(c.priest_id), c.meeting_time].filter(Boolean).join(' • ')}</p>
                </div>
                <div className="flex gap-1 shrink-0">
                  {canEdit && <button type="button" onClick={() => onEditClass(c)} className="p-1.5 rounded-lg bg-gray-100 hover:bg-amber-100 cursor-pointer" title="تعديل"><Edit3 size={13} /></button>}
                  {canDelete && <button type="button" onClick={() => onDeleteClass(c)} className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 cursor-pointer" title="مسح"><Trash2 size={13} /></button>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </form>
  );
}

// ───────── قائمة الخدمات المضافة (تعديل / مسح سريع) ─────────
export function ServicesQuickList({ groups, services, onEdit, onDelete, onPickForClasses, canEdit = true, canDelete = true }) {
  if (!groups.length) return null;
  return (
    <Section icon={<Layers size={14} />} title={`الخدمات المضافة (${groups.length})`} hint="تعديل أو مسح أي خدمة من هنا">
      <ul className="grid md:grid-cols-2 gap-2">
        {groups.map((g, i) => {
          const stages = normalizeGroupStages(g.stages);
          const count = services.filter((s) => s.stage_name === g.group_name || stages.includes(s.stage_name)).length;
          return (
            <li key={g.id || i} className="flex items-center gap-2 p-2.5 rounded-xl border border-gray-200 bg-gray-50/60">
              <span className="text-xl">{g.icon || '🏫'}</span>
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-black text-gray-900 truncate">{g.group_name}</p>
                <p className="text-[10px] font-bold text-gray-500 truncate">
                  {[g.service_type, g.has_classes !== false ? `${stages.length} سنوات • ${count} فصول` : 'اجتماع واحد'].filter(Boolean).join(' • ')}
                </p>
              </div>
              {g.has_classes !== false && <button type="button" onClick={() => onPickForClasses(g)} className="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-900 text-[11px] font-black cursor-pointer">+ فصل</button>}
              {canEdit && <button type="button" onClick={() => onEdit(g, i)} className="p-1.5 rounded-lg bg-white border hover:bg-amber-100 cursor-pointer" title="تعديل"><Edit3 size={13} /></button>}
              {canDelete && <button type="button" onClick={() => onDelete(g)} className="p-1.5 rounded-lg bg-white border text-red-700 hover:bg-red-50 cursor-pointer" title="مسح"><Trash2 size={13} /></button>}
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
