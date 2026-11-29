import { useMemo, useState } from 'react';

const norm = (s) => String(s || '')
  .replace(/[ً-ْـ]/g, '')
  .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
  .replace(/\s+/g, ' ').trim()
  .replace(/(^| )عبد (?=\S)/g, '$1عبد'); // "عبد الملاك" = "عبدالملاك"
// هيكل الكلمة: نتجاهل الألف في النص (فرانسيس = فرنسيس)
const skel = (t) => (t ? t[0] + t.slice(1).replace(/ا/g, '') : t);
const tokens = (s) => norm(s).split(' ').filter(Boolean);

// مطابقة اسم مكتوب (1-4 كلمات) مع اسم حساب: كل كلمة مكتوبة لازم تبدأ بيها الكلمة المقابلة في الحساب بالترتيب
export function matchScore(typed, fullName) {
  const t = typed.map(norm).filter(Boolean);
  const c = tokens(fullName);
  if (t.length < 2 || c.length < t.length) return 0;
  for (let i = 0; i < t.length; i++) if (!(c[i].startsWith(t[i]) || skel(c[i]).startsWith(skel(t[i])))) return 0;
  const exact = t.every((x, i) => c[i] === x || skel(c[i]) === skel(x));
  return exact ? (t.length >= 4 ? 3 : 2) : 1;
}

// بيدوّر على حساب موجود مطابق لاسم الأب/الأم المكتوب، وبيسأل "هل ده هو؟" — مفيش ربط تلقائي من غير موافقة
export default function ParentMatchSuggest({ kind = 'father', names = [], users = [], excludeId, linkedId, onLink, onUnlink }) {
  const [dismissed, setDismissed] = useState([]);
  const linked = linkedId ? users.find((u) => String(u.id) === String(linkedId)) : null;

  const candidates = useMemo(() => {
    if (linkedId) return [];
    const wantGender = kind === 'father' ? 'ذكر' : 'أنثى';
    return users
      .filter((u) => String(u.id) !== String(excludeId) && !dismissed.includes(String(u.id)))
      .filter((u) => !u.gender || u.gender === wantGender)
      .map((u) => ({ u, score: matchScore(names, u.full_name) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 4);
  }, [users, names, kind, excludeId, dismissed, linkedId]);

  if (linked) {
    return (
      <div className="flex items-center justify-between gap-2 p-2 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950 mb-2">
        <span className="font-black">✅ مربوط بحساب: {linked.full_name}{linked.phone ? ` — ${linked.phone}` : ''}</span>
        <button type="button" onClick={onUnlink} className="px-2 py-1 rounded-lg bg-white border border-emerald-300 text-[11px] font-black cursor-pointer">فك الربط</button>
      </div>
    );
  }
  if (!candidates.length) return null;
  return (
    <div className="p-2 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 mb-2 space-y-1.5">
      <div className="font-black text-[11px]">🔎 لقينا حساب مطابق في النظام. هل ده هو؟</div>
      {candidates.map(({ u, score }) => (
        <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 bg-white p-2 rounded-lg border">
          <div className="space-y-0.5">
            <div className="font-black text-gray-900">{u.full_name}{score >= 2 ? ' ✓' : ''}</div>
            <div className="text-[10px] text-gray-600 font-bold">{[u.phone, u.sector || (String(u.address || '').slice(0, 40))].filter(Boolean).join(' • ') || 'بدون بيانات تواصل'}</div>
          </div>
          <div className="flex gap-1.5">
            <button type="button" onClick={() => onLink(u)} className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white text-[11px] font-black cursor-pointer">أيوه، ده هو — اربطه</button>
            <button type="button" onClick={() => setDismissed((d) => [...d, String(u.id)])} className="px-2.5 py-1 rounded-lg bg-gray-100 border text-[11px] font-black cursor-pointer">لأ، شخص تاني</button>
          </div>
        </div>
      ))}
    </div>
  );
}

// ───── بحث بالاسم في فورم الأدمن: اكتب الاسم، اختار الحساب المطابق (بعد ما تتأكد) ─────
export function PersonNameSearch({ label, users = [], excludeId, wantGender, onPick, placeholder = 'اكتب الاسم (كلمتين فأكتر) للبحث…' }) {
  const [q, setQ] = useState('');
  const typed = q.split(/\s+/).filter(Boolean);
  const list = useMemo(() => {
    if (typed.length < 2) return [];
    return users
      .filter((u) => String(u.id) !== String(excludeId))
      .filter((u) => !wantGender || !u.gender || u.gender === wantGender)
      .map((u) => ({ u, score: matchScore(typed, u.full_name) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, users, excludeId, wantGender]);
  return (
    <div className="space-y-1.5">
      <input className="w-full p-2 border rounded-xl bg-white text-xs" placeholder={label ? `${label} — ${placeholder}` : placeholder} value={q} onChange={(e) => setQ(e.target.value)} />
      {typed.length >= 2 && list.length === 0 && <div className="text-[10px] text-gray-500 font-bold">مفيش حساب بالاسم ده في النظام.</div>}
      {list.map(({ u }) => (
        <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 bg-amber-50 border border-amber-200 p-2 rounded-lg">
          <div>
            <div className="font-black text-gray-900 text-xs">{u.full_name}</div>
            <div className="text-[10px] text-gray-600 font-bold">{[u.phone, u.sector].filter(Boolean).join(' • ') || 'بدون بيانات تواصل'}</div>
          </div>
          <button type="button" onClick={() => { onPick(u); setQ(''); }} className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white text-[11px] font-black cursor-pointer">أيوه، ده هو — اربطه</button>
        </div>
      ))}
    </div>
  );
}

// ───── الاتجاه العكسي: حساب أب/أم، ندوّر على أولاد مكتوب اسمه عندهم ومش مربوطين ─────
export function ChildrenMatchSuggest({ person, users = [], supabase, onLinked }) {
  const [done, setDone] = useState([]);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const typed = String(person?.full_name || '').split(/\s+/).filter(Boolean);
  const isMother = person?.gender === 'أنثى';
  const list = useMemo(() => {
    if (!person?.id || typed.length < 3) return [];
    return users
      .filter((c) => String(c.id) !== String(person.id) && !done.includes(String(c.id)))
      .filter((c) => (isMother ? !c.mother_id : !c.father_id))
      .map((c) => ({ c, score: matchScore(typed, isMother ? c.mother_full_name : c.father_full_name) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 8);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [person?.id, person?.full_name, users, done, isMother]);

  if (!person?.id) return null;
  if (!list.length) return null;

  const link = async (child) => {
    setBusy(String(child.id)); setErr('');
    const patch = isMother ? { mother_id: person.id } : { father_id: person.id, ...(child.parent_id ? {} : { parent_id: person.id }) };
    const { error } = await supabase.from('church_users').update(patch).eq('id', child.id);
    setBusy('');
    if (error) { setErr(error.message); return; }
    setDone((d) => [...d, String(child.id)]);
    if (onLinked) onLinked();
  };

  return (
    <div className="p-2.5 rounded-2xl bg-amber-50 border border-amber-300 space-y-1.5">
      <div className="font-black text-[11px] text-amber-950">🔎 لقينا أولاد مكتوب اسم {isMother ? 'الأم' : 'الأب'} ده عندهم وهم مش مربوطين بالحساب. هل دول أولاده؟</div>
      {err && <div className="text-red-700 text-[11px] font-bold">{err}</div>}
      {list.map(({ c }) => (
        <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 bg-white p-2 rounded-lg border">
          <div>
            <div className="font-black text-gray-900 text-xs">{c.full_name}</div>
            <div className="text-[10px] text-gray-600 font-bold">مكتوب عنده: {(isMother ? c.mother_full_name : c.father_full_name) || '—'}{c.assigned_class ? ` • ${c.assigned_class}` : ''}</div>
          </div>
          <button type="button" disabled={busy === String(c.id)} onClick={() => link(c)} className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white text-[11px] font-black cursor-pointer disabled:opacity-50">
            {busy === String(c.id) ? '...' : 'أيوه، ابنه — اربطه'}
          </button>
        </div>
      ))}
    </div>
  );
}
