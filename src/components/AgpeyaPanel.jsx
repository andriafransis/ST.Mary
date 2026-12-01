import { useState, useEffect, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import { BookOpen, Upload } from 'lucide-react';
import { useAgpeyaCards, agpeyaStore, saveHourCards } from '../lib/agpeyaCards';
import CardsBoard from './CardsBoard';
import { isEmptyRich, escapeHtml } from '../lib/richText';
import { BAKER_PSALMS } from '../lib/bakerPsalms';
import { newId } from '../lib/agpeyaCards';

const AGPEYA_HOURS = [
  { key: 'baker', title: '🌅 صلاة باكر', time: '6:00 ص' },
  { key: 'third', title: '🕒 صلاة الساعة الثالثة', time: '9:00 ص' },
  { key: 'sixth', title: '☀️ صلاة الساعة السادسة', time: '12:00 ظ' },
  { key: 'ninth', title: '🌤️ صلاة الساعة التاسعة', time: '3:00 م' },
  { key: 'vespers', title: '🌇 صلاة الغروب', time: '5:00 م' },
  { key: 'compline', title: '🌙 صلاة النوم', time: '9:00 م' },
  { key: 'midnight', title: '🕯️ صلاة نصف الليل (3 خدمات)', time: '12:00 ص' },
  { key: 'veil', title: '🕊️ صلاة الستار', time: 'صلاة خاصة' }
];



const stripTags = (h) => String(h || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim();
const ICON_BY_WORD = [
  [/أبانا|الربانية/, '🙏'], [/الشكر/, '🤲'], [/قدوس/, '👑'], [/الإيمان|الايمان/, '📜'],
  [/الخمسين/, '💧'], [/مزمور|مزامير/, '📖'], [/إنجيل|انجيل/, '✝'], [/قطعة|القطع/, '🕯️'],
  [/تحليل|ختام|بركة/, '🕊️'], [/مقدمة/, '🔔']
];
const iconFor = (title, fallback) => (ICON_BY_WORD.find(([re]) => re.test(title)) || [null, fallback])[1];

// أي نص فيه "• عنوان:" بيتقسم لكروت منفصلة (كارت لكل صلاة)، والجزء اللي قبل أول نقطة هو الكارت الرئيسي
export function splitCards(value, defaultTitle, defaultIcon, keyPrefix) {
  if (isEmptyRich(value)) return [];
  const raw = String(value);
  const parts = raw.split('•');
  const out = [];
  if (stripTags(parts[0])) out.push({ id: `${keyPrefix}-0`, title: defaultTitle, icon: defaultIcon, html: parts[0] });
  parts.slice(1).forEach((part, i) => {
    const plain = stripTags(part);
    if (!plain) return;
    const title = plain.split(/[:：\n]/)[0].trim().slice(0, 48) || `${defaultTitle} ${i + 1}`;
    let body = part.replace(title, '').replace(/^(\s|:|：|<\/?p>|<br\s*\/?>)+/i, '');
    if (!stripTags(body)) body = part;
    out.push({ id: `${keyPrefix}-${i + 1}`, title, icon: iconFor(title, defaultIcon), html: body });
  });
  return out;
}

// أقسام كل ساعة كهيكل (النصوص فاضية لحد ما تتدخل من شاشة الإدارة)
const HOUR_SECTIONS = [['💧', 'مقدمة الساعة والمزمور الخمسين'], ['📖', 'المزامير'], ['✝', 'الإنجيل المقدس'], ['🕯️', 'القطع'], ['🕊️', 'التحليل والختام']];
const SKELETON_HOURS = ['baker', 'third', 'sixth', 'ninth', 'vespers', 'compline', 'midnight'];

const hasText = (v) => !isEmptyRich(v);

function buildLegacy(key, rows) {
  const found = rows.find(r => r.hour_key === key) || {};
  const parts = [
    ...splitCards(found.intro_notes, 'مقدمة الساعة والمزمور الخمسين', '💧', 'i'),
    ...splitCards(found.psalms_text, 'المزامير', '📖', 'p'),
    ...splitCards(found.gospel_text, 'الإنجيل المقدس', '✝', 'g'),
    ...splitCards(found.litanies_text, 'القطع', '🕯️', 'l'),
    ...splitCards(found.absolution_text, 'التحليل والختام', '🕊️', 'a')
  ];
  const anyText = ['intro_notes', 'psalms_text', 'gospel_text', 'litanies_text', 'absolution_text'].some(k => hasText(found[k]));
  if (!anyText && SKELETON_HOURS.includes(key)) {
    return [
      ...HOUR_SECTIONS.map(([icon, title], i) => ({ id: `s${i}`, title, icon, html: '' }))
    ];
  }
  return parts;
}

export default function AgpeyaPanel({ canEdit = false }) {
  const [selectedKey, setSelectedKey] = useState('baker');
  const [rows, setRows] = useState([]);
  const [openHint, setOpenHint] = useState(null);
  const cfg = useAgpeyaCards();

  const loadAgpeya = async () => {
    const { data } = await supabase.from('agpeya_prayers').select('*');
    if (data) setRows(data);
  };
  useEffect(() => { loadAgpeya(); }, []);

  const currentHourMeta = AGPEYA_HOURS.find(h => h.key === selectedKey) || AGPEYA_HOURS[1];
  const legacyCards = useMemo(() => buildLegacy(selectedKey, rows), [rows, selectedKey]);
  const legacyFor = (k) => buildLegacy(k, rows);
  const refGroups = AGPEYA_HOURS.map(h => ({ key: h.key, title: h.title }));

  // كارت «مزامير صلاة باكر»: كل مزمور تاب. بيلم كارت المزمور الخمسين والمزمور الأول الموجودين + المزامير 2–19 من ملفك (حرفيًا)
  const addBakerPsalms = async () => {
    const base = cfg.hours?.baker || legacyFor('baker').map((c, i) => ({ id: newId(), title: c.title, icon: c.icon, color: 'burgundy', image: '', ref: null, tabs: [{ id: newId('t'), title: 'النص', body: c.html || '' }] }));
    if (base.some(c => c.title === 'مزامير صلاة باكر')) return alert('كارت «مزامير صلاة باكر» موجود بالفعل. عدّله من «تحرير الكروت».');
    if (!confirm('هضيف كارت «مزامير صلاة باكر» ويبقى فيه تابات: المزمور الخمسين، (1) المزمور الأول، ثم المزامير 2–19 من الملف. كارتَي الخمسين والأول المنفصلين هيتنقلوا جوّاه. أكمل؟')) return;
    const find = (re) => base.find(c => re.test(c.title));
    const c50 = find(/الخمسون|الخمسين/);
    const c1 = find(/المزمور (الأول|الاول)/);
    const tabs = [];
    if (c50) tabs.push({ id: newId('t'), title: c50.title.replace(/^\(\d+\)\s*/, ''), body: c50.tabs?.[0]?.body || '' });
    if (c1) tabs.push({ id: newId('t'), title: c1.title.startsWith('(') ? c1.title : `(1) ${c1.title.replace(/^\(\d+\)\s*/, '')}`, body: c1.tabs?.[0]?.body || '' });
    BAKER_PSALMS.forEach(p => tabs.push({ id: newId('t'), title: p.title, body: p.paras.map(x => `<p>${escapeHtml(x)}</p>`).join('') }));
    const card = { id: newId(), title: 'مزامير صلاة باكر', icon: '📖', color: 'burgundy', image: '', ref: null, tabs };
    const drop = new Set([c50?.id, c1?.id].filter(Boolean));
    const firstIdx = Math.max(0, base.findIndex(c => drop.has(c.id)));
    const rest = base.filter(c => !drop.has(c.id));
    rest.splice(Math.min(firstIdx, rest.length), 0, card);
    const { error } = await saveHourCards('baker', rest);
    if (error) alert('تعذر الحفظ: ' + error.message); else alert(`تم ✅ — الكارت فيه ${tabs.length} تاب.`);
  };

  const handleImportJson = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const list = Array.isArray(parsed) ? parsed : [];
      if (list.length === 0) return alert('ملف JSON فارغ أو غير صالح.');
      const { error } = await supabase.from('agpeya_prayers').upsert(list, { onConflict: 'hour_key' });
      if (error) return alert('خطأ في الاستيراد: ' + error.message);
      await loadAgpeya();
      alert(`تم استيراد ${list.length} ساعة ✅`);
    } catch { alert('تأكد أن الملف بصيغة JSON صحيحة.'); }
    finally { e.target.value = ''; }
  };

  return (
    <div className="space-y-4 text-xs md:text-sm" dir="rtl">
      <div className="bg-white p-4 rounded-3xl border shadow-sm space-y-3">
        <div className="flex flex-wrap justify-between items-center gap-2">
          <div>
            <h3 className="text-base font-black text-[#7a1c24] flex items-center gap-1.5"><BookOpen size={18} /> الأجبية المقدسة (صلوات السواعي)</h3>
            <p className="text-xs text-gray-500">اختر الساعة لتفتح كروتها. </p>
          </div>
          {canEdit && (
            <label className="px-3 py-2 bg-gray-50 text-gray-800 border border-gray-200 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer">
              <Upload size={14} /> استيراد JSON
              <input type="file" accept=".json,application/json" className="hidden" onChange={handleImportJson} />
            </label>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {AGPEYA_HOURS.map(h => {
            const active = selectedKey === h.key;
            const emoji = h.title.trim().split(/\s+/)[0];
            const name = h.title.trim().split(/\s+/).slice(1).join(' ');
            const has = (cfg.hours?.[h.key]?.length || 0) > 0 || rows.some(r => r.hour_key === h.key);
            return (
              <button key={h.key} type="button" onClick={() => { setOpenHint(null); setSelectedKey(h.key); }}
                className={`relative overflow-hidden p-3 rounded-2xl text-right border-2 cursor-pointer transition flex flex-col gap-1.5 ${active ? 'bg-linear-to-l from-[#7a1c24] to-[#a8404b] text-white border-[#7a1c24] shadow-lg scale-[1.02]' : 'bg-white hover:bg-[#f9ecee] border-gray-200 text-gray-900'}`}>
                <span style={{ background: 'var(--ui-icon-bg, linear-gradient(135deg,#f0cf7a,#c8962e))', color: 'var(--ui-icon-fg, #4a0e13)', borderRadius: 'var(--ui-icon-radius, 0.75rem)', border: 'var(--ui-icon-border, none)', boxShadow: 'var(--ui-icon-shadow, none)' }} className="w-10 h-10 rounded-xl flex items-center justify-center text-xl shadow">{emoji}</span>
                <span className="text-xs font-black leading-tight">{name}</span>
                <span className={`text-[10px] font-bold ${active ? 'text-white/80' : 'text-gray-500'}`}>{h.time}</span>
                {has && <span className={`absolute top-2 left-2 w-2.5 h-2.5 rounded-full ${active ? 'bg-amber-300' : 'bg-emerald-500'}`} />}
              </button>
            );
          })}
        </div>
      </div>

      <CardsBoard
        key={selectedKey}
        store={agpeyaStore}
        groupKey={selectedKey}
        groupTitle={`${currentHourMeta.title} • ${currentHourMeta.time}`}
        legacyCards={legacyCards}
        legacyFor={legacyFor}
        refGroups={refGroups}
        canEdit={canEdit}
        extraActions={canEdit && selectedKey === 'baker' ? (
          <button type="button" onClick={addBakerPsalms} className="px-3.5 py-2 bg-amber-50 text-amber-950 border border-amber-300 rounded-xl text-xs font-black cursor-pointer">📥 تجميع مزامير باكر في كارت</button>
        ) : null}
        initialOpenCard={openHint}
        onGoGroup={(g, cardId) => { setSelectedKey(g); setOpenHint(cardId); }}
      />
    </div>
  );
}
