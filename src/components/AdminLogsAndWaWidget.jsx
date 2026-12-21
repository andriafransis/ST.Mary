
import { useState, useEffect } from 'react';
import PersonActivityPanel from './admin/PersonActivityPanel';
import { formatSeconds } from '../lib/pageTracker';
import { supabase } from '../lib/supabase';
import { formatDuration } from '../lib/activityLogger';
import { Shield, MessageCircle, Trash2, Lock, Unlock, UserCheck, UserX, ChevronLeft, RefreshCw } from 'lucide-react';

export default function AdminLogsAndWaWidget({ currentUser, priests = [], allUsers = [], onRefreshUsers }) {
  const [tab, setTab] = useState('who_logged'); // 'who_logged' | 'sessions' | 'actions' | 'wa_perms'
  const [sessions, setSessions] = useState([]);
  const [actions, setActions] = useState([]);
  const [globalTpls, setGlobalTpls] = useState([]);
  const [search, setSearch] = useState('');
  const [tplForm, setTplForm] = useState({ category: 'افتقاد', title: '', message_body: '' });
  const [person, setPerson] = useState(null);
  const [recentSessions, setRecentSessions] = useState([]);
  const [recentViews, setRecentViews] = useState([]);
  const [retention, setRetention] = useState(6);
  const [retentionMsg, setRetentionMsg] = useState('');

  const isAdmin = currentUser?.role === 'admin';

  const loadData = async () => {
    if (!isAdmin) return;
    const [ss, al, wt] = await Promise.all([
      supabase.from('user_sessions').select('*').order('opened_at', { ascending: false }).limit(200),
      supabase.from('activity_logs').select('*').order('created_at', { ascending: false }).limit(300),
      supabase.from('whatsapp_templates').select('*').is('priest_id', null).order('created_at', { ascending: true })
    ]);
    if (ss.data) setSessions(ss.data);
    if (al.data) setActions(al.data);
    if (wt.data) setGlobalTpls(wt.data);
    const since = new Date(Date.now() - 30 * 86400000).toISOString();
    const [rs, rv, st] = await Promise.all([
      supabase.from('user_sessions').select('user_id, opened_at, duration_seconds, device_type').gte('opened_at', since).limit(5000),
      supabase.from('page_views').select('user_id, duration_seconds').gte('opened_at', since).limit(10000),
      supabase.from('church_settings').select('log_retention_months').limit(1).maybeSingle()
    ]);
    if (rs.data) setRecentSessions(rs.data);
    if (rv.data) setRecentViews(rv.data);
    const months = [3, 6].includes(Number(st.data?.log_retention_months)) ? Number(st.data.log_retention_months) : 6;
    setRetention(months);
    purgeOldLogs(months, false);
  };

  // مسح سجلات المتابعة الأقدم من المدة المختارة (مرة في اليوم بالكتير)
  const purgeOldLogs = async (months, force) => {
    try {
      const key = 'church_logs_purged_at';
      const last = Number(localStorage.getItem(key) || 0);
      if (!force && Date.now() - last < 86400000) return;
      const { error } = await supabase.rpc('purge_old_logs', { months });
      if (!error) localStorage.setItem(key, String(Date.now()));
    } catch { /* ignore */ }
  };

  const changeRetention = async (months) => {
    setRetention(months);
    const { error } = await supabase.from('church_settings').upsert([{ id: 1, log_retention_months: months }]);
    if (error) {
      setRetentionMsg('مش قادر أحفظ المدة: شغّل ملف activity_tracking.sql في Supabase الأول.');
      return;
    }
    await purgeOldLogs(months, true);
    setRetentionMsg(`تمام: سجلات المتابعة هتتمسح تلقائي بعد ${months === 3 ? '3 شهور' : '6 شهور'}. بيانات الكنيسة نفسها مش بتتمسح.`);
    setTimeout(() => setRetentionMsg(''), 6000);
  };

  useEffect(() => {
    if (isAdmin) loadData();
  }, [isAdmin]);

  // حماية صارمة: لا يظهر اللوج ولا صلاحيات الأدمن لأي يوزر غير الأدمن
  if (!isAdmin) return null;

  const formatDateTime = (dt) => {
    if (!dt) return '—';
    try {
      return new Date(dt).toLocaleString('ar-EG');
    } catch {
      return dt;
    }
  };

  const togglePriestWaPerm = async (priest) => {
    const nextVal = priest.can_manage_wa_templates === false ? true : false;
    const { error } = await supabase
      .from('church_users')
      .update({ can_manage_wa_templates: nextVal })
      .eq('id', priest.id);
    if (error) return alert('خطأ في تحديث الصلاحية: ' + error.message);
    if (onRefreshUsers) onRefreshUsers();
  };

  const addGlobalTemplate = async (e) => {
    e.preventDefault();
    const { data, error } = await supabase
      .from('whatsapp_templates')
      .insert([{ ...tplForm, priest_id: null, created_by: currentUser.id }])
      .select().single();
    if (error) return alert('خطأ في حفظ القالب: ' + error.message);
    if (data) {
      setGlobalTpls([...globalTpls, data]);
      setTplForm({ category: 'افتقاد', title: '', message_body: '' });
    }
  };

  const todayStr = new Date().toISOString().split('T')[0];
  const usersPool = allUsers.length > 0 ? allUsers : priests;
  const searchLower = search.toLowerCase();

  const userLoginStats = usersPool
    .filter(u => ((u.full_name || '') + ' ' + (u.role || '')).toLowerCase().includes(searchLower))
    .map(u => {
      const uSessions = sessions.filter(s => s.user_id === u.id);
      const lastSession = uSessions[0] || null;
      const enteredToday = uSessions.some(s => (s.opened_at || '').startsWith(todayStr));
      const monthSessions = recentSessions.filter(s => s.user_id === u.id);
      const monthSeconds = Math.max(
        monthSessions.reduce((t, s) => t + (s.duration_seconds || 0), 0),
        recentViews.filter(v => String(v.user_id) === String(u.id)).reduce((t, v) => t + (v.duration_seconds || 0), 0)
      );
      return { user: u, uSessions, lastSession, enteredToday, monthCount: monthSessions.length, monthSeconds };
    })
    .sort((a, b) => b.monthSeconds - a.monthSeconds || b.monthCount - a.monthCount);

  return (
    <div className="bg-white p-3.5 md:p-5 rounded-2xl border border-[#e4d9c6] space-y-4 text-xs md:text-sm" dir="rtl">
      <div className="flex flex-wrap justify-between items-center gap-2 border-b border-[#e4d9c6] pb-3">
        <strong className="text-base font-black text-[#7a1c24] flex items-center gap-2">
          <Shield size={18} /> سجل النشاط
        </strong>
        <div className="flex items-center gap-1.5 w-full sm:w-auto min-w-0">
          <div className="flex flex-1 min-w-0 p-1 bg-[#faf6ef] border border-[#e4d9c6] rounded-xl gap-1 overflow-x-auto">
            {[['who_logged', 'متابعة الأفراد'], ['sessions', 'مرات الدخول'], ['actions', 'كل العمليات'], ['wa_perms', 'صلاحيات الواتساب']].map(([id, label]) => (
              <button key={id} type="button" onClick={() => { setTab(id); setPerson(null); }} className={`px-3 py-1.5 rounded-lg text-xs font-black whitespace-nowrap cursor-pointer ${tab === id ? 'bg-[#7a1c24] text-white' : 'text-gray-700 hover:bg-white'}`}>{label}</button>
            ))}
          </div>
          <button type="button" onClick={loadData} title="تحديث" className="p-2 bg-white border border-[#e4d9c6] rounded-xl cursor-pointer shrink-0"><RefreshCw size={15} /></button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-2xl bg-[#faf6ef] border border-[#e4d9c6] text-xs">
        <span className="font-bold text-gray-700">امسح سجلات المتابعة تلقائي بعد:</span>
        {[3, 6].map(m => (
          <button key={m} type="button" onClick={() => changeRetention(m)} className={`px-3 py-1.5 rounded-lg font-black cursor-pointer border ${retention === m ? 'bg-[#7a1c24] text-white border-[#7a1c24]' : 'bg-white text-gray-800 border-[#e4d9c6]'}`}>{m === 3 ? '3 شهور' : '6 شهور'}</button>
        ))}
        <span className="text-gray-500">(الدخول والصفحات والعمليات بس، بيانات الكنيسة مش بتتمسح)</span>
        {retentionMsg && <span className="w-full font-bold text-[#5c1319]">{retentionMsg}</span>}
      </div>

      {tab !== 'wa_perms' && !person && (
        <input
          placeholder="ابحث بالاسم أو نوع الجهاز أو الإجراء..."
          className="w-full p-2.5 border rounded-xl text-xs"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      )}

      {tab === 'who_logged' && person && (
        <PersonActivityPanel person={person} onBack={() => setPerson(null)} />
      )}

      {tab === 'who_logged' && !person && (
        <div className="space-y-2">
          <p className="text-xs text-gray-500">دوس على أي اسم تشوف دخل كام مرة، وقعد قد إيه في كل صفحة، وعمل إيه بالظبط.</p>
          <div className="sm:hidden space-y-1.5">
            {userLoginStats.map(({ user, lastSession, enteredToday, monthCount, monthSeconds }) => (
              <button key={user.id} type="button" onClick={() => setPerson(user)} className="w-full text-right bg-white border border-[#e4d9c6] rounded-2xl p-3 flex items-center gap-3 cursor-pointer">
                <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${enteredToday ? 'bg-green-600' : lastSession ? 'bg-gray-300' : 'bg-red-400'}`} />
                <span className="min-w-0 flex-1">
                  <span className="block font-black text-gray-900 truncate">{user.full_name}</span>
                  <span className="block text-[11px] text-gray-500 truncate">
                    {lastSession ? `آخر دخول: ${formatDateTime(lastSession.opened_at)}` : 'عمره ما دخل'}
                  </span>
                </span>
                <span className="text-left shrink-0">
                  <span className="block font-black text-[#5c1319]">{formatSeconds(monthSeconds)}</span>
                  <span className="block text-[11px] text-gray-500">{monthCount} مرة / 30 يوم</span>
                </span>
                <ChevronLeft size={16} className="text-[#7a1c24] shrink-0" />
              </button>
            ))}
          </div>
          <div className="hidden sm:block overflow-x-auto max-h-[32rem] overflow-y-auto rounded-2xl border border-[#e4d9c6]">
            <table className="w-full text-right border-collapse text-xs">
              <thead className="sticky top-0 bg-[#f6efe4]">
                <tr>
                  <th className="p-2.5">الاسم</th>
                  <th className="p-2.5">النهارده</th>
                  <th className="p-2.5">آخر دخول</th>
                  <th className="p-2.5">آخر 30 يوم</th>
                  <th className="p-2.5"></th>
                </tr>
              </thead>
              <tbody>
                {userLoginStats.map(({ user, lastSession, enteredToday, monthCount, monthSeconds }) => (
                  <tr key={user.id} onClick={() => setPerson(user)} className="border-t border-gray-100 hover:bg-[#faf6ef] cursor-pointer">
                    <td className="p-2.5 font-bold text-gray-900">{user.full_name}<span className="block text-[11px] font-normal text-gray-500">{user.role}</span></td>
                    <td className="p-2.5">
                      {enteredToday ? (
                        <span className="px-2 py-0.5 bg-green-100 text-green-900 rounded-full font-bold inline-flex items-center gap-1 whitespace-nowrap"><UserCheck size={12} /> دخل</span>
                      ) : lastSession ? (
                        <span className="px-2 py-0.5 bg-gray-100 text-gray-700 rounded-full font-bold whitespace-nowrap">لأ</span>
                      ) : (
                        <span className="px-2 py-0.5 bg-red-50 text-red-800 rounded-full font-bold inline-flex items-center gap-1 whitespace-nowrap"><UserX size={12} /> عمره ما دخل</span>
                      )}
                    </td>
                    <td className="p-2.5 whitespace-nowrap">{lastSession ? `${formatDateTime(lastSession.opened_at)} • ${lastSession.device_type || ''}` : '—'}</td>
                    <td className="p-2.5 whitespace-nowrap"><b>{monthCount}</b> مرة • <b className="text-[#5c1319]">{formatSeconds(monthSeconds)}</b></td>
                    <td className="p-2.5 text-[#7a1c24]"><ChevronLeft size={16} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'sessions' && (
        <div className="overflow-x-auto max-h-96 overflow-y-auto">
          <table className="w-full text-right border-collapse text-xs">
            <thead>
              <tr className="bg-gray-100 border-b">
                <th className="p-2">المستخدم</th>
                <th className="p-2">الجهاز</th>
                <th className="p-2">الفتح</th>
                <th className="p-2">القفل / آخر نشاط</th>
                <th className="p-2">المدة</th>
              </tr>
            </thead>
            <tbody>
              {sessions
                .filter(s => ((s.user_name || '') + ' ' + (s.device_type || '') + ' ' + (s.os_browser || '')).toLowerCase().includes(searchLower))
                .map(s => (
                  <tr key={s.id} className="border-b">
                    <td className="p-2 font-bold">{s.user_name} ({s.user_role})</td>
                    <td className="p-2">{s.device_type} • {s.os_browser}</td>
                    <td className="p-2">{formatDateTime(s.opened_at)}</td>
                    <td className="p-2">{s.closed_at ? formatDateTime(s.closed_at) : 'نشط الآن'}</td>
                    <td className="p-2 font-black text-emerald-700">{formatDuration(s.duration_seconds)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'actions' && (
        <div className="overflow-x-auto max-h-96 overflow-y-auto">
          <table className="w-full text-right border-collapse text-xs">
            <thead>
              <tr className="bg-gray-100 border-b">
                <th className="p-2">الوقت</th>
                <th className="p-2">المستخدم</th>
                <th className="p-2">الجهاز</th>
                <th className="p-2">الإجراء</th>
                <th className="p-2">الوصف</th>
              </tr>
            </thead>
            <tbody>
              {actions
                .filter(a => ((a.user_name || '') + ' ' + (a.action_type || '') + ' ' + (a.description || '') + ' ' + (a.device_type || '')).toLowerCase().includes(searchLower))
                .map(a => (
                  <tr key={a.id} className="border-b">
                    <td className="p-2">{formatDateTime(a.created_at)}</td>
                    <td className="p-2 font-bold">{a.user_name}</td>
                    <td className="p-2">{a.device_type}</td>
                    <td className="p-2 font-bold text-[#7a1c24]">{a.action_type}</td>
                    <td className="p-2">{a.description}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'wa_perms' && (
        <div className="space-y-4">
          <div className="space-y-2">
            <strong className="block text-gray-800">صلاحية تعديل وإضافة قوالب الواتساب للآباء الكهنة:</strong>
            {priests.map(p => {
              const allowed = p.can_manage_wa_templates !== false;
              return (
                <div key={p.id} className="p-3 bg-gray-50 rounded-2xl border flex flex-wrap justify-between items-center gap-2">
                  <div>
                    <strong className="text-sm">{p.full_name}</strong>
                    <span className="block text-xs text-gray-500">رقم الواتساب: {p.whatsapp_sender_phone || p.phone || 'غير مسجل'}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => togglePriestWaPerm(p)}
                    className={`px-3 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1 cursor-pointer ${allowed ? 'bg-green-100 text-green-900' : 'bg-red-100 text-red-900'}`}
                  >
                    {allowed ? <><Unlock size={14} /> مسموح لأبونا بإضافة/تعديل القوالب</> : <><Lock size={14} /> مغلق (يختار من القوالب فقط)</>}
                  </button>
                </div>
              );
            })}
          </div>

          <form onSubmit={addGlobalTemplate} className="bg-amber-50 p-3.5 rounded-2xl border border-amber-200 space-y-2">
            <strong className="text-amber-950 block"><MessageCircle size={15} className="inline ml-1" /> إضافة قالب واتساب عام (يظهر لكل الآباء الكهنة):</strong>
            <div className="grid sm:grid-cols-2 gap-2">
              <select className="p-2 border rounded-xl bg-white" value={tplForm.category} onChange={e => setTplForm({ ...tplForm, category: e.target.value })}>
                <option value="افتقاد">افتقاد</option>
                <option value="معايدة">معايدة</option>
                <option value="أعياد ومناسبات">أعياد ومناسبات</option>
                <option value="تعزية">تعزية</option>
                <option value="متابعة اعتراف">متابعة اعتراف</option>
                <option value="أخرى">أخرى</option>
              </select>
              <input required placeholder="عنوان الرسالة..." className="p-2 border rounded-xl bg-white" value={tplForm.title} onChange={e => setTplForm({ ...tplForm, title: e.target.value })} />
            </div>
            <textarea required rows="2" placeholder="نص الرسالة... استخدم {الاسم} و {الأب}" className="w-full p-2 border rounded-xl bg-white" value={tplForm.message_body} onChange={e => setTplForm({ ...tplForm, message_body: e.target.value })} />
            <button type="submit" className="px-4 py-2 bg-[#7a1c24] text-white rounded-xl font-bold cursor-pointer">+ حفظ القالب العام</button>
          </form>

          <div className="space-y-1.5">
            {globalTpls.map(t => (
              <div key={t.id} className="p-2.5 bg-white border rounded-xl flex justify-between items-center gap-2 text-xs">
                <div><span className="px-2 py-0.5 bg-green-100 rounded ml-1">{t.category}</span> <strong>{t.title}:</strong> {t.message_body}</div>
                <button type="button" onClick={async () => { await supabase.from('whatsapp_templates').delete().eq('id', t.id); setGlobalTpls(globalTpls.filter(x => x.id !== t.id)); }} className="p-1.5 bg-red-50 text-red-700 rounded-lg"><Trash2 size={14} /></button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}