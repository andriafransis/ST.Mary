import { useEffect, useState } from 'react';
import { ArrowUp, ArrowDown, Eye, EyeOff, RotateCcw, Save, Smartphone } from 'lucide-react';
import { useMobileNavConfig, saveMobileNavConfig } from '../../lib/mobileNavConfig';
import { MOBILE_NAV_META, ALL_NAV_IDS, HOME_ORDER, defaultRoleSetup } from '../../lib/mobileNav';
import MobileBottomNav from '../MobileBottomNav';

const ROLES = [
  { id: 'member_panel', label: 'المخدوم' },
  { id: 'servant_panel', label: 'الخادم' },
  { id: 'priest_panel', label: 'الكاهن' },
  { id: 'admin_panel', label: 'الأدمن / الإدارة' },
  { id: 'parent_panel', label: 'ولي الأمر' },
  { id: 'other', label: 'أي دور آخر' }
];

// معاينة حيّة لشاشة «بعد تسجيل الدخول»: نفس الزر الدايري والعجلة الحقيقيين بإعدادات المسودة
export function NavLivePreview({ cfg, role }) {
  const avail = [...(role === 'other' ? [] : [role]), ...ALL_NAV_IDS.filter(i => !HOME_ORDER.includes(i) && i !== 'public_page')];
  const items = avail.map((id, i) => ({ key: id, id, Icon: MOBILE_NAV_META[id].icon, short: MOBILE_NAV_META[id].short, on: i === 0, badge: 0, go: () => {} }));
  const home = MOBILE_NAV_META[avail[0]];
  return (
    <div className="bg-white p-4 rounded-3xl border shadow-sm xl:sticky xl:top-20">
      <p className="text-[11px] font-black text-gray-500 mb-2">👁️ معاينة حيّة — شاشة المستخدم بعد الدخول (دور: {ROLES.find(r => r.id === role)?.label}). اضغط الدايرة وجرّب العجلة.</p>
      <div dir="rtl" className="relative mx-auto overflow-hidden rounded-[2rem] border-[6px] border-gray-800 bg-[#f6f4ef]" style={{ width: 340, height: 640 }}>
        <div className="bg-linear-to-l from-[#5c1319] to-[#7a1c24] text-white px-4 py-3 text-xs font-black">⛪ كنيسة السيدة العذراء — {home?.title}</div>
        <div className="p-3 space-y-2">
          {[0, 1, 2, 3].map(i => <div key={i} className="h-16 rounded-2xl bg-white border shadow-2xs" />)}
        </div>
        <MobileBottomNav items={items} config={cfg} embedded />
      </div>
    </div>
  );
}

export default function MobileNavEditor({ onDraft }) {
  const saved = useMobileNavConfig();
  const [role, setRole] = useState('member_panel');
  const [cfg, setCfg] = useState(saved);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { setCfg(saved); }, [saved]);
  useEffect(() => { onDraft?.(cfg, role); /* eslint-disable-next-line */ }, [cfg, role]);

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

      {cfg.mode === 'bar' && <div className="bg-white rounded-3xl border shadow-sm p-5 space-y-3">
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
      </div>}

      <div className="bg-white rounded-3xl border shadow-sm p-5 space-y-3">
        <h4 className="font-black text-sm">ترتيب العجلة وأسماء الصفحات</h4>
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
        <h4 className="font-black text-sm">شكل الزر الدايري (لكل الأدوار)</h4>
        <div className="flex flex-wrap gap-2">
          {[{ id: 'dial', label: 'الدايرة وحدها (الأساسي)' }, { id: 'bar', label: 'شريط سفلي + الدايرة (قديم)' }].map(m => (
            <button key={m.id} type="button" onClick={() => setCfg(c => ({ ...c, mode: m.id }))}
              className={`px-3.5 py-2 rounded-xl text-xs font-black cursor-pointer border ${(cfg.mode || 'dial') === m.id ? 'bg-[#7a1c24] text-white border-[#7a1c24]' : 'bg-white text-gray-700'}`}>{m.label}</button>
          ))}
        </div>
        {cfg.mode !== 'bar' && <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2 font-bold">في وضع الدايرة وحدها، كل صفحات الدور (حسب صلاحياته) بتظهر جوه العجلة، ومفيش شريط سفلي.</p>}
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
