import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, Phone, MessageCircle, CheckCircle2, PhoneOff, StickyNote, Search } from 'lucide-react';
import { supabase } from '../lib/supabase';

const KIND = 'followup_log';
const CYCLE_DAYS = 14; // بعد كام يوم الشخص يرجع «لسه ما اتفقدش»
const DEFAULT_TPL = 'سلام ونعمة يا {الاسم} ❤️ افتقدناك وكنا عايزين نطمّن عليك. ربنا يحفظك، ونتمنى نشوفك قريب.';
const TPL_KEY = 'church_followup_template_v1';
const STATUS = {
  done: { label: 'تم الافتقاد', cls: 'bg-emerald-100 text-emerald-900', icon: '✅' },
  no_answer: { label: 'لا رد', cls: 'bg-amber-100 text-amber-900', icon: '📵' },
  note: { label: 'ملاحظة', cls: 'bg-blue-100 text-blue-900', icon: '📝' }
};

const parse = (r) => { try { return { ...JSON.parse(r.body || '{}'), row_id: r.id, created_at: r.created_at }; } catch { return null; } };
const daysAgo = (iso) => Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
const fmt = (iso) => { try { return new Date(iso).toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'short' }); } catch { return ''; } };

export default function FollowUpBoard({ members, needsIds, getInsights, getPhone, servant, scopeLabel, initialSource = 'needs', onClose }) {
  const [logs, setLogs] = useState([]);
  const [loadErr, setLoadErr] = useState('');
  const [source, setSource] = useState(initialSource);
  const [flt, setFlt] = useState('todo');
  const [q, setQ] = useState('');
  const [tpl, setTpl] = useState(() => { try { return localStorage.getItem(TPL_KEY) || DEFAULT_TPL; } catch { return DEFAULT_TPL; } });
  const [showTpl, setShowTpl] = useState(false);
  const [busy, setBusy] = useState(null);

  const load = async () => {
    const { data, error } = await supabase.from('church_public_content').select('id,body,created_at').eq('kind', KIND)
      .order('created_at', { ascending: false }).limit(3000);
    if (error) { setLoadErr(error.message || 'تعذر تحميل سجل الافتقاد'); return; }
    setLoadErr('');
    setLogs((data || []).map(parse).filter(Boolean));
  };
  useEffect(() => { load(); }, []);

  const lastBy = useMemo(() => {
    const m = new Map();
    logs.forEach((l) => { const k = String(l.member_id); if (!m.has(k)) m.set(k, l); });
    return m;
  }, [logs]);

  const needsSet = useMemo(() => new Set(needsIds.map(String)), [needsIds]);
  const base = source === 'needs' ? members.filter((m) => needsSet.has(String(m.id))) : members;
  const stateOf = (m) => {
    const l = lastBy.get(String(m.id));
    if (!l || daysAgo(l.at || l.created_at) > CYCLE_DAYS) return 'todo';
    return l.status === 'done' ? 'done' : l.status === 'no_answer' ? 'no_answer' : 'todo';
  };
  const counts = { todo: 0, done: 0, no_answer: 0 };
  base.forEach((m) => { counts[stateOf(m)] += 1; });

  const list = base.filter((m) => {
    if (flt !== 'all' && stateOf(m) !== flt) return false;
    const t = q.trim();
    return !t || [m.full_name, m.phone, m.assigned_class].some((x) => String(x || '').includes(t));
  });

  const saveTpl = (v) => { setTpl(v); try { localStorage.setItem(TPL_KEY, v); } catch { /* ignore */ } };

  const record = async (m, status, note = '') => {
    setBusy(m.id);
    const entry = { member_id: String(m.id), name: m.full_name, status, note, by: servant?.full_name || '', by_id: String(servant?.id || ''), at: new Date().toISOString() };
    const { error } = await supabase.from('church_public_content').insert([{ kind: KIND, title: String(m.id), body: JSON.stringify(entry), location: 'hidden', sort_order: 0 }]);
    setBusy(null);
    if (error) return alert('تعذر حفظ الافتقاد: ' + (error.message || ''));
    setLogs((prev) => [{ ...entry, created_at: entry.at }, ...prev]);
  };
  const addNote = (m) => {
    const note = window.prompt(`ملاحظة عن ${m.full_name}:`);
    if (note && note.trim()) record(m, 'note', note.trim());
  };

  const TABS = [['todo', `لسه ما اتفقدوش (${counts.todo})`], ['done', `تم افتقادهم (${counts.done})`], ['no_answer', `لا رد (${counts.no_answer})`], ['all', `الكل (${base.length})`]];

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  return createPortal(
    <div className="fixed inset-0 z-[400] bg-[#f5f3ee] text-gray-900 overflow-y-auto" dir="rtl">
      <div className="sticky top-0 z-10 text-white p-3 flex items-center gap-3 bg-linear-to-l from-[#7a1c24] to-[#a8404b] shadow">
        <button type="button" onClick={onClose} className="p-2 bg-white/20 hover:bg-white/30 rounded-xl cursor-pointer"><ArrowRight size={18} /></button>
        <div className="min-w-0 flex-1">
          <h2 className="font-black text-base">📞 الافتقاد</h2>
          <p className="text-[11px] opacity-85 truncate">{scopeLabel}</p>
        </div>
      </div>

      <div className="max-w-3xl mx-auto p-3 space-y-3 pb-16">
        <div className="grid grid-cols-3 gap-2 text-center font-black">
          <div className="bg-white rounded-2xl border p-3"><div className="text-xl text-red-700">{counts.todo}</div><div className="text-[10px] text-gray-500">لسه ما اتفقدوش</div></div>
          <div className="bg-white rounded-2xl border p-3"><div className="text-xl text-emerald-700">{counts.done}</div><div className="text-[10px] text-gray-500">تم افتقادهم</div></div>
          <div className="bg-white rounded-2xl border p-3"><div className="text-xl text-amber-700">{counts.no_answer}</div><div className="text-[10px] text-gray-500">لا رد</div></div>
        </div>

        <div className="bg-white rounded-3xl border p-3 space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            {[['needs', `📞 يحتاجون افتقاد (${needsIds.length})`], ['all', `👥 مخدومين فصلي (${members.length})`]].map(([k, l]) => (
              <button key={k} type="button" onClick={() => setSource(k)}
                className={`p-2.5 rounded-xl text-xs font-black cursor-pointer border-2 ${source === k ? 'text-white border-[#7a1c24]' : 'bg-white border-gray-200 text-gray-900'}`}
                style={source === k ? { background: 'var(--ui-sel-bg, #7a1c24)' } : undefined}>{l}</button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {TABS.map(([k, l]) => (
              <button key={k} type="button" onClick={() => setFlt(k)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-black cursor-pointer border ${flt === k ? 'bg-[#f9ecee] border-[#7a1c24] text-[#7a1c24]' : 'bg-white border-gray-200 text-gray-700'}`}>{l}</button>
            ))}
          </div>
          <div className="relative">
            <Search size={14} className="absolute right-3 top-3 text-gray-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث بالاسم أو الموبايل" className="w-full p-2.5 pr-9 border rounded-xl bg-gray-50 text-xs font-bold" />
          </div>
          <button type="button" onClick={() => setShowTpl((v) => !v)} className="text-[11px] font-black text-[#7a1c24] cursor-pointer">✏️ {showTpl ? 'إخفاء' : 'تعديل'} الرسالة الجاهزة للواتس</button>
          {showTpl && (
            <div className="space-y-1.5">
              <textarea rows={3} value={tpl} onChange={(e) => saveTpl(e.target.value)} className="w-full p-2.5 border rounded-xl text-xs font-bold bg-gray-50" />
              <p className="text-[10px] text-gray-500 font-bold">اكتب {'{الاسم}'} مكان اسم الشخص. بتتحفظ على جهازك.</p>
            </div>
          )}
        </div>

        {loadErr && <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs font-bold">⚠️ تعذر تحميل سجل الافتقاد: {loadErr}</div>}

        {list.length === 0 && <div className="bg-white rounded-3xl border p-8 text-center text-gray-500 text-xs font-bold">{flt === 'todo' ? 'مفيش حد لسه محتاج افتقاد في القسم ده 🎉' : 'لا نتائج.'}</div>}

        {list.map((m) => {
          const ins = getInsights(m.id);
          const last = lastBy.get(String(m.id));
          const ph = getPhone(m);
          const digits = ph ? String(ph).replace(/\D/g, '') : '';
          const msg = tpl.replaceAll('{الاسم}', (m.full_name || '').split(' ')[0] || '');
          const st = stateOf(m);
          return (
            <div key={m.id} className={`bg-white rounded-3xl border-2 p-3.5 space-y-2 ${st === 'done' ? 'border-emerald-300' : st === 'no_answer' ? 'border-amber-300' : 'border-gray-200'}`}>
              <div className="flex flex-wrap items-center gap-2">
                <strong className="text-sm text-gray-900">{m.full_name}</strong>
                {m.assigned_class && <span className="px-2 py-0.5 bg-red-50 text-[#7a1c24] rounded-lg text-[10px] font-bold">⛪ {m.assigned_class}</span>}
                <span className={`mr-auto px-2 py-0.5 rounded-lg text-[10px] font-black ${st === 'done' ? 'bg-emerald-100 text-emerald-900' : st === 'no_answer' ? 'bg-amber-100 text-amber-900' : 'bg-red-100 text-red-800'}`}>
                  {st === 'done' ? '✅ تم الافتقاد' : st === 'no_answer' ? '📵 لا رد' : 'لسه'}
                </span>
              </div>
              <span className={`inline-block px-2 py-0.5 rounded-lg text-[10px] font-bold ${ins.badgeColor}`}>{ins.label}</span>
              <div className="text-[11px] font-bold text-gray-600">{ph ? `📞 ${ph}${m.phone ? '' : ' (ولي الأمر)'}` : 'لا يوجد رقم'}</div>
              {last && (
                <div className={`text-[11px] font-bold rounded-xl px-2.5 py-1.5 ${STATUS[last.status]?.cls || 'bg-gray-100'}`}>
                  {STATUS[last.status]?.icon} آخر: {STATUS[last.status]?.label} • {fmt(last.at || last.created_at)}{last.by ? ` • ${last.by}` : ''}{last.note ? ` — ${last.note}` : ''}
                </div>
              )}
              <div className="grid grid-cols-2 gap-1.5">
                {digits ? <a href={`tel:${digits}`} className="px-2 py-2 bg-gray-100 hover:bg-gray-200 rounded-xl font-black text-xs flex items-center justify-center gap-1"><Phone size={13} /> اتصال</a> : <span />}
                {digits ? <a href={`https://wa.me/2${digits}?text=${encodeURIComponent(msg)}`} target="_blank" rel="noreferrer" className="px-2 py-2 bg-green-600 hover:bg-green-700 text-white rounded-xl font-black text-xs flex items-center justify-center gap-1"><MessageCircle size={13} /> واتس برسالة جاهزة</a> : <span />}
                <button type="button" disabled={busy === m.id} onClick={() => record(m, 'done')} className="px-2 py-2 bg-emerald-50 text-emerald-900 border border-emerald-200 rounded-xl font-black text-xs flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"><CheckCircle2 size={13} /> تم الافتقاد</button>
                <button type="button" disabled={busy === m.id} onClick={() => record(m, 'no_answer')} className="px-2 py-2 bg-amber-50 text-amber-900 border border-amber-200 rounded-xl font-black text-xs flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"><PhoneOff size={13} /> لا رد</button>
              </div>
              <button type="button" onClick={() => addNote(m)} className="w-full px-2 py-1.5 bg-blue-50 text-blue-900 rounded-xl font-black text-[11px] flex items-center justify-center gap-1 cursor-pointer"><StickyNote size={12} /> إضافة ملاحظة</button>
            </div>
          );
        })}
      </div>
    </div>,
    document.body
  );
}
