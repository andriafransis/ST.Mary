import { useState, useEffect, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import { eventsOn, KIND_STYLE, copticLabel, iso } from '../lib/copticCalendar';
import { openPrintWindow, escapeHtml } from '../lib/printWindow';
import GroupMessages from './GroupMessages';

const TABS = [
  { id: 'calendar', icon: '📅', label: 'التقويم الكنسي', hint: 'صيام وأعياد ومواسم' },
  { id: 'library', icon: '📚', label: 'المكتبة والوسائط', hint: 'كتب وعظات وبث' },
  { id: 'reports', icon: '📈', label: 'تقارير الكاهن', hint: 'نمو الحضور والغياب والمناطق' },
  { id: 'honors', icon: '🏅', label: 'الأوائل والتكريم', hint: 'تقييم وشهادات تكريم' },
  { id: 'messages', icon: '💬', label: 'رسائل للفصول', hint: 'واتساب جماعي بقوالب' }
];
const TILE = { background: 'var(--ui-icon-bg, linear-gradient(135deg,#f0cf7a,#c8962e))', color: 'var(--ui-icon-fg, #4a0e13)', borderRadius: 'var(--ui-icon-radius, 0.75rem)', border: 'var(--ui-icon-border, none)', boxShadow: 'var(--ui-icon-shadow, none)' };
const SEL = { background: 'var(--ui-sel-bg, linear-gradient(to left,#7a1c24,#a8404b))' };
const Step = ({ n, children }) => (
  <h3 className="text-sm font-black text-[#7a1c24] flex items-center gap-2"><span className="w-6 h-6 rounded-full bg-[#7a1c24] text-white text-xs flex items-center justify-center">{n}</span>{children}</h3>
);
const MONTHS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const DAYS_AR = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];

// ───────────── التقويم ─────────────
function CalendarTab() {
  const today = new Date();
  const [cur, setCur] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [sel, setSel] = useState(iso(today));
  const first = cur.getDay();
  const dim = new Date(cur.getFullYear(), cur.getMonth() + 1, 0).getDate();
  const cells = [...Array(first).fill(null), ...Array.from({ length: dim }, (_, i) => new Date(cur.getFullYear(), cur.getMonth(), i + 1))];
  const evs = (d) => eventsOn(d);
  const selDate = new Date(sel + 'T12:00:00');
  const selEvs = evs(selDate);
  const todayEvs = evs(today);
  const fasting = todayEvs.some((e) => e.kind === 'fast' || e.kind === 'weekly');
  const monthList = useMemo(() => {
    const seen = new Map();
    for (let i = 1; i <= dim; i++) {
      const d = new Date(cur.getFullYear(), cur.getMonth(), i);
      evs(d).filter((e) => e.kind === 'major' || e.kind === 'feast' || e.kind === 'season').forEach((e) => { if (!seen.has(e.name)) seen.set(e.name, { ...e, day: i }); });
    }
    return [...seen.values()];
  }, [cur]); // eslint-disable-line

  return (
    <div className="space-y-3">
      <div className="rounded-3xl p-4 text-white" style={SEL}>
        <div className="text-xs opacity-80">النهارده — {copticLabel(today)}</div>
        <div className="text-base font-black mt-1">{fasting ? '🌿 يوم صيام' : '🍽️ يوم إفطار'}</div>
        <div className="text-xs mt-1 font-bold">{todayEvs.length ? todayEvs.map((e) => e.name).join(' • ') : 'لا مناسبة خاصة'}</div>
      </div>
      <div className="grid lg:grid-cols-3 gap-3">
        <div className="lg:col-span-2 bg-white p-4 rounded-3xl border shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <button type="button" onClick={() => setCur(new Date(cur.getFullYear(), cur.getMonth() - 1, 1))} className="px-3 py-1.5 rounded-xl bg-gray-100 font-black cursor-pointer">‹ السابق</button>
            <strong className="text-sm">{MONTHS_AR[cur.getMonth()]} {cur.getFullYear()}</strong>
            <button type="button" onClick={() => setCur(new Date(cur.getFullYear(), cur.getMonth() + 1, 1))} className="px-3 py-1.5 rounded-xl bg-gray-100 font-black cursor-pointer">التالي ›</button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-black text-gray-500">{DAYS_AR.map((d) => <div key={d}>{d}</div>)}</div>
          <div className="grid grid-cols-7 gap-1">
            {cells.map((d, i) => {
              if (!d) return <div key={i} />;
              const list = evs(d);
              const top = list.find((e) => e.kind === 'major') || list.find((e) => e.kind === 'feast') || list.find((e) => e.kind === 'season') || list.find((e) => e.kind === 'fast') || list[0];
              const on = iso(d) === sel;
              const isToday = iso(d) === iso(today);
              return (
                <button key={i} type="button" onClick={() => setSel(iso(d))}
                  className={`min-h-14 p-1 rounded-xl border text-[10px] font-bold cursor-pointer flex flex-col items-center ${on ? 'text-white border-[#7a1c24]' : isToday ? 'border-[#c8962e] bg-amber-50' : 'bg-white border-gray-200'}`}
                  style={on ? SEL : undefined}>
                  <span className="text-xs font-black">{d.getDate()}</span>
                  <span className={on ? 'opacity-80' : 'text-gray-400'}>{copticLabel(d).split(' ')[0]}</span>
                  {top && <span className="w-2 h-2 rounded-full mt-0.5" style={{ background: on ? '#fff' : KIND_STYLE[top.kind].color }} />}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-2 text-[10px] font-bold">
            {Object.values(KIND_STYLE).map((k) => <span key={k.label} className="flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-full inline-block" style={{ background: k.color }} />{k.label}</span>)}
          </div>
        </div>
        <div className="space-y-3">
          <div className="bg-white p-4 rounded-3xl border shadow-sm space-y-2">
            <Step n={1}>{selDate.getDate()} {MONTHS_AR[selDate.getMonth()]} — {copticLabel(selDate)}</Step>
            {selEvs.length === 0 && <div className="text-xs text-gray-400 font-bold">لا مناسبة خاصة في اليوم ده.</div>}
            {selEvs.map((e, i) => (
              <div key={i} className="flex items-center gap-2 p-2 rounded-xl text-xs font-black" style={{ background: KIND_STYLE[e.kind].color + '18', color: KIND_STYLE[e.kind].color }}>
                <span>{KIND_STYLE[e.kind].icon}</span>{e.name}
              </div>
            ))}
          </div>
          <div className="bg-white p-4 rounded-3xl border shadow-sm space-y-2">
            <Step n={2}>أعياد ومواسم الشهر</Step>
            {monthList.length === 0 && <div className="text-xs text-gray-400 font-bold">لا أعياد في الشهر ده.</div>}
            {monthList.map((e) => <div key={e.name} className="text-xs font-bold flex gap-2"><span className="text-gray-400 w-6">{e.day}</span>{e.name}</div>)}
          </div>
        </div>
      </div>
      <p className="text-[10px] text-gray-400 font-bold">الصيام والأعياد محسوبة تلقائيًا على التقويم القبطي وعيد القيامة. راجعها مع أبونا قبل الاعتماد في الإعلانات.</p>
    </div>
  );
}

// ───────────── المكتبة ─────────────
const LIB_KIND = 'library_item';
const LIB_TYPES = { book: { l: 'كتاب', i: '📖' }, audio: { l: 'عظة صوتية', i: '🎧' }, video: { l: 'فيديو', i: '🎬' }, live: { l: 'بث مباشر', i: '📺' }, doc: { l: 'ملف / PDF', i: '📄' } };
function LibraryTab({ canEdit }) {
  const [items, setItems] = useState([]);
  const [type, setType] = useState('all');
  const [q, setQ] = useState('');
  const [form, setForm] = useState(null);
  const [msg, setMsg] = useState('');
  const load = async () => {
    const { data } = await supabase.from('church_public_content').select('*').eq('kind', LIB_KIND).order('created_at', { ascending: false });
    setItems((data || []).map((r) => { let b = {}; try { b = JSON.parse(r.body || '{}'); } catch { /* ignore */ } return { id: r.id, title: r.title, url: r.url || '', ...b }; }));
  };
  useEffect(() => { load(); }, []);
  const shown = items.filter((x) => (type === 'all' || x.type === type) && (!q || `${x.title} ${x.author || ''} ${x.category || ''}`.includes(q)));
  const save = async () => {
    if (!form?.title?.trim()) return setMsg('اكتب العنوان');
    const body = JSON.stringify({ type: form.type || 'book', author: form.author || '', category: form.category || '', desc: form.desc || '' });
    const row = { kind: LIB_KIND, title: form.title.trim(), body, url: form.url || null, location: 'hidden', sort_order: 0 };
    const res = form.id
      ? await supabase.from('church_public_content').update({ title: row.title, body, url: row.url }).eq('id', form.id).select('id')
      : await supabase.from('church_public_content').insert([row]).select('id');
    if (res.error || !res.data?.length) return setMsg('❌ ' + (res.error?.message || 'لم يتم الحفظ'));
    setForm(null); setMsg(''); load();
  };
  const del = async (id) => {
    if (!window.confirm('حذف العنصر؟')) return;
    const { error } = await supabase.from('church_public_content').delete().eq('id', id);
    if (error) alert(error.message); else load();
  };
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {[['all', { l: 'الكل', i: '📚' }], ...Object.entries(LIB_TYPES)].map(([k, v]) => {
          const on = type === k;
          const n = k === 'all' ? items.length : items.filter((x) => x.type === k).length;
          return (
            <button key={k} type="button" onClick={() => setType(k)} className={`p-3 rounded-2xl border-2 text-right cursor-pointer flex items-center gap-2 ${on ? 'text-white border-[#7a1c24] shadow-lg' : 'bg-white border-gray-200 hover:bg-[#f9ecee]'}`} style={on ? SEL : undefined}>
              <span className="w-10 h-10 flex items-center justify-center text-lg shrink-0" style={TILE}>{v.i}</span>
              <span><strong className="block text-xs">{v.l}</strong><span className={`text-[11px] ${on ? 'text-white/80' : 'text-gray-500'}`}>{n}</span></span>
            </button>
          );
        })}
      </div>
      {items.filter((x) => x.type === 'live' && x.url).map((x) => (
        <a key={x.id} href={x.url} target="_blank" rel="noreferrer" className="flex items-center gap-3 p-3 rounded-2xl text-white font-black text-sm" style={SEL}>
          <span className="w-11 h-11 flex items-center justify-center text-xl" style={TILE}>📺</span>
          <span className="flex-1">{x.title}<span className="block text-[11px] opacity-80 font-bold">اضغط لفتح البث المباشر</span></span>
          <span className="px-3 py-1 rounded-lg bg-white/20 text-xs">افتح ▶</span>
        </a>
      ))}
      <div className="flex flex-wrap gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث بالعنوان أو المؤلف أو التصنيف..." className="flex-1 min-w-48 p-2.5 border rounded-xl bg-white text-xs font-bold" />
        {canEdit && <button type="button" onClick={() => setForm({ type: 'book' })} style={{ background: 'linear-gradient(135deg,#f0cf7a,#c8962e)', color: '#4a0e13' }} className="px-4 py-2.5 rounded-xl font-black text-xs cursor-pointer">+ إضافة للمكتبة</button>}
      </div>
      {form && (
        <div className="bg-white p-4 rounded-3xl border shadow-sm space-y-2 text-xs font-bold">
          <Step n={1}>{form.id ? 'تعديل عنصر' : 'عنصر جديد'}</Step>
          <div className="grid sm:grid-cols-2 gap-2">
            <input placeholder="العنوان *" className="p-2.5 border rounded-xl" value={form.title || ''} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <select className="p-2.5 border rounded-xl bg-white" value={form.type || 'book'} onChange={(e) => setForm({ ...form, type: e.target.value })}>{Object.entries(LIB_TYPES).map(([k, v]) => <option key={k} value={k}>{v.l}</option>)}</select>
            <input placeholder="المؤلف / المتكلم" className="p-2.5 border rounded-xl" value={form.author || ''} onChange={(e) => setForm({ ...form, author: e.target.value })} />
            <input placeholder="التصنيف (عقيدة، سير قديسين...)" className="p-2.5 border rounded-xl" value={form.category || ''} onChange={(e) => setForm({ ...form, category: e.target.value })} />
            <input placeholder="الرابط (يوتيوب / درايف / بث مباشر)" className="sm:col-span-2 p-2.5 border rounded-xl" value={form.url || ''} onChange={(e) => setForm({ ...form, url: e.target.value })} />
            <textarea placeholder="وصف مختصر" rows={2} className="sm:col-span-2 p-2.5 border rounded-xl" value={form.desc || ''} onChange={(e) => setForm({ ...form, desc: e.target.value })} />
          </div>
          <div className="flex gap-2 items-center"><button type="button" onClick={save} className="px-5 py-2.5 rounded-xl bg-[#7a1c24] text-white font-black cursor-pointer">حفظ</button><button type="button" onClick={() => { setForm(null); setMsg(''); }} className="px-4 py-2.5 rounded-xl bg-gray-100 font-black cursor-pointer">إلغاء</button>{msg && <span>{msg}</span>}</div>
        </div>
      )}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {shown.map((x) => {
          const t = LIB_TYPES[x.type] || LIB_TYPES.book;
          return (
            <div key={x.id} className="bg-white p-3 rounded-2xl border shadow-sm flex gap-2.5 text-xs">
              <span className="w-11 h-11 flex items-center justify-center text-xl shrink-0" style={TILE}>{t.i}</span>
              <div className="min-w-0 flex-1">
                <strong className="block truncate">{x.title}</strong>
                <span className="text-gray-500 font-bold">{t.l}{x.author ? ' • ' + x.author : ''}{x.category ? ' • ' + x.category : ''}</span>
                {x.desc && <p className="text-gray-500 mt-1 line-clamp-2">{x.desc}</p>}
                <div className="flex gap-1.5 mt-2">
                  {x.url && <a href={x.url} target="_blank" rel="noreferrer" className="px-3 py-1 rounded-lg bg-[#7a1c24] text-white font-black">فتح</a>}
                  {canEdit && <button type="button" onClick={() => setForm(x)} className="px-3 py-1 rounded-lg bg-gray-100 font-black cursor-pointer">تعديل</button>}
                  {canEdit && <button type="button" onClick={() => del(x.id)} className="px-3 py-1 rounded-lg bg-red-50 text-red-700 font-black cursor-pointer">حذف</button>}
                </div>
              </div>
            </div>
          );
        })}
        {shown.length === 0 && <div className="sm:col-span-3 text-center text-gray-400 font-bold py-8 text-xs">المكتبة فاضية{canEdit ? ' — ابدأ بإضافة أول عنصر' : ''}.</div>}
      </div>
    </div>
  );
}

// ───────────── بيانات الحضور (مشتركة للتقارير والتكريم) ─────────────
function useActivities() {
  const [rows, setRows] = useState(null);
  useEffect(() => {
    const since = new Date(Date.now() - 400 * 86400000).toISOString().slice(0, 10);
    supabase.from('member_activities').select('member_id,activity_date,attended,status_code').gte('activity_date', since).limit(20000)
      .then(({ data }) => setRows(data || []));
  }, []);
  return rows;
}
const weekStart = (s) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() - d.getDay()); return iso(d); };

// ───────────── تقارير الكاهن ─────────────
function ReportsTab({ users }) {
  const acts = useActivities();
  const [weeks, setWeeks] = useState(6);
  const [cls, setCls] = useState('all');
  const [fams, setFams] = useState([]);
  const [area, setArea] = useState('');
  useEffect(() => { supabase.from('pastoral_families').select('id,case_number,head_name,area,poverty_level').then(({ data }) => setFams(data || [])); }, []);
  const members = useMemo(() => (users || []).filter((u) => u.role === 'member' && !u.is_deceased), [users]);
  const classes = useMemo(() => [...new Set(members.map((m) => (m.assigned_class || '').trim()).filter(Boolean))], [members]);

  const trend = useMemo(() => {
    if (!acts) return [];
    const map = new Map();
    acts.filter((a) => a.attended).forEach((a) => { const w = weekStart(a.activity_date); if (!map.has(w)) map.set(w, new Set()); map.get(w).add(a.member_id); });
    const out = [];
    const t = new Date();
    t.setDate(t.getDate() - t.getDay());
    for (let i = 15; i >= 0; i--) { const d = new Date(t); d.setDate(d.getDate() - i * 7); const k = iso(d); out.push({ k, n: map.get(k)?.size || 0 }); }
    return out;
  }, [acts]);
  const max = Math.max(1, ...trend.map((t) => t.n));

  const chronic = useMemo(() => {
    if (!acts) return [];
    const last = new Map();
    acts.filter((a) => a.attended).forEach((a) => { if (!last.get(a.member_id) || a.activity_date > last.get(a.member_id)) last.set(a.member_id, a.activity_date); });
    const cutoff = iso(new Date(Date.now() - weeks * 7 * 86400000));
    return members
      .filter((m) => cls === 'all' || (m.assigned_class || '').trim() === cls)
      .map((m) => ({ m, last: last.get(m.id) || null }))
      .filter((x) => !x.last || x.last < cutoff)
      .sort((a, b) => (a.last || '') .localeCompare(b.last || ''));
  }, [acts, members, weeks, cls]);

  const areas = useMemo(() => {
    const map = new Map();
    fams.forEach((f) => { const a = (f.area || 'غير محدد').trim() || 'غير محدد'; if (!map.has(a)) map.set(a, []); map.get(a).push(f); });
    return [...map.entries()].sort((a, b) => b[1].length - a[1].length);
  }, [fams]);
  const amax = Math.max(1, ...areas.map(([, l]) => l.length));

  if (acts === null) return <div className="p-6 text-center text-xs text-gray-400 font-bold">جاري تحميل الأرقام...</div>;
  return (
    <div className="space-y-3">
      <div className="bg-white p-4 rounded-3xl border shadow-sm space-y-3">
        <Step n={1}>نمو الحضور — آخر 16 أسبوع (عدد الحاضرين المختلفين)</Step>
        <div className="flex items-end gap-1 h-36">
          {trend.map((t) => (
            <div key={t.k} className="flex-1 flex flex-col items-center justify-end h-full gap-1" title={`${t.k}: ${t.n}`}>
              <span className="text-[9px] font-black text-gray-500">{t.n || ''}</span>
              <div className="w-full rounded-t-lg" style={{ height: `${(t.n / max) * 100}%`, minHeight: t.n ? 4 : 1, background: 'var(--ui-sel-bg, linear-gradient(to top,#7a1c24,#a8404b))' }} />
              <span className="text-[8px] text-gray-400">{t.k.slice(5)}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="bg-white p-4 rounded-3xl border shadow-sm space-y-3 text-xs font-bold">
        <Step n={2}>الغياب المزمن</Step>
        <div className="flex flex-wrap gap-2 items-center">
          <label className="flex items-center gap-1">غايبين من أكتر من
            <select value={weeks} onChange={(e) => setWeeks(Number(e.target.value))} className="p-1.5 border rounded-lg bg-white">{[3, 4, 6, 8, 12].map((w) => <option key={w} value={w}>{w} أسابيع</option>)}</select>
          </label>
          <select value={cls} onChange={(e) => setCls(e.target.value)} className="p-1.5 border rounded-lg bg-white"><option value="all">كل الفصول</option>{classes.map((c) => <option key={c} value={c}>{c}</option>)}</select>
          <span className="px-3 py-1 rounded-xl bg-[#f9ecee] text-[#7a1c24] font-black">{chronic.length} مخدوم</span>
        </div>
        <div className="grid sm:grid-cols-2 gap-2 max-h-72 overflow-y-auto">
          {chronic.slice(0, 120).map(({ m, last }) => (
            <div key={m.id} className="p-2.5 rounded-2xl border bg-white flex items-center gap-2">
              <span className="w-9 h-9 flex items-center justify-center text-base shrink-0" style={TILE}>👤</span>
              <span className="min-w-0 flex-1"><strong className="block truncate">{m.full_name}</strong><span className="text-gray-500">{m.assigned_class || '—'}</span></span>
              <span className="text-[10px] text-red-700 font-black">{last ? 'آخر حضور ' + last : 'لم يسجَّل حضور'}</span>
            </div>
          ))}
          {chronic.length === 0 && <div className="sm:col-span-2 text-center text-emerald-700 py-4">مفيش حد منقطع في المدة دي 🎉</div>}
        </div>
      </div>
      <div className="bg-white p-4 rounded-3xl border shadow-sm space-y-3 text-xs font-bold">
        <Step n={3}>توزيع الأسر على المناطق (اضغط على منطقة)</Step>
        <div className="space-y-1.5">
          {areas.map(([a, list]) => (
            <button key={a} type="button" onClick={() => setArea(area === a ? '' : a)} className={`w-full flex items-center gap-2 p-2 rounded-xl border cursor-pointer text-right ${area === a ? 'border-[#7a1c24] bg-[#f9ecee]' : 'bg-white'}`}>
              <span className="w-28 truncate">{a}</span>
              <span className="flex-1 h-3 rounded-full bg-gray-100 overflow-hidden"><span className="block h-full rounded-full" style={{ width: `${(list.length / amax) * 100}%`, ...SEL }} /></span>
              <span className="w-8 text-center font-black">{list.length}</span>
            </button>
          ))}
          {areas.length === 0 && <div className="text-gray-400 text-center py-3">لا توجد أسر مسجلة.</div>}
        </div>
        {area && (
          <div className="grid sm:grid-cols-2 gap-1.5">
            {(areas.find(([a]) => a === area)?.[1] || []).map((f) => <div key={f.id} className="p-2 rounded-xl bg-gray-50 border flex gap-2"><span className="px-2 py-0.5 bg-gray-900 text-white rounded-lg text-[10px]">#{f.case_number}</span>{f.head_name}</div>)}
          </div>
        )}
        <p className="text-[10px] text-gray-400">الخريطة هنا بالأعمدة حسب المنطقة المكتوبة في ملف الأسرة. خريطة جغرافية حقيقية محتاجة إحداثيات (GPS) لكل أسرة.</p>
      </div>
    </div>
  );
}

// ───────────── الأوائل والتكريم ─────────────
function HonorsTab({ users, churchName }) {
  const acts = useActivities();
  const members = useMemo(() => (users || []).filter((u) => u.role === 'member' && !u.is_deceased), [users]);
  const classes = useMemo(() => [...new Set(members.map((m) => (m.assigned_class || '').trim()).filter(Boolean))], [members]);
  const now = new Date();
  const [cls, setCls] = useState('');
  const [period, setPeriod] = useState('month');
  const [month, setMonth] = useState(iso(now).slice(0, 7));
  const [title, setTitle] = useState('شهادة تكريم');
  const [reason, setReason] = useState('تقديرًا لمواظبته والتزامه في حضور الاجتماعات');
  const [priest, setPriest] = useState('');
  useEffect(() => { if (!cls && classes[0]) setCls(classes[0]); }, [classes]); // eslint-disable-line

  const ranking = useMemo(() => {
    if (!acts || !cls) return [];
    const ids = new Map(members.filter((m) => (m.assigned_class || '').trim() === cls).map((m) => [m.id, m]));
    const inRange = (d) => (period === 'month' ? d.startsWith(month) : d.startsWith(month.slice(0, 4)));
    const score = new Map();
    acts.forEach((a) => { if (ids.has(a.member_id) && a.attended && inRange(a.activity_date)) score.set(a.member_id, (score.get(a.member_id) || 0) + 1); });
    return [...ids.values()].map((m) => ({ m, n: score.get(m.id) || 0 })).sort((a, b) => b.n - a.n || a.m.full_name.localeCompare(b.m.full_name, 'ar'));
  }, [acts, members, cls, period, month]);

  const printCert = (m, n) => {
    const css = `@page{size:A4 landscape;margin:10mm} body{margin:0;font-family:'Cairo','Tahoma',sans-serif;color:#4a0e13}
    .c{border:6px double #c8962e;border-radius:6mm;height:186mm;box-sizing:border-box;padding:12mm 16mm;text-align:center;display:flex;flex-direction:column;justify-content:space-between;background:#fffdf6}
    h1{font-size:38pt;margin:0;color:#7a1c24} .n{font-size:30pt;font-weight:900;color:#7a1c24;border-bottom:2px solid #c8962e;display:inline-block;padding:0 14mm 2mm}
    .t{font-size:15pt;line-height:1.9} .f{display:flex;justify-content:space-around;font-size:13pt}`;
    const html = `<div class="c"><div><div style="font-size:14pt">${escapeHtml(churchName || 'الكنيسة')}</div><h1>✝ ${escapeHtml(title)} ✝</h1></div>
    <div class="t">يُمنح هذا التكريم للمخدوم/ة<br/><span class="n">${escapeHtml(m.full_name)}</span><br/>${escapeHtml(reason)}<br/>فصل ${escapeHtml(cls)} — عدد مرات الحضور: ${n}</div>
    <div class="f"><div>التاريخ: ${escapeHtml(new Date().toLocaleDateString('ar-EG'))}</div><div>${priest ? 'الأب الكاهن: ' + escapeHtml(priest) : '&nbsp;'}<br/>التوقيع: ................</div></div></div>`;
    openPrintWindow('شهادة تكريم', html, css);
  };
  const medals = ['🥇', '🥈', '🥉'];
  if (acts === null) return <div className="p-6 text-center text-xs text-gray-400 font-bold">جاري تحميل الأرقام...</div>;
  return (
    <div className="space-y-3 text-xs font-bold">
      <div className="bg-white p-4 rounded-3xl border shadow-sm space-y-2.5">
        <Step n={1}>اختر الفصل والفترة</Step>
        <div className="flex flex-wrap gap-2 items-center">
          <select value={cls} onChange={(e) => setCls(e.target.value)} className="p-2 border rounded-xl bg-white">{classes.map((c) => <option key={c} value={c}>{c}</option>)}</select>
          <select value={period} onChange={(e) => setPeriod(e.target.value)} className="p-2 border rounded-xl bg-white"><option value="month">شهر</option><option value="year">سنة كاملة</option></select>
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="p-2 border rounded-xl" />
        </div>
      </div>
      <div className="bg-white p-4 rounded-3xl border shadow-sm space-y-2.5">
        <Step n={2}>الترتيب حسب مرات الحضور</Step>
        <div className="grid sm:grid-cols-3 gap-2.5">
          {ranking.slice(0, 3).map((r, i) => (
            <div key={r.m.id} className="p-3 rounded-2xl text-white text-center space-y-1" style={SEL}>
              <div className="text-2xl">{medals[i]}</div><strong className="block">{r.m.full_name}</strong><span className="opacity-80">{r.n} حضور</span>
              <button type="button" onClick={() => printCert(r.m, r.n)} className="mt-1 px-3 py-1 rounded-lg bg-white/20 hover:bg-white/30 cursor-pointer">🖨️ شهادة تكريم</button>
            </div>
          ))}
        </div>
        <div className="max-h-64 overflow-y-auto space-y-1">
          {ranking.slice(3).map((r, i) => (
            <div key={r.m.id} className="flex items-center gap-2 p-2 rounded-xl border bg-white"><span className="w-6 text-gray-400">{i + 4}</span><span className="flex-1 truncate">{r.m.full_name}</span><span className="text-[#7a1c24] font-black">{r.n}</span>
              <button type="button" onClick={() => printCert(r.m, r.n)} className="px-2 py-1 rounded-lg bg-gray-100 cursor-pointer">🖨️</button></div>
          ))}
          {ranking.length === 0 && <div className="text-center text-gray-400 py-4">لا مخدومين مسجلين في الفصل ده.</div>}
        </div>
      </div>
      <div className="bg-white p-4 rounded-3xl border shadow-sm space-y-2">
        <Step n={3}>نص الشهادة</Step>
        <input value={title} onChange={(e) => setTitle(e.target.value)} className="w-full p-2.5 border rounded-xl" />
        <input value={reason} onChange={(e) => setReason(e.target.value)} className="w-full p-2.5 border rounded-xl" />
        <input value={priest} onChange={(e) => setPriest(e.target.value)} placeholder="اسم الأب الكاهن (اختياري)" className="w-full p-2.5 border rounded-xl" />
      </div>
    </div>
  );
}

export default function ChurchInsights({ users = [], canEdit = false, churchName = '', initialTab, tabs, senderName = '', messageMembers }) {
  const list = tabs ? TABS.filter((t) => tabs.includes(t.id)) : TABS;
  const [tab, setTab] = useState(initialTab || list[0].id);
  return (
    <div className="space-y-3 font-bold">
      <div className={`grid grid-cols-2 gap-2.5 ${list.length >= 5 ? 'lg:grid-cols-5' : list.length === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}>
        {list.map((t) => {
          const on = tab === t.id;
          return (
            <button key={t.id} type="button" onClick={() => setTab(t.id)} className={`p-3 rounded-2xl border-2 text-right cursor-pointer flex items-center gap-2.5 ${on ? 'text-white border-[#7a1c24] shadow-lg' : 'bg-white border-gray-200 hover:bg-[#f9ecee]'}`} style={on ? SEL : undefined}>
              <span className="w-11 h-11 flex items-center justify-center text-xl shrink-0" style={TILE}>{t.icon}</span>
              <span className="min-w-0"><strong className="block text-xs">{t.label}</strong><span className={`text-[11px] ${on ? 'text-white/80' : 'text-gray-500'}`}>{t.hint}</span></span>
            </button>
          );
        })}
      </div>
      {tab === 'calendar' && <CalendarTab />}
      {tab === 'library' && <LibraryTab canEdit={canEdit} />}
      {tab === 'reports' && <ReportsTab users={users} />}
      {tab === 'honors' && <HonorsTab users={users} churchName={churchName} />}
      {tab === 'messages' && <GroupMessages members={messageMembers || users.filter((u) => u.role === 'member' && !u.is_deceased)} senderName={senderName} />}
    </div>
  );
}
