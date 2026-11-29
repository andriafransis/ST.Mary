import { useMemo, useState } from 'react';
import { Search, UserPlus, X, Pencil, Plus, ShieldCheck, Users } from 'lucide-react';

const memberOf = (u, key) => {
  const keys = Array.isArray(u.permissions?.policy_keys) ? u.permissions.policy_keys : [];
  return keys.includes(key) || u.permissions?.template_key === key;
};

// عرض الجروبات من ناحية الأعضاء: اختار جروب ← شوف مين فيه ← ضيف أو شيل أشخاص.
export default function GroupMembersPanel({
  groups = [], users = [], roleLabels = {}, screenLabels = {}, busy,
  onAddMember, onRemoveMember, onEditGroup, onNewGroup
}) {
  const [selKey, setSelKey] = useState(groups[0]?.key || '');
  const [q, setQ] = useState('');
  const group = groups.find((g) => g.key === selKey) || groups[0] || null;
  const key = group?.key;

  const eligible = useMemo(() => users.filter((u) => u.role !== 'admin'), [users]);
  const members = useMemo(() => (key ? eligible.filter((u) => memberOf(u, key)) : []), [eligible, key]);
  const candidates = useMemo(() => {
    if (!key) return [];
    const s = q.trim().toLowerCase();
    return eligible
      .filter((u) => !memberOf(u, key))
      .filter((u) => !s || `${u.full_name || ''} ${u.username || ''}`.toLowerCase().includes(s))
      .slice(0, 30);
  }, [eligible, key, q]);

  const countOf = (k) => eligible.filter((u) => memberOf(u, k)).length;
  const screens = (group?.screens || []).map((s) => screenLabels[s] || s);

  return (
    <div className="grid lg:grid-cols-12 gap-4">
      <aside className="lg:col-span-4 bg-white p-4 rounded-3xl border space-y-3">
        <div className="flex items-center justify-between gap-2">
          <strong className="text-[#7a1c24]">الجروبات</strong>
          <button type="button" onClick={onNewGroup} className="px-3 py-1.5 bg-[#7a1c24] text-white rounded-xl text-[11px] font-black flex items-center gap-1 cursor-pointer"><Plus size={12} /> جروب جديد</button>
        </div>
        <div className="space-y-1.5 max-h-[60dvh] overflow-y-auto">
          {groups.map((g) => (
            <button key={g.key} type="button" onClick={() => setSelKey(g.key)}
              className={`w-full text-right p-3 rounded-2xl border-2 cursor-pointer transition ${g.key === key ? 'border-[#7a1c24] bg-[#f9ecee]' : 'border-gray-200 bg-white hover:border-[#7a1c24]/40'}`}>
              <span className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-black text-gray-900">{g.label}</span>
                <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 text-[10px] font-black flex items-center gap-1"><Users size={10} /> {countOf(g.key)}</span>
              </span>
              <span className="block text-[10px] font-bold text-gray-500 mt-0.5">{roleLabels[g.base_role] || g.base_role}</span>
            </button>
          ))}
          {groups.length === 0 && <p className="text-[11px] text-gray-500 font-bold">مفيش جروبات. اضغط "جروب جديد".</p>}
        </div>
      </aside>

      <section className="lg:col-span-8 space-y-3">
        {!group ? (
          <div className="bg-white p-8 rounded-3xl border text-center text-gray-500 font-bold">اختار جروب من الجنب.</div>
        ) : (
          <>
            <div className="bg-white p-4 rounded-3xl border space-y-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-black text-[#7a1c24] flex items-center gap-1.5"><ShieldCheck size={16} /> {group.label}</h3>
                  <p className="text-[11px] font-bold text-gray-500">الدور الأساسي: {roleLabels[group.base_role] || group.base_role}</p>
                </div>
                <button type="button" onClick={() => onEditGroup(group)} className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 rounded-xl text-[11px] font-black flex items-center gap-1 cursor-pointer"><Pencil size={12} /> تعديل صلاحيات الجروب</button>
              </div>
              <div>
                <span className="text-[11px] font-black text-gray-600">الصفحات اللي بيشوفها أعضاء الجروب:</span>
                <div className="flex flex-wrap gap-1 mt-1">
                  {screens.length ? screens.map((s, i) => <span key={i} className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-900 text-[10px] font-black">{s}</span>) : <span className="text-[11px] text-gray-400 font-bold">لا توجد</span>}
                </div>
              </div>
            </div>

            <div className="bg-white p-4 rounded-3xl border space-y-2">
              <strong className="text-[13px] font-black text-gray-900">الأعضاء ({members.length})</strong>
              {members.length === 0 ? (
                <p className="text-[11px] text-gray-500 font-bold">مفيش حد في الجروب ده لسه. ضيف من تحت.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {members.map((u) => (
                    <span key={u.id} className="inline-flex items-center gap-1 pl-1.5 pr-3 py-1.5 rounded-full bg-[#7a1c24] text-white text-[12px] font-black">
                      {u.full_name}
                      <button type="button" disabled={busy} onClick={() => { if (confirm(`شيل ${u.full_name} من جروب "${group.label}"؟`)) onRemoveMember(u, key); }} className="w-5 h-5 rounded-full hover:bg-white/25 flex items-center justify-center cursor-pointer" aria-label="شيل"><X size={12} /></button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white p-4 rounded-3xl border space-y-2">
              <strong className="text-[13px] font-black text-gray-900 flex items-center gap-1.5"><UserPlus size={14} /> إضافة أعضاء</strong>
              <div className="relative">
                <Search size={14} className="absolute right-3 top-3 text-gray-400" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث بالاسم أو اليوزر…" className="w-full pr-9 pl-3 py-2.5 border border-gray-200 rounded-xl bg-[#fbfaf7] outline-none focus:border-[#7a1c24]" />
              </div>
              <div className="grid sm:grid-cols-2 gap-1.5 max-h-72 overflow-y-auto">
                {candidates.map((u) => (
                  <button key={u.id} type="button" disabled={busy} onClick={() => onAddMember(u, key)} className="text-right p-2.5 rounded-xl border border-gray-200 hover:border-emerald-600 hover:bg-emerald-50 flex items-center justify-between gap-2 cursor-pointer disabled:opacity-50">
                    <span className="min-w-0">
                      <span className="block text-[12px] font-black text-gray-900 truncate">{u.full_name}</span>
                      <span className="block text-[10px] font-bold text-gray-500 truncate">{roleLabels[u.role] || u.role}{u.username ? ` • @${u.username}` : ''}</span>
                    </span>
                    <span className="text-emerald-700 text-[11px] font-black shrink-0">+ ضيف</span>
                  </button>
                ))}
                {candidates.length === 0 && <p className="text-[11px] text-gray-500 font-bold p-2">مفيش نتايج.</p>}
              </div>
              <p className="text-[10px] font-bold text-gray-400">السوبر أدمن مش بيظهر هنا، وبيفضل ماسك كل حاجة. إضافة شخص لجروب بتغيّر دوره الأساسي لدور الجروب.</p>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
