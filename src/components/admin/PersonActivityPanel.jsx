import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { formatSeconds } from '../../lib/pageTracker';
import { ArrowRight, Clock, LogIn, MousePointerClick, LayoutGrid, Smartphone, Monitor, Plus, Pencil, Trash2, Save, Eye } from 'lucide-react';

const RANGES = [
  { id: 1, label: 'النهارده' },
  { id: 7, label: 'آخر 7 أيام' },
  { id: 30, label: 'آخر 30 يوم' },
  { id: 180, label: 'كل السجل' }
];

const ROLE_AR = { admin: 'أدمن', priest: 'كاهن', servant: 'خادم', member: 'مخدوم', parent: 'ولي أمر', people: 'شعب', worker: 'عامل' };

function startOfRange(days) {
  const d = new Date();
  if (days === 1) { d.setHours(0, 0, 0, 0); return d; }
  d.setDate(d.getDate() - days);
  return d;
}

const fmtTime = (dt) => { try { return new Date(dt).toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' }); } catch { return ''; } };
const fmtDay = (dt) => { try { return new Date(dt).toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' }); } catch { return ''; } };
const fmtFull = (dt) => { try { return new Date(dt).toLocaleString('ar-EG', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); } catch { return ''; } };

function actionIcon(a) {
  const t = a.action_type || '';
  if (t.includes('إضافة')) return Plus;
  if (t.includes('تعديل')) return Pencil;
  if (t.includes('حذف')) return Trash2;
  if (t.includes('حفظ')) return Save;
  if (t.includes('دخول')) return LogIn;
  return MousePointerClick;
}

/* صفحة متابعة شخص واحد: الوقت في كل صفحة + كل اللي عمله بالترتيب */
export default function PersonActivityPanel({ person, onBack }) {
  const [range, setRange] = useState(7);
  const [filter, setFilter] = useState('all'); // all | pages | actions
  const [views, setViews] = useState([]);
  const [actions, setActions] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [missingTable, setMissingTable] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      const from = startOfRange(range).toISOString();
      const uid = String(person.id);
      const [pv, al, us] = await Promise.all([
        supabase.from('page_views').select('*').eq('user_id', uid).gte('opened_at', from).order('opened_at', { ascending: false }).limit(1500),
        supabase.from('activity_logs').select('*').eq('user_id', person.id).gte('created_at', from).order('created_at', { ascending: false }).limit(1500),
        supabase.from('user_sessions').select('*').eq('user_id', person.id).gte('opened_at', from).order('opened_at', { ascending: false }).limit(500)
      ]);
      if (!alive) return;
      setMissingTable(Boolean(pv.error));
      setViews(pv.data || []);
      setActions(al.data || []);
      setSessions(us.data || []);
      setLoading(false);
    })();
    return () => { alive = false; };
  }, [person.id, range]);

  // لو نفس العملية اتسجلت مرتين (تسجيل يدوي + تلقائي) نعرضها مرة واحدة
  const cleanActions = useMemo(() => {
    const manual = actions.filter(a => !String(a.action_type || '').startsWith('تلقائي_'));
    return actions.filter(a => {
      if (!String(a.action_type || '').startsWith('تلقائي_')) return true;
      const t = new Date(a.created_at).getTime();
      return !manual.some(m => m.target_table === a.target_table && Math.abs(new Date(m.created_at).getTime() - t) < 15000);
    });
  }, [actions]);

  const workActions = cleanActions.filter(a => a.action_type !== 'دخول_الموقع');

  const totalPageSeconds = views.reduce((s, v) => s + (v.duration_seconds || 0), 0);
  const totalSessionSeconds = sessions.reduce((s, x) => s + (x.duration_seconds || 0), 0);

  const perPage = useMemo(() => {
    const map = new Map();
    views.forEach(v => {
      const key = v.label || v.screen;
      const cur = map.get(key) || { label: key, visits: 0, seconds: 0, last: v.opened_at };
      cur.visits += 1;
      cur.seconds += v.duration_seconds || 0;
      if (v.opened_at > cur.last) cur.last = v.opened_at;
      map.set(key, cur);
    });
    return [...map.values()].sort((a, b) => b.seconds - a.seconds);
  }, [views]);
  const maxSeconds = perPage[0]?.seconds || 1;

  const timeline = useMemo(() => {
    const items = [];
    if (filter !== 'actions') views.forEach(v => items.push({ kind: 'page', at: v.opened_at, v }));
    if (filter !== 'pages') cleanActions.forEach(a => items.push({ kind: 'action', at: a.created_at, a }));
    items.sort((x, y) => (x.at < y.at ? 1 : -1));
    const days = [];
    items.slice(0, 600).forEach(it => {
      const day = fmtDay(it.at);
      let g = days[days.length - 1];
      if (!g || g.day !== day) { g = { day, items: [] }; days.push(g); }
      g.items.push(it);
    });
    return days;
  }, [views, cleanActions, filter]);

  const devices = [...new Set(sessions.map(s => s.device_type).filter(Boolean))];

  return (
    <div className="space-y-4" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button type="button" onClick={onBack} className="px-3 py-2 bg-[#f6efe4] hover:bg-[#efe3d0] text-[#5c1319] rounded-xl text-xs font-black flex items-center gap-1 cursor-pointer shrink-0">
            <ArrowRight size={14} /> كل الأفراد
          </button>
          <div className="min-w-0">
            <h3 className="text-base font-black text-gray-900 truncate">{person.full_name}</h3>
            <p className="text-xs text-gray-500">{ROLE_AR[person.role] || person.role}{devices.length > 0 && ` • ${devices.join(' و ')}`}</p>
          </div>
        </div>
        <div className="flex w-full sm:w-auto p-1 bg-white border border-[#e4d9c6] rounded-xl gap-1 overflow-x-auto">
          {RANGES.map(r => (
            <button key={r.id} type="button" onClick={() => setRange(r.id)} className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg text-xs font-black whitespace-nowrap cursor-pointer ${range === r.id ? 'bg-[#7a1c24] text-white' : 'text-gray-700 hover:bg-[#f6efe4]'}`}>{r.label}</button>
          ))}
        </div>
      </div>

      {missingTable && (
        <div className="p-3 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 text-xs font-bold">
          جدول زيارات الصفحات مش موجود لسه. شغّل ملف supabase/activity_tracking.sql في Supabase مرة واحدة، والوقت في كل صفحة هيبدأ يتسجل من بعدها.
        </div>
      )}

      {loading ? (
        <p className="py-10 text-center text-sm text-gray-500">جاري التحميل...</p>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            {[
              { icon: LogIn, label: 'مرات الدخول', value: sessions.length },
              { icon: Clock, label: 'الوقت الكلي', value: formatSeconds(Math.max(totalSessionSeconds, totalPageSeconds)) },
              { icon: LayoutGrid, label: 'صفحات زارها', value: perPage.length },
              { icon: MousePointerClick, label: 'عمليات عملها', value: workActions.length }
            ].map(s => (
              <div key={s.label} className="bg-white border border-[#e4d9c6] rounded-2xl p-3 flex items-center gap-3">
                <span className="w-10 h-10 rounded-xl bg-[#f6efe4] text-[#7a1c24] flex items-center justify-center shrink-0"><s.icon size={19} /></span>
                <div className="min-w-0">
                  <div className="text-lg font-black text-gray-900 leading-tight">{s.value}</div>
                  <div className="text-[11px] font-bold text-gray-500">{s.label}</div>
                </div>
              </div>
            ))}
          </div>

          <section className="bg-white border border-[#e4d9c6] rounded-2xl p-3.5 space-y-2">
            <h4 className="text-sm font-black text-[#5c1319]">الوقت في كل صفحة</h4>
            {perPage.length === 0 ? (
              <p className="text-xs text-gray-500 py-3">مفيش زيارات صفحات مسجلة في الفترة دي.</p>
            ) : (
              <div className="space-y-1.5">
                {perPage.map(p => (
                  <div key={p.label} className="flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-gray-900 truncate">{p.label}</span>
                        <span className="text-gray-500 shrink-0">{p.visits} مرة</span>
                      </div>
                      <div className="h-2 rounded-full bg-[#f3ece1] mt-1 overflow-hidden">
                        <div className="h-full rounded-full bg-[#7a1c24]" style={{ width: `${Math.max(4, Math.round((p.seconds / maxSeconds) * 100))}%` }} />
                      </div>
                    </div>
                    <span className="text-xs font-black text-[#5c1319] w-16 text-left shrink-0">{formatSeconds(p.seconds)}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="bg-white border border-[#e4d9c6] rounded-2xl p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-black text-[#5c1319]">عمل إيه بالترتيب</h4>
              <div className="inline-flex p-1 bg-[#faf6ef] border border-[#e4d9c6] rounded-xl gap-1">
                {[['all', 'الكل'], ['pages', 'الصفحات'], ['actions', 'العمليات']].map(([id, label]) => (
                  <button key={id} type="button" onClick={() => setFilter(id)} className={`px-3 py-1 rounded-lg text-xs font-black cursor-pointer ${filter === id ? 'bg-[#7a1c24] text-white' : 'text-gray-700'}`}>{label}</button>
                ))}
              </div>
            </div>
            {timeline.length === 0 && <p className="text-xs text-gray-500 py-3">مفيش نشاط في الفترة دي.</p>}
            {timeline.map(g => (
              <div key={g.day} className="space-y-1.5">
                <div className="text-[12px] font-black text-gray-500 sticky top-0 bg-white py-1">{g.day}</div>
                <ol className="border-r-2 border-[#eadfcb] pr-3 space-y-1.5">
                  {g.items.map((it, i) => {
                    if (it.kind === 'page') {
                      const v = it.v;
                      const DevIcon = v.device_type === 'كمبيوتر' ? Monitor : Smartphone;
                      return (
                        <li key={`p${v.id}-${i}`} className="relative flex items-start gap-2 text-xs">
                          <span className="absolute -right-[19px] top-1.5 w-2.5 h-2.5 rounded-full bg-white border-2 border-[#c8962a]" />
                          <Eye size={14} className="text-[#a07a2c] mt-0.5 shrink-0" />
                          <span className="min-w-0 flex-1">
                            فتح <b className="text-gray-900">{v.label || v.screen}</b> وقعد <b className="text-[#5c1319]">{formatSeconds(v.duration_seconds)}</b>
                          </span>
                          <span className="text-gray-500 shrink-0 flex items-center gap-1"><DevIcon size={12} /> {fmtTime(v.opened_at)}</span>
                        </li>
                      );
                    }
                    const a = it.a;
                    const Icon = actionIcon(a);
                    const isLogin = a.action_type === 'دخول_الموقع';
                    return (
                      <li key={`a${a.id}-${i}`} className="relative flex items-start gap-2 text-xs">
                        <span className={`absolute -right-[19px] top-1.5 w-2.5 h-2.5 rounded-full ${isLogin ? 'bg-emerald-600' : 'bg-[#7a1c24]'}`} />
                        <Icon size={14} className={`${isLogin ? 'text-emerald-700' : 'text-[#7a1c24]'} mt-0.5 shrink-0`} />
                        <span className="min-w-0 flex-1 font-bold text-gray-900">{isLogin ? 'فتح البرنامج' : a.description}</span>
                        <span className="text-gray-500 shrink-0">{fmtTime(a.created_at)}</span>
                      </li>
                    );
                  })}
                </ol>
              </div>
            ))}
          </section>

          {sessions.length > 0 && (
            <section className="bg-white border border-[#e4d9c6] rounded-2xl p-3.5 space-y-2">
              <h4 className="text-sm font-black text-[#5c1319]">مرات الدخول</h4>
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead><tr className="border-b border-[#e4d9c6]"><th className="p-2">الدخول</th><th className="p-2">الجهاز</th><th className="p-2">المدة</th></tr></thead>
                  <tbody>
                    {sessions.map(s => (
                      <tr key={s.id} className="border-b border-gray-100">
                        <td className="p-2">{fmtFull(s.opened_at)}</td>
                        <td className="p-2">{s.device_type} {s.os_browser ? `• ${s.os_browser}` : ''}</td>
                        <td className="p-2 font-black text-[#5c1319]">{s.closed_at ? formatSeconds(s.duration_seconds) : 'نشط الآن'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
