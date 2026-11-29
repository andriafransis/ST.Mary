import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

const ROLE_LABEL = { head: 'أمين', vice: 'مساعد', priest: 'كاهن', servant: 'خادم', member: 'مخدوم', guardian: 'ولي أمر' };
const ORDER = ['priest', 'head', 'vice', 'servant', 'member'];

// كارت "خدماتي": بيعرض خدمات/فصول الشخص (خادم/كاهن/مخدوم/ولي أمر) ومين مرتبط بيها — من جدول service_assignments
export default function MyServiceLinks({ user, title = '🔗 خدماتي والمرتبطين بيا' }) {
  const [state, setState] = useState({ loading: true, mine: [], others: [], missing: false });
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!user?.id) return;
      const { data: mine, error } = await supabase.from('v_service_roster').select('*').eq('user_id', user.id);
      if (!alive) return;
      if (error) { setState({ loading: false, mine: [], others: [], missing: true }); return; }
      const gids = [...new Set(mine.filter((r) => r.class_id == null && r.group_id != null).map((r) => r.group_id))];
      const cids = [...new Set(mine.filter((r) => r.class_id != null).map((r) => r.class_id))];
      const isGuardianOnly = mine.length > 0 && mine.every((r) => r.role === 'guardian');
      let others = [];
      if (!isGuardianOnly && (gids.length || cids.length)) {
        const parts = [];
        if (gids.length) parts.push(`group_id.in.(${gids.join(',')})`);
        if (cids.length) parts.push(`class_id.in.(${cids.join(',')})`);
        const { data } = await supabase.from('v_service_roster').select('*').or(parts.join(',')).neq('role', 'guardian');
        others = (data || []).filter((r) => String(r.user_id) !== String(user.id));
      }
      if (alive) setState({ loading: false, mine, others, missing: false });
    })();
    return () => { alive = false; };
  }, [user?.id]);

  if (state.loading || state.missing || state.mine.length === 0) return null;

  // نجمّع حسب الخدمة/الفصل
  const keyOf = (r) => (r.class_id != null ? `c:${r.class_id}` : `g:${r.group_id}`);
  const cards = new Map();
  state.mine.forEach((r) => {
    const k = keyOf(r);
    if (!cards.has(k)) cards.set(k, { title: r.class_id != null ? `${r.class_name}${r.group_name ? ` — ${r.group_name}` : ''}` : r.group_name, roles: new Set(), child: [] });
    const c = cards.get(k); c.roles.add(r.role);
    if (r.role === 'guardian' && r.child_name) c.child.push(r.child_name);
  });

  return (
    <div className="bg-white rounded-2xl border border-indigo-200 shadow-sm text-xs" dir="rtl">
      <button type="button" onClick={() => setOpen(!open)} className="w-full flex items-center justify-between gap-2 p-3 font-black text-indigo-900 cursor-pointer">
        <span>{title} <span className="text-[10px] text-indigo-600">({cards.size})</span></span>
        <span>{open ? '▲' : '▼'}</span>
      </button>
      {open && (
        <div className="p-3 pt-0 space-y-2">
          {[...cards.entries()].map(([k, c]) => {
            const people = state.others.filter((r) => keyOf(r) === k);
            return (
              <div key={k} className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-2.5 space-y-1.5">
                <div className="font-black text-gray-900">{c.title}</div>
                <div className="flex flex-wrap gap-1">
                  {[...c.roles].map((r) => <span key={r} className="px-2 py-0.5 rounded-full bg-indigo-700 text-white text-[10px] font-black">{ROLE_LABEL[r] || r}</span>)}
                </div>
                {c.child.length > 0 && <div className="text-[11px] text-gray-700 font-bold">الابن/الابنة: {[...new Set(c.child)].join('، ')}</div>}
                {ORDER.map((role) => {
                  const list = people.filter((p) => p.role === role);
                  if (!list.length) return null;
                  return (
                    <div key={role} className="text-[11px] text-gray-800">
                      <span className="font-black text-indigo-800">{ROLE_LABEL[role]} ({list.length}): </span>
                      {[...new Set(list.map((p) => p.full_name))].join('، ')}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
