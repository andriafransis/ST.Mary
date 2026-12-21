import { useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { calcAge } from '../lib/dateHelpers';
import ParentMatchSuggest, { PersonNameSearch } from '../components/ParentMatchSuggest';
import { Users, Phone, Search, Link2, ChevronDown, ChevronUp, Heart, ArrowUpLeft } from 'lucide-react';

/* ───────────────────────────────────────────────────────────────
   الأسر: مبنية على الربط الحقيقي (خانة الأب father_id وخانة الأم
   mother_id في كل حساب) — مش على تشابه الأسماء.
   - الأسرة = أب + أم + الأولاد المربوطين بيهم.
   - الزوج والزوجة بيتعرفوا من إن ليهم نفس الأولاد.
   - كل أب/أم ليه رابط لأسرة أهله (من ناحية الأب ومن ناحية الأم).
   ─────────────────────────────────────────────────────────────── */

const firstTwo = (name = '') => String(name).trim().split(/\s+/).slice(0, 2).join(' ');

function PersonRow({ p, tag, onOpenFamily, parentsKey, parentsLabel }) {
  const age = calcAge(p?.dob, '');
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 py-2">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-1.5">
          {tag && <span className="px-2 py-0.5 rounded-full bg-[#f6efe4] text-[#5c1319] text-[11px] font-black">{tag}</span>}
          <strong className="text-sm text-gray-900">{p.full_name}</strong>
          {age !== "" && <span className="text-[11px] text-gray-500">{age}</span>}
        </div>
        {parentsKey && (
          <button type="button" onClick={() => onOpenFamily(parentsKey)} className="mt-1 text-[11px] font-bold text-[#7a1c24] hover:underline flex items-center gap-1 cursor-pointer">
            <ArrowUpLeft size={12} /> {parentsLabel}
          </button>
        )}
      </div>
      {p.phone && (
        <a href={`tel:${p.phone}`} className="px-2.5 py-1 rounded-lg border border-[#e4d9c6] text-[12px] font-bold text-gray-800 flex items-center gap-1" dir="ltr">
          <Phone size={12} /> {p.phone}
        </a>
      )}
    </div>
  );
}

export default function FamiliesPage({ users = [], canEdit = false, onRefresh }) {
  const [q, setQ] = useState('');
  const [openKey, setOpenKey] = useState('');
  const [showUnlinked, setShowUnlinked] = useState(false);
  const [linking, setLinking] = useState(null);
  const [msg, setMsg] = useState('');

  const byId = useMemo(() => new Map(users.map(u => [String(u.id), u])), [users]);
  const get = (id) => (id ? byId.get(String(id)) || null : null);

  const families = useMemo(() => {
    const map = new Map();
    users.forEach(u => {
      const f = get(u.father_id);
      const m = get(u.mother_id);
      if (!f && !m) return;
      const key = f ? `f:${f.id}` : `m:${m.id}`;
      let fam = map.get(key);
      if (!fam) { fam = { key, father: f, mothers: new Map(), children: [] }; map.set(key, fam); }
      if (m) fam.mothers.set(String(m.id), m);
      fam.children.push(u);
    });
    // أسرة الأم لوحدها (من غير أب مربوط) تتدمج في أسرة الأب لو الأم دي ظاهرة كزوجة هناك
    for (const [key, fam] of map) {
      if (!key.startsWith('m:')) continue;
      const momId = key.slice(2);
      const host = [...map.values()].find(x => x.father && x.mothers.has(momId));
      if (host) { host.children.push(...fam.children); map.delete(key); }
    }
    const list = [...map.values()].map(fam => {
      const mothers = [...fam.mothers.values()];
      const head = fam.father || mothers[0];
      fam.children.sort((a, b) => String(a.dob || '9').localeCompare(String(b.dob || '9')));
      return { ...fam, mothers, head, title: `أسرة ${firstTwo(head?.full_name)}` };
    });
    list.sort((a, b) => String(a.head?.full_name || '').localeCompare(String(b.head?.full_name || ''), 'ar'));
    return list;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [users, byId]);

  const famByKey = useMemo(() => new Map(families.map(f => [f.key, f])), [families]);

  // أسرة أهل الشخص (اللي هو فيها ابن/بنت)
  const parentsFamilyOf = (p) => {
    if (!p) return null;
    const k = p.father_id && get(p.father_id) ? `f:${p.father_id}` : p.mother_id && get(p.mother_id) ? `m:${p.mother_id}` : null;
    if (!k) return null;
    if (famByKey.has(k)) return famByKey.get(k);
    // ممكن تكون اتدمجت في أسرة الأب
    return families.find(f => f.children.some(c => String(c.id) === String(p.id))) || null;
  };

  // الأسرة اللي الشخص ده فيها أب أو أم (أسرته الخاصة)
  const ownFamilyOf = (p) => {
    if (!p) return null;
    return famByKey.get(`f:${p.id}`) || famByKey.get(`m:${p.id}`) || families.find(f => f.mothers.some(m => String(m.id) === String(p.id))) || null;
  };

  const linkedIds = useMemo(() => {
    const s = new Set();
    families.forEach(f => { if (f.father) s.add(String(f.father.id)); f.mothers.forEach(m => s.add(String(m.id))); f.children.forEach(c => s.add(String(c.id))); });
    return s;
  }, [families]);

  const unlinked = useMemo(() => users
    .filter(u => !u.father_id && !u.mother_id && !linkedIds.has(String(u.id)))
    .filter(u => ['member', 'servant', 'people'].includes(u.role) || u.father_full_name || u.mother_full_name)
    .sort((a, b) => String(a.full_name || '').localeCompare(String(b.full_name || ''), 'ar')), [users, linkedIds]);

  const term = q.trim();
  const shown = term
    ? families.filter(f => [f.father, ...f.mothers, ...f.children].some(p => p && String(p.full_name || '').includes(term) || String(p?.phone || '').includes(term)))
    : families;

  const openFamily = (key) => {
    const fam = famByKey.get(key) || families.find(f => f.key === key);
    if (!fam) return;
    setQ('');
    setOpenKey(fam.key);
    setTimeout(() => document.getElementById(`fam-${fam.key}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  };

  const linkParent = async (child, parent, kind) => {
    const patch = kind === 'mother'
      ? { mother_id: parent.id }
      : { father_id: parent.id, ...(child.parent_id ? {} : { parent_id: parent.id }) };
    const { error } = await supabase.from('church_users').update(patch).eq('id', child.id);
    if (error) { setMsg('الربط فشل: ' + error.message); return; }
    setMsg(`اتربط ${child.full_name} بـ${kind === 'mother' ? 'الأم' : 'الأب'}: ${parent.full_name}`);
    setTimeout(() => setMsg(''), 5000);
    if (onRefresh) onRefresh();
  };

  const parentsTag = (p) => {
    const fam = parentsFamilyOf(p);
    if (!fam) return {};
    const label = p.gender === 'أنثى' ? `بنت ${fam.title}` : `ابن ${fam.title}`;
    return { parentsKey: fam.key, parentsLabel: label };
  };

  return (
    <div className="space-y-4" dir="rtl">
      <div className="bg-white border border-[#e4d9c6] rounded-2xl p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-black text-gray-900 flex items-center gap-2"><Users size={18} className="text-[#7a1c24]" /> الأسر</h3>
            <p className="text-xs text-gray-500 mt-0.5">مبنية على ربط الأب والأم في كل حساب، مش على الاسم. الزوج والزوجة بيظهروا مع بعض لما يكون ليهم أولاد مربوطين بيهم.</p>
          </div>
          <div className="flex gap-2 text-xs">
            <span className="px-3 py-1.5 rounded-xl bg-[#f6efe4] text-[#5c1319] font-black">{families.length} أسرة</span>
            {unlinked.length > 0 && (
              <button type="button" onClick={() => setShowUnlinked(v => !v)} className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 font-black cursor-pointer">
                {unlinked.length} محتاج ربط
              </button>
            )}
          </div>
        </div>
        <div className="relative">
          <Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="ابحث باسم أي فرد أو رقم تليفون..." className="w-full pr-9 pl-3 py-2.5 rounded-xl border border-[#d6ccbb] text-sm" />
        </div>
        {msg && <p className="text-xs font-bold text-[#5c1319]">{msg}</p>}
      </div>

      {showUnlinked && unlinked.length > 0 && (
        <section className="bg-white border border-amber-300 rounded-2xl p-3.5 space-y-2">
          <h4 className="text-sm font-black text-amber-950 flex items-center gap-1.5"><Link2 size={16} /> أفراد مش مربوطين بأب أو أم</h4>
          <p className="text-xs text-gray-500">مش هيظهروا في أي أسرة لحد ما يتربطوا. {canEdit ? 'اختار حساب الأب أو الأم من البحث.' : ''}</p>
          <div className="divide-y divide-gray-100">
            {unlinked.slice(0, 150).map(u => (
              <div key={u.id} className="py-2 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <strong className="text-sm text-gray-900">{u.full_name}</strong>
                    <span className="block text-[11px] text-gray-500">
                      {[u.father_full_name && `الأب مكتوب: ${u.father_full_name}`, u.mother_full_name && `الأم مكتوبة: ${u.mother_full_name}`].filter(Boolean).join(' • ') || 'اسم الأب والأم مش مكتوبين'}
                    </span>
                  </div>
                  {canEdit && (
                    <button type="button" onClick={() => setLinking(linking === u.id ? null : u.id)} className="px-3 py-1.5 rounded-lg bg-[#7a1c24] text-white text-xs font-black cursor-pointer">
                      {linking === u.id ? 'إغلاق' : 'ربط'}
                    </button>
                  )}
                </div>
                {canEdit && linking === u.id && (
                  <div className="grid sm:grid-cols-2 gap-2 bg-[#faf6ef] p-2.5 rounded-xl">
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-black text-gray-700">الأب</span>
                      <ParentMatchSuggest kind="father" names={String(u.father_full_name || '').split(/\s+/).filter(Boolean)} users={users} excludeId={u.id} onLink={(p) => linkParent(u, p, 'father')} />
                      <PersonNameSearch label="ابحث عن حساب الأب" users={users} excludeId={u.id} wantGender="ذكر" onPick={(p) => linkParent(u, p, 'father')} />
                    </div>
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-black text-gray-700">الأم</span>
                      <ParentMatchSuggest kind="mother" names={String(u.mother_full_name || '').split(/\s+/).filter(Boolean)} users={users} excludeId={u.id} onLink={(p) => linkParent(u, p, 'mother')} />
                      <PersonNameSearch label="ابحث عن حساب الأم" users={users} excludeId={u.id} wantGender="أنثى" onPick={(p) => linkParent(u, p, 'mother')} />
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {shown.length === 0 && (
        <p className="text-center text-sm text-gray-500 py-8">
          {families.length === 0 ? 'لسه مفيش أسر: محتاجين نربط الأولاد بحسابات آبائهم وأمهاتهم الأول.' : 'مفيش أسرة فيها الاسم ده.'}
        </p>
      )}

      <div className="grid md:grid-cols-2 gap-3 items-start">
        {shown.map(fam => {
          const open = openKey === fam.key || Boolean(term);
          return (
            <article key={fam.key} id={`fam-${fam.key}`} className={`bg-white border rounded-2xl overflow-hidden ${openKey === fam.key ? 'border-[#c8962a]' : 'border-[#e4d9c6]'}`}>
              <button type="button" onClick={() => setOpenKey(open && !term ? '' : fam.key)} className="w-full text-right px-3.5 py-3 flex items-center justify-between gap-2 bg-[#faf6ef] cursor-pointer">
                <span className="min-w-0">
                  <strong className="block text-sm font-black text-gray-900 truncate">{fam.title}</strong>
                  <span className="block text-[11px] text-gray-500 truncate">
                    {[fam.father?.full_name, ...fam.mothers.map(m => m.full_name)].filter(Boolean).join(' و ')} • {fam.children.length} {fam.children.length === 1 ? 'ابن' : 'أبناء'}{(() => { const g = fam.children.reduce((t, c) => t + (ownFamilyOf(c)?.children.length || 0), 0); return g ? ` • ${g} ${g === 1 ? 'حفيد' : 'أحفاد'}` : ''; })()}
                  </span>
                </span>
                {open ? <ChevronUp size={18} className="text-[#7a1c24] shrink-0" /> : <ChevronDown size={18} className="text-[#7a1c24] shrink-0" />}
              </button>
              {open && (
                <div className="px-3.5 pb-3 divide-y divide-gray-100">
                  {fam.father && <PersonRow p={fam.father} tag="الأب" onOpenFamily={openFamily} {...parentsTag(fam.father)} />}
                  {fam.mothers.map(m => <PersonRow key={m.id} p={m} tag="الأم" onOpenFamily={openFamily} {...parentsTag(m)} />)}
                  {fam.father && fam.mothers.length > 0 && (
                    <p className="py-1.5 text-[11px] text-gray-500 flex items-center gap-1"><Heart size={12} className="text-[#7a1c24]" /> زوج وزوجة (ليهم أولاد مشتركين)</p>
                  )}
                  {(() => {
                    const gp = [];
                    const fp = fam.father && parentsFamilyOf(fam.father);
                    if (fp) gp.push({ side: 'من ناحية الأب', fam: fp });
                    fam.mothers.forEach(m => { const mp = parentsFamilyOf(m); if (mp) gp.push({ side: 'من ناحية الأم', fam: mp }); });
                    if (!gp.length) return null;
                    return (
                      <div className="py-2 flex flex-wrap gap-1.5">
                        {gp.map(g => (
                          <button key={g.side + g.fam.key} type="button" onClick={() => openFamily(g.fam.key)} className="px-2.5 py-1 rounded-lg bg-[#faf6ef] border border-[#e4d9c6] text-[11px] font-bold text-[#5c1319] cursor-pointer">
                            الجدود {g.side}: {[g.fam.father?.full_name, ...g.fam.mothers.map(x => x.full_name)].filter(Boolean).map(firstTwo).join(' و ')}
                          </button>
                        ))}
                      </div>
                    );
                  })()}
                  {fam.children.map(c => {
                    const own = ownFamilyOf(c);
                    const isGirl = c.gender === 'أنثى';
                    return (
                      <div key={c.id}>
                        <PersonRow
                          p={c}
                          tag={isGirl ? 'بنت' : 'ابن'}
                          onOpenFamily={openFamily}
                          parentsKey={own ? own.key : null}
                          parentsLabel={own ? `${isGirl ? 'أسرتها' : 'أسرته'}: ${own.title}` : ''}
                        />
                        {own && own.children.length > 0 && (
                          <div className="mr-4 mb-2 pr-3 border-r-2 border-[#eadfcb]">
                            {own.children.map(gc => (
                              <div key={gc.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
                                <span className="flex flex-wrap items-center gap-1.5">
                                  <span className="px-2 py-0.5 rounded-full bg-[#fdf6e7] text-[#8a5a12] text-[11px] font-black">{gc.gender === 'أنثى' ? 'حفيدة' : 'حفيد'}</span>
                                  <strong className="text-[13px] text-gray-900">{gc.full_name}</strong>
                                  {calcAge(gc.dob, '') && <span className="text-[11px] text-gray-500">{calcAge(gc.dob, '')}</span>}
                                </span>
                                {gc.phone && <a href={`tel:${gc.phone}`} className="text-[11px] font-bold text-gray-600" dir="ltr">{gc.phone}</a>}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
