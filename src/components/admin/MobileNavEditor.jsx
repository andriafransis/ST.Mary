import { useEffect, useState } from 'react';
import { ArrowUp, ArrowDown, Eye, EyeOff, RotateCcw, Save, Smartphone } from 'lucide-react';
import { useMobileNavConfig, saveMobileNavConfig } from '../../lib/mobileNavConfig';
import { MOBILE_NAV_META, ALL_NAV_IDS, defaultRoleSetup } from '../../lib/mobileNav';

const ROLES = [
  { id: 'member_panel', label: 'المخدوم' },
  { id: 'servant_panel', label: 'الخادم' },
  { id: 'priest_panel', label: 'الكاهن' },
  { id: 'admin_panel', label: 'الأدمن / الإدارة' },
  { id: 'parent_panel', label: 'ولي الأمر' },
  { id: 'other', label: 'أي دور آخر' }
];

export default function MobileNavEditor() {
  const saved = useMobileNavConfig();
  const [role, setRole] = useState('member_panel');
  const [cfg, setCfg] = useState(saved);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { setCfg(saved); }, [saved]);

  const def = defaultRoleSetup(role);
  const cur = cfg.roles?.[role] || {};
  const tabs = (cur.tabs?.length ? [...cur.tabs] : [...def.tabs]).slice(0, 4);
  while (tabs.length < 4) tabs.push('');
  const order = (() => {
    const base = cur.order?.length ? cur.order : def.order;
    return [...base.filter(id => ALL_NAV_IDS.includes(id)), ...ALL_NAV_IDS.filter(id => !base.includes(id))];
  })();
  const hidden = cur.hidden || [];
  const labelOf = (id) => cfg.labels?.[id] || MOBILE_NAV_META[id]?.short || id;

  const patch = (p) => setCfg(c => ({ ...c, roles: { ...c.roles, [role]: { tabs: tabs.filter(Boolean), order, hidden, ...c.roles?.[role], ...p } } }));
  const setTab = (i, id) => {
    const next = [...tabs]; next[i] = id;
    patch({ tabs: next.filter(Boolean).filter((v, k, a) => a.indexOf(v) === k) });
  };
  const move = (i, dir) => {
    const j = i + dir; if (j < 0 || j >= order.length) return;
    const next = [...order]; [next[i], next[j]] = [next[j], next[i]];
    patch({ order: next });
  };
  const toggleHide = (id) => patch({ hidden: hidden.includes(id) ? hidden.filter(x => x !== id) : [...hidden, id] });
  const setLabel = (id, v) => setCfg(c => ({ ...c, labels: { ...c.labels, [id]: v } }));
  const resetRole = () => setCfg(c => { const roles = { ...c.roles }; delete roles[role]; return { ...c, roles }; });

  const save = async () => {
    setBusy(true); setMsg('');
    const { error } = await saveMobileNavConfig(cfg);
    setBusy(false);
    setMsg(error ? `❌ تعذر الحفظ: ${error.message || ''}` : '✅ اتحفظ — هيظهر للمستخدمين في المرة الجاية اللي يفتحوا فيها التطبيق');
  };

  const Opt = () => ALL_NAV_IDS.map(id => <option key={id} value={id}>{MOBILE_NAV_META[id].title}</option>);

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-3xl border shadow-sm p-5 space-y-3">
        <h3 className="font-black text-sm flex items-center gap-2"><Smartphone size={16} /> شريط الموبايل السفلي والعجلة</h3>
        <p className="text-[11px] text-gray-500 font-bold">اختار الدور اللي عايز تظبط له الشريط. الصفحة بتظهر للمستخدم بس لو عنده صلاحية ليها — الإخفاء والترتيب هنا مش بيدّي صلاحيات.</p>
        <div className="flex flex-wrap gap-2">
          {ROLES.map(r => (
            <button key={r.id} type="button" onClick={() => setRole(r.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer border ${role === r.id ? 'bg-[#7a1c24] text-white border-[#7a1c24]' : 'bg-white text-gray-700 border-gray-200'}`}>{r.label}
              {cfg.roles?.[r.id] ? ' •' : ''}</button>
          ))}
        </div>
      </div>

      {/* معاينة */}
      <div className="bg-gray-100 rounded-3xl border p-4">
        <p className="text-[11px] font-black text-gray-500 mb-2">معاينة الشريط</p>
        <div className="max-w-sm mx-auto bg-white rounded-2xl border shadow grid grid-cols-5 items-end py-2" dir="rtl">
          {[tabs[0], tabs[1]].map((id, i) => <PreviewTab key={'r' + i} id={id} label={id && labelOf(id)} />)}
          <div className="flex flex-col items-center -mt-6">
            <span className="w-14 h-14 rounded-full bg-[#7a1c24] text-white flex items-center justify-center border-4 border-white shadow-lg text-xl">⛪</span>
            <span className="text-[10px] font-black text-[#7a1c24]">الكنيسة</span>
          </div>
          {[tabs[2], tabs[3]].map((id, i) => <PreviewTab key={'l' + i} id={id} label={id && labelOf(id)} />)}
        </div>
      </div>

      <div className="bg-white rounded-3xl border shadow-sm p-5 space-y-3">
        <h4 className="font-black text-sm">① الأربع صفحات الثابتة في الشريط</h4>
        <p className="text-[11px] text-gray-500 font-bold">ترتيبهم من اليمين لليسار حوالين زر الكنيسة (٢ يمين و٢ شمال).</p>
        <div className="grid grid-cols-2 gap-2">
          {tabs.map((id, i) => (
            <label key={i} className="text-[11px] font-black text-gray-600">
              {i < 2 ? `يمين ${i + 1}` : `شمال ${i - 1}`}
              <select value={id} onChange={e => setTab(i, e.target.value)} className="mt-1 w-full p-2.5 border rounded-xl bg-white text-xs font-bold">
                <option value="">— تلقائي —</option>
                {Opt()}
              </select>
            </label>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-3xl border shadow-sm p-5 space-y-3">
        <h4 className="font-black text-sm">② ترتيب العجلة وأسماء الصفحات</h4>
        <p className="text-[11px] text-gray-500 font-bold">الأول في القائمة هو الأول في العجلة. غيّر الاسم المختصر اللي بيظهر تحت الأيقونة، أو اخفي الصفحة من العجلة.</p>
        <div className="space-y-1.5">
          {order.map((id, i) => {
            const M = MOBILE_NAV_META[id]; const Icon = M.icon; const off = hidden.includes(id);
            return (
              <div key={id} className={`flex items-center gap-2 p-2 rounded-xl border ${off ? 'bg-gray-50 opacity-60' : 'bg-white'}`}>
                <span className="w-9 h-9 rounded-full bg-[#7a1c24]/10 text-[#7a1c24] flex items-center justify-center shrink-0"><Icon size={18} /></span>
                <div className="min-w-0 flex-1">
                  <input value={cfg.labels?.[id] ?? ''} placeholder={M.short} maxLength={14} onChange={e => setLabel(id, e.target.value)}
                    className="w-full p-1.5 border rounded-lg text-xs font-black" />
                  <p className="text-[10px] text-gray-400 font-bold mt-0.5 truncate">{M.title}</p>
                </div>
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="p-1.5 rounded-lg border disabled:opacity-30 cursor-pointer"><ArrowUp size={14} /></button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === order.length - 1} className="p-1.5 rounded-lg border disabled:opacity-30 cursor-pointer"><ArrowDown size={14} /></button>
                <button type="button" onClick={() => toggleHide(id)} title={off ? 'إظهار' : 'إخفاء'} className="p-1.5 rounded-lg border cursor-pointer">{off ? <EyeOff size={14} /> : <Eye size={14} />}</button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="bg-white rounded-3xl border shadow-sm p-5 space-y-3">
        <h4 className="font-black text-sm">③ شكل الشريط والزر الدايري (لكل الأدوار)</h4>
        <div className="flex flex-wrap gap-2">
          {[{ id: 'bar', label: 'شريط سفلي + الدايرة' }, { id: 'dial', label: 'الدايرة وحدها (من غير شريط)' }].map(m => (
            <button key={m.id} type="button" onClick={() => setCfg(c => ({ ...c, mode: m.id }))}
              className={`px-3.5 py-2 rounded-xl text-xs font-black cursor-pointer border ${(cfg.mode || 'bar') === m.id ? 'bg-[#7a1c24] text-white border-[#7a1c24]' : 'bg-white text-gray-700'}`}>{m.label}</button>
          ))}
        </div>
        {cfg.mode === 'dial' && <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2 font-bold">في وضع الدايرة وحدها، كل صفحات الدور (حسب صلاحياته) بتظهر جوه العجلة، والأربع صفحات الثابتة في ① مش بتظهر كأزرار.</p>}
        <div className="grid sm:grid-cols-3 gap-3 items-end">
          <label className="space-y-1 block"><span className="text-[11px] font-black text-gray-600">لون الزر</span>
            <div className="flex gap-1.5"><input type="color" className="h-10 w-14 rounded-xl border cursor-pointer" value={cfg.dial?.color || '#7a1c24'} onChange={e => setCfg(c => ({ ...c, dial: { ...c.dial, color: e.target.value } }))} />
              <button type="button" onClick={() => setCfg(c => ({ ...c, dial: { ...c.dial, color: '' } }))} className="px-2 text-[11px] border rounded-xl cursor-pointer">افتراضي</button></div></label>
          <label className="space-y-1 block"><span className="text-[11px] font-black text-gray-600">لون الإطار حوالين الزر</span>
            <div className="flex gap-1.5"><input type="color" className="h-10 w-14 rounded-xl border cursor-pointer" value={cfg.dial?.ring || '#ffffff'} onChange={e => setCfg(c => ({ ...c, dial: { ...c.dial, ring: e.target.value } }))} />
              <button type="button" onClick={() => setCfg(c => ({ ...c, dial: { ...c.dial, ring: '' } }))} className="px-2 text-[11px] border rounded-xl cursor-pointer">افتراضي</button></div></label>
          <label className="flex items-center gap-2 text-xs font-black cursor-pointer"><input type="checkbox" className="w-4 h-4 accent-[#7a1c24]" checked={cfg.dial?.shadow !== false} onChange={e => setCfg(c => ({ ...c, dial: { ...c.dial, shadow: e.target.checked } }))} /> شادو حوالين الزر</label>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={save} disabled={busy} className="px-5 py-2.5 bg-[#7a1c24] text-white rounded-xl text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"><Save size={14} /> {busy ? 'جاري الحفظ…' : 'حفظ'}</button>
        <button type="button" onClick={resetRole} className="px-4 py-2.5 border rounded-xl text-xs font-black inline-flex items-center gap-1.5 cursor-pointer bg-white"><RotateCcw size={14} /> رجوع للوضع التلقائي لهذا الدور</button>
        {msg && <span className="text-xs font-black">{msg}</span>}
      </div>
    </div>
  );
}

function PreviewTab({ id, label }) {
  const M = id ? MOBILE_NAV_META[id] : null;
  const Icon = M?.icon;
  return (
    <div className="flex flex-col items-center gap-0.5 text-gray-500">
      <span className="w-10 h-6 flex items-center justify-center">{Icon ? <Icon size={19} /> : <span className="text-[10px]">تلقائي</span>}</span>
      <span className="text-[10px] font-bold">{label || ''}</span>
    </div>
  );
}
