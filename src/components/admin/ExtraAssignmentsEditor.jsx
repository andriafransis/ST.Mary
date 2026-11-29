import { Plus, Trash2 } from 'lucide-react';

export const EXTRA_ROLE_OPTIONS = [
  { value: 'member', label: 'مخدوم' },
  { value: 'servant', label: 'خادم' },
  { value: 'vice', label: 'مساعد أمين خدمة' },
  { value: 'head', label: 'أمين خدمة' },
  { value: 'priest', label: 'كاهن' },
  { value: 'guardian', label: 'ولي أمر' },
  { value: 'worker', label: 'عامل (كنيسة)' },
];

// أدوار إضافية للشخص في خدمات تانية (غير خدمته الأساسية). كل صف = خدمة + فصل (اختياري) + دور الشخص فيها.
// بتتخزن في permissions.extra_assignments، والتريجر في الداتا بيز بيحوّلها لصفوف في service_assignments.
export default function ExtraAssignmentsEditor({ value, onChange, groups = [], services = [], getClasses }) {
  const rows = Array.isArray(value) ? value : [];
  const groupNames = groups.map((g) => g.group_name).filter(Boolean);
  const set = (i, patch) => onChange(rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  const add = () => onChange([...rows, { group_name: '', class_name: '', role: 'member' }]);
  const del = (i) => onChange(rows.filter((_, idx) => idx !== i));

  return (
    <details className="bg-indigo-50/50 border border-indigo-200 rounded-2xl p-3" open={rows.length > 0}>
      <summary className="cursor-pointer font-black text-indigo-900 text-[12px]">
        🧩 أدوار إضافية في خدمات تانية (اختياري) {rows.length > 0 && <span className="text-[10px] text-indigo-600">({rows.length})</span>}
      </summary>
      <div className="mt-2 space-y-2">
        <p className="text-[10px] text-gray-600 font-bold leading-5">
          لو الشخص ليه دور في خدمة غير خدمته الأساسية (مثلًا خادم في اجتماع ومخدوم في اجتماع تاني)، ضيفه هنا بدوره في كل خدمة.
          ولي الأمر بيتربط تلقائيًا بفصول أبنائه.
        </p>
        {rows.map((r, i) => {
          const classes = r.group_name && getClasses ? getClasses(r.group_name, groups, services) : [];
          return (
            <div key={i} className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_1fr_auto] gap-1.5 bg-white p-2 rounded-xl border">
              <select className="p-2 border rounded-lg bg-white text-[11px]" value={r.group_name || ''} onChange={(e) => set(i, { group_name: e.target.value, class_name: '' })}>
                <option value="">-- الخدمة --</option>
                {groupNames.map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
              <select className="p-2 border rounded-lg bg-white text-[11px]" value={r.class_name || ''} onChange={(e) => set(i, { class_name: e.target.value })} disabled={!classes.length}>
                <option value="">{classes.length ? '-- الفصل (اختياري) --' : 'من غير فصل'}</option>
                {classes.map((c) => <option key={c.id || c.value} value={c.value}>{c.yearName ? `${c.yearName} ← ${c.label}` : c.label}</option>)}
              </select>
              <select className="p-2 border rounded-lg bg-white text-[11px] font-bold" value={r.role || 'member'} onChange={(e) => set(i, { role: e.target.value })}>
                {EXTRA_ROLE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
              <button type="button" onClick={() => del(i)} className="p-2 rounded-lg bg-red-50 text-red-700 border border-red-200 cursor-pointer" aria-label="حذف"><Trash2 size={14} /></button>
            </div>
          );
        })}
        <button type="button" onClick={add} className="px-3 py-1.5 rounded-xl bg-indigo-700 text-white text-[11px] font-black flex items-center gap-1 cursor-pointer">
          <Plus size={13} /> إضافة دور في خدمة
        </button>
      </div>
    </details>
  );
}
