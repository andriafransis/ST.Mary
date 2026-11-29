import { useCallback, useEffect, useState } from 'react';
import { Radio, Square } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { isSafeHttpUrl, toEmbedUrl } from '../../lib/publicContent';

const input = 'w-full p-2.5 border rounded-xl bg-white text-xs font-bold';

// بث مباشر بخطوة واحدة: الصق الرابط واضغط «ابدأ البث» — «إنهاء البث» يشيله من الصفحة.
export default function LiveStreamEditor() {
  const [active, setActive] = useState([]);
  const [title, setTitle] = useState('بث مباشر');
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('church_public_content').select('id,title,url,is_published')
      .eq('kind', 'livestream').eq('is_published', true).order('created_at', { ascending: false });
    if (!error) setActive(data || []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const start = async () => {
    const u = url.trim();
    if (!isSafeHttpUrl(u)) { setMsg('❌ الصق رابط البث (لازم يبدأ بـ https://)'); return; }
    setBusy(true); setMsg('');
    // نوقف أي بث قديم الأول عشان يظهر الجديد بس
    await supabase.from('church_public_content').update({ is_published: false }).eq('kind', 'livestream').eq('is_published', true);
    const { error } = await supabase.from('church_public_content').insert([{
      kind: 'livestream', title: title.trim() || 'بث مباشر', url: u, location: '', body: '',
      time_text: 'الآن', is_published: true, is_featured: true, sort_order: 0
    }]);
    setBusy(false);
    if (error) { setMsg(`❌ تعذر بدء البث: ${error.message}`); return; }
    setUrl(''); setMsg('✅ البث ظاهر دلوقتي على الصفحة العامة'); load();
  };

  const stop = async () => {
    setBusy(true); setMsg('');
    const { error } = await supabase.from('church_public_content').update({ is_published: false, is_featured: false })
      .eq('kind', 'livestream').eq('is_published', true);
    setBusy(false);
    setMsg(error ? `❌ تعذر الإنهاء: ${error.message}` : '✅ البث اتشال من الصفحة');
    load();
  };

  const cur = active[0];
  return (
    <div className="space-y-4">
      <div className="bg-white p-5 rounded-3xl border shadow-sm space-y-3">
        <h3 className="text-sm font-black text-[#7a1c24] inline-flex items-center gap-2"><Radio size={16} /> البث المباشر</h3>
        {cur ? (
          <div className="p-3 rounded-2xl bg-red-50 border border-red-200 space-y-2">
            <div className="text-xs font-black text-red-800 inline-flex items-center gap-1.5"><Radio size={13} className="animate-pulse" /> البث شغال دلوقتي: {cur.title}</div>
            <div className="text-[11px] text-gray-600 break-all" dir="ltr">{cur.url}</div>
            <button type="button" onClick={stop} disabled={busy} className="px-4 py-2.5 bg-gray-900 hover:bg-black text-white rounded-xl text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"><Square size={13} /> إنهاء البث</button>
          </div>
        ) : <p className="text-[11px] text-gray-500">مفيش بث شغال حاليًا.</p>}
      </div>

      <div className="bg-white p-5 rounded-3xl border shadow-sm space-y-3">
        <h4 className="text-xs font-black text-[#7a1c24]">▶️ ابدأ بث جديد</h4>
        <label className="space-y-1 block"><span className="text-[11px] font-black text-gray-600">عنوان البث</span>
          <input className={input} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="مثال: بث مباشر القداس الإلهي" /></label>
        <label className="space-y-1 block"><span className="text-[11px] font-black text-gray-600">رابط البث (يوتيوب أو فيسبوك)</span>
          <input className={input} dir="ltr" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=..." /></label>
        {url.trim() && isSafeHttpUrl(url) && !toEmbedUrl(url) && (
          <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2">الرابط ده مش يوتيوب، فهيتفتح كرابط خارجي بدل ما يشتغل جوه الصفحة.</p>
        )}
        <button type="button" onClick={start} disabled={busy} className="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"><Radio size={14} /> {busy ? 'لحظة…' : 'ابدأ البث'}</button>
        {msg && <div className="text-xs font-black">{msg}</div>}
      </div>
    </div>
  );
}
