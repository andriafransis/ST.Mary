import { useCallback, useEffect, useState } from 'react';
import { Radio, Square, Trash2, CalendarClock } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { isSafeHttpUrl, toEmbedUrl, scheduleState } from '../../lib/publicContent';

const input = 'w-full p-2.5 border rounded-xl bg-white text-xs font-bold';

const MISSING_COL = /starts_at|ends_at|schema cache|column/i;

// datetime-local ("2026-12-11T20:00") → ISO بتوقيت المتصفح (القاهرة عند المستخدم)
const toIso = (v) => (v ? new Date(v).toISOString() : null);
const fmt = (iso) => {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('ar-EG', { weekday: 'short', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });
  } catch { return ''; }
};

const STATE = {
  now: { label: '🔴 شغال دلوقتي', cls: 'bg-red-50 border-red-200 text-red-800' },
  upcoming: { label: '⏰ مجدول', cls: 'bg-sky-50 border-sky-200 text-sky-900' },
  ended: { label: '✔️ انتهى', cls: 'bg-gray-50 border-gray-200 text-gray-600' }
};

// بث مباشر: الصق الرابط وحدد وقت البداية والنهاية — يظهر ويختفي لوحده في الصفحة العامة.
export default function LiveStreamEditor() {
  const [rows, setRows] = useState([]);
  const [title, setTitle] = useState('بث مباشر');
  const [url, setUrl] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    let res = await supabase.from('church_public_content').select('id,title,url,is_published,starts_at,ends_at,created_at')
      .eq('kind', 'livestream').eq('is_published', true).order('created_at', { ascending: false }).limit(20);
    if (res.error) {
      // العمودين لسه متعملوش (SQL ما اتشغلش)
      res = await supabase.from('church_public_content').select('id,title,url,is_published,created_at')
        .eq('kind', 'livestream').eq('is_published', true).order('created_at', { ascending: false }).limit(20);
    }
    if (!res.error) setRows(res.data || []);
  }, []);
  useEffect(() => { load(); const t = setInterval(load, 60000); return () => clearInterval(t); }, [load]);

  const start = async () => {
    const u = url.trim();
    if (!isSafeHttpUrl(u)) { setMsg('❌ الصق رابط البث (لازم يبدأ بـ https://)'); return; }
    if (startsAt && endsAt && new Date(endsAt) <= new Date(startsAt)) { setMsg('❌ وقت النهاية لازم يبقى بعد وقت البداية'); return; }
    if (endsAt && new Date(endsAt) <= new Date()) { setMsg('❌ وقت النهاية عدّى بالفعل'); return; }
    setBusy(true); setMsg('');
    const base = {
      kind: 'livestream', title: title.trim() || 'بث مباشر', url: u, location: '', body: '',
      time_text: 'الآن', is_published: true, is_featured: true, sort_order: 0
    };
    const withTimes = { ...base, starts_at: toIso(startsAt), ends_at: toIso(endsAt) };
    let { error } = await supabase.from('church_public_content').insert([withTimes]);
    if (error && MISSING_COL.test(error.message || '')) {
      if (startsAt || endsAt) {
        setBusy(false);
        setMsg('❌ لازم تشغّل ملف live_schedule.sql في Supabase الأول عشان وقت البداية والنهاية يشتغل.');
        return;
      }
      ({ error } = await supabase.from('church_public_content').insert([base]));
    }
    setBusy(false);
    if (error) { setMsg(`❌ تعذر الحفظ: ${error.message}`); return; }
    setUrl(''); setStartsAt(''); setEndsAt('');
    setMsg(startsAt && new Date(startsAt) > new Date()
      ? `✅ اتجدول — هيظهر ${fmt(toIso(startsAt))}`
      : '✅ البث ظاهر دلوقتي على الصفحة العامة');
    load();
  };

  const stop = async (id) => {
    setBusy(true); setMsg('');
    // إنهاء الآن = وقت النهاية دلوقتي، فيتحول لفيديو «بث سابق» في الصفحة العامة
    let { error } = await supabase.from('church_public_content').update({ ends_at: new Date().toISOString(), is_featured: false }).eq('id', id);
    if (error && MISSING_COL.test(error.message || '')) {
      ({ error } = await supabase.from('church_public_content').update({ is_published: false, is_featured: false }).eq('id', id));
    }
    setBusy(false);
    setMsg(error ? `❌ تعذر الإنهاء: ${error.message}` : '✅ البث انتهى وبقى ظاهر كفيديو «بث سابق»');
    load();
  };

  const remove = async (id) => {
    if (!window.confirm('حذف البث ده نهائيًا؟')) return;
    const { error } = await supabase.from('church_public_content').delete().eq('id', id);
    setMsg(error ? `❌ تعذر الحذف: ${error.message}` : '✅ اتحذف');
    load();
  };

  const visible = rows.filter((r) => scheduleState(r) !== 'ended');

  return (
    <div className="space-y-4">
      <div className="bg-white p-5 rounded-3xl border shadow-sm space-y-3">
        <h3 className="text-sm font-black text-[#7a1c24] inline-flex items-center gap-2"><Radio size={16} /> البث المباشر</h3>
        {visible.length === 0 && <p className="text-[11px] text-gray-500">مفيش بث شغال أو مجدول حاليًا.</p>}
        {visible.map((r) => {
          const st = STATE[scheduleState(r)];
          return (
            <div key={r.id} className={`p-3 rounded-2xl border space-y-1.5 ${st.cls}`}>
              <div className="text-xs font-black">{st.label}: {r.title}</div>
              <div className="text-[11px] break-all opacity-80" dir="ltr">{r.url}</div>
              {(r.starts_at || r.ends_at) && (
                <div className="text-[11px] font-bold inline-flex items-center gap-1">
                  <CalendarClock size={12} /> {r.starts_at ? `من ${fmt(r.starts_at)}` : ''} {r.ends_at ? `— إلى ${fmt(r.ends_at)}` : ''}
                </div>
              )}
              <div className="flex gap-2 pt-1">
                <button type="button" onClick={() => stop(r.id)} disabled={busy} className="px-3 py-2 bg-gray-900 hover:bg-black text-white rounded-xl text-[11px] font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"><Square size={12} /> إنهاء الآن</button>
                <button type="button" onClick={() => remove(r.id)} disabled={busy} className="px-3 py-2 bg-white border text-red-700 rounded-xl text-[11px] font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"><Trash2 size={12} /> حذف</button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="bg-white p-5 rounded-3xl border shadow-sm space-y-3">
        <h4 className="text-xs font-black text-[#7a1c24]">▶️ بث جديد</h4>
        <label className="space-y-1 block"><span className="text-[11px] font-black text-gray-600">عنوان البث</span>
          <input className={input} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="مثال: بث مباشر القداس الإلهي" /></label>
        <label className="space-y-1 block"><span className="text-[11px] font-black text-gray-600">رابط البث (يوتيوب أو فيسبوك)</span>
          <input className={input} dir="ltr" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=..." /></label>
        {url.trim() && isSafeHttpUrl(url) && !toEmbedUrl(url) && (
          <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2">الرابط ده مش يوتيوب، فهيتفتح كرابط خارجي بدل ما يشتغل جوه الصفحة.</p>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1 block"><span className="text-[11px] font-black text-gray-600">يظهر من (التاريخ والساعة) — سيبه فاضي = يظهر دلوقتي</span>
            <input type="datetime-local" className={input} dir="ltr" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} /></label>
          <label className="space-y-1 block"><span className="text-[11px] font-black text-gray-600">يختفي في (التاريخ والساعة) — سيبه فاضي = لحد ما تنهيه</span>
            <input type="datetime-local" className={input} dir="ltr" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} /></label>
        </div>
        <button type="button" onClick={start} disabled={busy} className="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"><Radio size={14} /> {busy ? 'لحظة…' : (startsAt ? 'جدولة البث' : 'ابدأ البث')}</button>
        {msg && <div className="text-xs font-black">{msg}</div>}
      </div>
    </div>
  );
}
