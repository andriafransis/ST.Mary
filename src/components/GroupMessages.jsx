import { useState, useMemo, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { FALLBACK_WA_TEMPLATES, WA_CATEGORIES, formatWaMessage } from './priest/WhatsAppComposerModal';

const TILE = { background: 'var(--ui-icon-bg, linear-gradient(135deg,#f0cf7a,#c8962e))', color: 'var(--ui-icon-fg, #4a0e13)', borderRadius: 'var(--ui-icon-radius, 0.75rem)', border: 'var(--ui-icon-border, none)', boxShadow: 'var(--ui-icon-shadow, none)' };
const SEL = { background: 'var(--ui-sel-bg, linear-gradient(to left,#7a1c24,#a8404b))' };
const Step = ({ n, children }) => (
  <h3 className="text-sm font-black text-[#7a1c24] flex items-center gap-2"><span className="w-6 h-6 rounded-full bg-[#7a1c24] text-white text-xs flex items-center justify-center">{n}</span>{children}</h3>
);
const waNumber = (phone = '') => {
  const d = String(phone).replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('0020')) return d.slice(2);
  if (d.startsWith('20') && d.length === 12) return d;
  if (d.startsWith('0') && d.length === 11) return '2' + d;
  if (d.length === 10 && d.startsWith('1')) return '20' + d;
  return d;
};

// رسائل واتساب جماعية للفصول بقوالب جاهزة — كل رسالة بتفتح للمستلم باسمه، والتطبيق بيفتكر مين اتبعتله.
export default function GroupMessages({ members = [], senderName = '', title = 'رسائل جماعية' }) {
  const [tpls, setTpls] = useState(FALLBACK_WA_TEMPLATES);
  const [cat, setCat] = useState('الكل');
  const [body, setBody] = useState('');
  const [group, setGroup] = useState('all');
  const [off, setOff] = useState(() => new Set());
  const [sent, setSent] = useState(() => { try { return new Set(JSON.parse(sessionStorage.getItem('gm_sent') || '[]')); } catch { return new Set(); } });

  useEffect(() => {
    supabase.from('whatsapp_templates').select('*').order('created_at', { ascending: true }).then(({ data }) => {
      if (data && data.length) setTpls(data);
    });
  }, []);

  const groups = useMemo(() => {
    const map = new Map();
    members.forEach((m) => { const c = (m.assigned_class || '').trim() || 'بدون فصل'; map.set(c, (map.get(c) || 0) + 1); });
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [members]);

  const recips = useMemo(() => members
    .filter((m) => group === 'all' || ((m.assigned_class || '').trim() || 'بدون فصل') === group)
    .map((m) => ({ m, phone: waNumber(m.phone || m.parent_phone || '') })), [members, group]);
  const active = recips.filter((r) => !off.has(r.m.id));
  const withPhone = active.filter((r) => r.phone);
  const shownTpls = cat === 'الكل' ? tpls : tpls.filter((t) => t.category === cat);
  const markSent = (id) => { const n = new Set(sent); n.add(id); setSent(n); try { sessionStorage.setItem('gm_sent', JSON.stringify([...n])); } catch { /* ignore */ } };
  const link = (r) => `https://wa.me/${r.phone}?text=${encodeURIComponent(formatWaMessage(body, r.m.full_name?.split(' ')[0] || r.m.full_name, senderName))}`;

  return (
    <div className="space-y-3 text-xs font-bold">
      <div className="bg-white p-4 rounded-3xl border shadow-sm space-y-2.5">
        <Step n={1}>اختر الفصل / المجموعة</Step>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
          {[['all', members.length], ...groups].map(([g, n]) => {
            const on = group === g;
            return (
              <button key={g} type="button" onClick={() => { setGroup(g); setOff(new Set()); }} className={`p-3 rounded-2xl border-2 text-right cursor-pointer flex items-center gap-2 ${on ? 'text-white border-[#7a1c24] shadow-lg' : 'bg-white border-gray-200 hover:bg-[#f9ecee]'}`} style={on ? SEL : undefined}>
                <span className="w-10 h-10 flex items-center justify-center text-lg shrink-0" style={TILE}>{g === 'all' ? '👥' : '🏫'}</span>
                <span className="min-w-0"><strong className="block truncate">{g === 'all' ? 'كل المخدومين' : g}</strong><span className={`text-[11px] ${on ? 'text-white/80' : 'text-gray-500'}`}>{n} شخص</span></span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="bg-white p-4 rounded-3xl border shadow-sm space-y-2.5">
        <Step n={2}>اختر قالب الرسالة وعدّل عليه</Step>
        <div className="flex gap-1.5 overflow-x-auto">
          {['الكل', ...WA_CATEGORIES].map((c) => <button key={c} type="button" onClick={() => setCat(c)} className={`px-3 py-1.5 rounded-xl shrink-0 cursor-pointer ${cat === c ? 'bg-[#7a1c24] text-white' : 'bg-gray-100'}`}>{c}</button>)}
        </div>
        <div className="grid sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto">
          {shownTpls.map((t) => (
            <button key={t.id} type="button" onClick={() => setBody(t.message_body)} className="p-2.5 rounded-2xl border bg-white hover:bg-[#f9ecee] text-right cursor-pointer">
              <strong className="block">{t.title}</strong><span className="text-gray-500 line-clamp-2 font-normal">{t.message_body}</span>
            </button>
          ))}
        </div>
        <textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} placeholder="اكتب الرسالة... استخدم {الاسم} علشان يتحط اسم كل شخص تلقائي" className="w-full p-3 border rounded-2xl font-bold" />
      </div>

      <div className="bg-white p-4 rounded-3xl border shadow-sm space-y-2.5">
        <Step n={3}>الإرسال — {withPhone.length} رقم جاهز من {active.length}</Step>
        <p className="text-gray-500 font-normal">واتساب بيسمح بفتح رسالة واحدة في المرة: اضغط «واتساب» لكل شخص، وهيتعلّم عليه ✓ بعد الفتح. تقدر تشيل أي شخص من الإرسال.</p>
        <div className="flex gap-2">
          <button type="button" onClick={() => navigator.clipboard?.writeText(withPhone.map((r) => r.phone).join('\n')).then(() => alert('تم نسخ الأرقام'))} className="px-3 py-2 rounded-xl bg-gray-100 cursor-pointer">📋 نسخ الأرقام</button>
          <button type="button" onClick={() => { setSent(new Set()); try { sessionStorage.removeItem('gm_sent'); } catch { /* ignore */ } }} className="px-3 py-2 rounded-xl bg-gray-100 cursor-pointer">↺ تصفير علامات ✓</button>
        </div>
        <div className="max-h-80 overflow-y-auto space-y-1.5">
          {recips.map((r) => {
            const isOff = off.has(r.m.id);
            return (
              <div key={r.m.id} className={`flex items-center gap-2 p-2 rounded-xl border ${isOff ? 'opacity-40' : 'bg-white'}`}>
                <input type="checkbox" checked={!isOff} onChange={() => { const n = new Set(off); if (isOff) n.delete(r.m.id); else n.add(r.m.id); setOff(n); }} />
                <span className="flex-1 truncate">{r.m.full_name}<span className="text-gray-400 font-normal"> • {r.m.assigned_class || ''}</span></span>
                {!r.phone ? <span className="text-red-600">بدون رقم</span> : (
                  <a href={body.trim() ? link(r) : undefined} target="_blank" rel="noreferrer" onClick={(e) => { if (!body.trim()) { e.preventDefault(); alert('اكتب الرسالة أو اختار قالب الأول'); return; } markSent(r.m.id); }}
                    className={`px-3 py-1.5 rounded-lg font-black ${sent.has(r.m.id) ? 'bg-emerald-100 text-emerald-800' : 'bg-green-600 text-white'}`}>{sent.has(r.m.id) ? '✓ اتبعتت' : 'واتساب'}</a>
                )}
              </div>
            );
          })}
          {recips.length === 0 && <div className="text-center text-gray-400 py-4">لا مخدومين في المجموعة دي.</div>}
        </div>
      </div>
      <p className="text-[10px] text-gray-400">{title}: القوالب من جدول whatsapp_templates (نفس قوالب الكاهن)، وأي قالب تضيفه هناك بيظهر هنا.</p>
    </div>
  );
}
