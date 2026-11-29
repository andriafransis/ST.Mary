import { useState } from 'react';
import { X, Plus, Trash2, Eye, EyeOff } from 'lucide-react';
import { useRoleLabels, saveRoleLabels, BUILTIN_ROLES, BASE_ROLE_CHOICES } from '../../lib/roleLabels';

const inputCls = 'w-full p-2 border border-gray-200 rounded-xl bg-white text-xs focus:outline-none focus:ring-2 focus:ring-[#7a1c24]/25';

// إدارة مسميات الدور (للسوبر أدمن): تغيير اسم / إخفاء الأدوار الأساسية + إضافة وتعديل ومسح مسميات جديدة
export default function RoleLabelsManager({ onClose }) {
  const cfg = useRoleLabels();
  const [msg, setMsg] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [newBase, setNewBase] = useState('servant');

  const persist = async (next) => {
    const { error } = await saveRoleLabels(next);
    setMsg(error ? `❌ تعذر الحفظ: ${error.message}` : '✅ اتحفظ');
    setTimeout(() => setMsg(''), 2500);
  };
  const setBuiltin = (key, patch) => {
    const cur = cfg.builtins[key] || {};
    persist({ ...cfg, builtins: { ...cfg.builtins, [key]: { ...cur, ...patch } } });
  };
  const addCustom = () => {
    const l = newLabel.trim();
    if (!l) return;
    if (cfg.custom.some((c) => c.label === l) || BUILTIN_ROLES.some((r) => (cfg.builtins[r.key]?.label || r.label) === l)) { setMsg('❌ المسمى ده موجود'); return; }
    persist({ ...cfg, custom: [...cfg.custom, { id: Math.random().toString(36).slice(2, 9), label: l, base: newBase }] });
    setNewLabel('');
  };
  const editCustom = (id, patch) => persist({ ...cfg, custom: cfg.custom.map((c) => (c.id === id ? { ...c, ...patch } : c)) });
  const delCustom = (c) => { if (confirm(`مسح المسمى "${c.label}"؟ الحسابات المسجّلة بيه هتفضل على دورها الأساسي.`)) persist({ ...cfg, custom: cfg.custom.filter((x) => x.id !== c.id) }); };

  return (
    <div className="fixed inset-0 z-[70] bg-black/50 flex items-center justify-center p-3" dir="rtl" onClick={onClose}>
      <div className="bg-white rounded-3xl w-full max-w-xl max-h-[90dvh] overflow-y-auto p-4 space-y-4 text-xs" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b pb-2">
          <h3 className="font-black text-sm text-[#7a1c24]">⚙️ إدارة مسميات الدور</h3>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg bg-gray-100 cursor-pointer" aria-label="إغلاق"><X size={16} /></button>
        </div>
        {msg && <div className="p-2 rounded-xl bg-amber-50 border border-amber-200 font-bold">{msg}</div>}

        <section className="space-y-2">
          <div className="font-black text-gray-900">① الأدوار الأساسية (غيّر الاسم أو أخفيه من القايمة)</div>
          <p className="text-[10px] text-gray-500 font-bold leading-5">الدور الأساسي هو اللي بيحدد الشاشات والصلاحيات، فمش ممكن يتمسح، بس تغيّر اسمه أو تخفيه من القايمة.</p>
          {BUILTIN_ROLES.map((r) => {
            const hidden = Boolean(cfg.builtins[r.key]?.hidden);
            return (
              <div key={r.key} className={`flex items-center gap-2 p-2 rounded-xl border ${hidden ? 'bg-gray-50 opacity-70' : 'bg-white'}`}>
                <input
                  className={inputCls}
                  defaultValue={cfg.builtins[r.key]?.label || r.label}
                  key={`${r.key}-${cfg.builtins[r.key]?.label || ''}`}
                  onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== (cfg.builtins[r.key]?.label || r.label)) setBuiltin(r.key, { label: v }); }}
                />
                {r.key !== 'admin' && (
                  <button type="button" onClick={() => setBuiltin(r.key, { hidden: !hidden })} className="p-2 rounded-lg border bg-white cursor-pointer shrink-0" title={hidden ? 'إظهار' : 'إخفاء'}>
                    {hidden ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                )}
              </div>
            );
          })}
        </section>

        <section className="space-y-2">
          <div className="font-black text-gray-900">② مسميات إضافية (بتتبني على دور أساسي)</div>
          {cfg.custom.length === 0 && <div className="text-[11px] text-gray-500 font-bold">لا توجد مسميات إضافية.</div>}
          {cfg.custom.map((c) => (
            <div key={c.id} className="grid grid-cols-[1fr_1fr_auto] gap-2 p-2 rounded-xl border bg-white">
              <input className={inputCls} defaultValue={c.label} onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== c.label) editCustom(c.id, { label: v }); }} />
              <select className={inputCls} value={c.base} onChange={(e) => editCustom(c.id, { base: e.target.value })}>
                {BASE_ROLE_CHOICES.map((b) => <option key={b.key} value={b.key}>{`يتصرف زي: ${cfg.builtins[b.key]?.label || b.label}`}</option>)}
              </select>
              <button type="button" onClick={() => delCustom(c)} className="p-2 rounded-lg bg-red-50 text-red-700 border border-red-200 cursor-pointer" aria-label="مسح"><Trash2 size={14} /></button>
            </div>
          ))}
          <div className="grid grid-cols-[1fr_1fr_auto] gap-2">
            <input className={inputCls} placeholder="مسمى جديد (مثال: خادم كورال)" value={newLabel} onChange={(e) => setNewLabel(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addCustom(); } }} />
            <select className={inputCls} value={newBase} onChange={(e) => setNewBase(e.target.value)}>
              {BASE_ROLE_CHOICES.map((b) => <option key={b.key} value={b.key}>{`يتصرف زي: ${cfg.builtins[b.key]?.label || b.label}`}</option>)}
            </select>
            <button type="button" onClick={addCustom} className="px-3 rounded-xl bg-[#7a1c24] text-white font-black cursor-pointer flex items-center gap-1"><Plus size={14} /> إضافة</button>
          </div>
        </section>
      </div>
    </div>
  );
}
