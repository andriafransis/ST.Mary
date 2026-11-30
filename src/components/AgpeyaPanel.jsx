import { useState, useEffect, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import { BookOpen, Upload, Edit3, Eye, Plus, Trash2, ArrowUp, ArrowDown, X, ChevronRight, ChevronLeft, Save, Image as ImageIcon } from 'lucide-react';
import { useAgpeyaCards, saveHourCards, CARD_COLORS, newId } from '../lib/agpeyaCards';
import RichTextEditor from './RichTextEditor';
import RichText from './RichText';
import { isEmptyRich } from '../lib/richText';

const AGPEYA_HOURS = [
  { key: 'intro', title: '✝ الصلوات الافتتاحية المشتركة', time: 'تُتلى في بداية كل ساعة' },
  { key: 'baker', title: '🌅 صلاة باكر', time: '6:00 ص' },
  { key: 'third', title: '🕒 صلاة الساعة الثالثة', time: '9:00 ص' },
  { key: 'sixth', title: '☀️ صلاة الساعة السادسة', time: '12:00 ظ' },
  { key: 'ninth', title: '🌤️ صلاة الساعة التاسعة', time: '3:00 م' },
  { key: 'vespers', title: '🌇 صلاة الغروب', time: '5:00 م' },
  { key: 'compline', title: '🌙 صلاة النوم', time: '9:00 م' },
  { key: 'midnight', title: '🕯️ صلاة نصف الليل (3 خدمات)', time: '12:00 ص' },
  { key: 'veil', title: '🕊️ صلاة الستار', time: 'صلاة خاصة' }
];

const COMMON_OPENING_TEXT = `باسم الآب والابن والروح القدس الإله الواحد آمين.
يا رب ارحم. يا رب ارحم. يا رب بارك. آمين.
المجد للآب والابن والروح القدس الآن وكل أوان وإلى دهر الدهور آمين.

• أبانا الذي في السماوات:
أبانا الذي في السماوات، ليتقدس اسمك، ليأت ملكوتك، لتكن مشيئتك، كما في السماء كذلك على الأرض. خبزنا الذي للغد أعطنا اليوم، واغفر لنا ذنوبنا كما نغفر نحن أيضاً للمذنبين إلينا، ولا تدخلنا في تجربة، لكن نجنا من الشرير، بالمسيح يسوع ربنا، لأن لك الملك والقوة والمجد إلى الأبد آمين.

• صلاة الشكر:
فلنشكر صانع الخيرات الرحوم الله، أبا ربنا وإلهنا ومخلصنا يسوع المسيح، لأنه سترنا وأعاننا وحفظنا وقبلنا إليه وأشفق علينا وعضدنا وأتى بنا إلى هذه الساعة...

• قدوس الله، قدوس القوي، قدوس الحي الذي لا يموت... (ثلاثاً)

• قانون الإيمان الأرثوذكسي:
بالحقيقة نؤمن بإله واحد الله الآب ضابط الكل خالق السماء والأرض ما يُرى وما لا يُرى...`;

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

const QUICK_ICONS = ['🙏', '🕊️', '✝', '📖', '🕯️', '👑', '🤲', '💧', '🔔', '📜', '⛪', '🌅', '🌙', '☀️', '⭐', '🕌'];
const grad = (k) => { const c = CARD_COLORS[k] || CARD_COLORS.burgundy; return `linear-gradient(to left, ${c.a}, ${c.b})`; };

export default function AgpeyaPanel({ canEdit = false }) {
  const [selectedKey, setSelectedKey] = useState('baker');
  const [rows, setRows] = useState([]);
  const cfg = useAgpeyaCards();
  const [manage, setManage] = useState(false);
  const [draft, setDraft] = useState(null);      // نسخة تحرير كروت الساعة
  const [viewCard, setViewCard] = useState(null); // الكارت المفتوح { id }
  const [viewTab, setViewTab] = useState(0);
  const [editCard, setEditCard] = useState(null);  // كارت بيتعدّل
  const [saving, setSaving] = useState(false);

  const loadAgpeya = async () => {
    const { data } = await supabase.from('agpeya_prayers').select('*');
    if (data) setRows(data);
  };
  useEffect(() => { loadAgpeya(); }, []);

  const currentHourMeta = AGPEYA_HOURS.find(h => h.key === selectedKey) || AGPEYA_HOURS[1];

  // كروت الساعة: المحفوظة لو موجودة، وإلا بتتولد من النصوص القديمة (للتهيئة الأولى)
  const legacyCards = useMemo(() => {
    const found = rows.find(r => r.hour_key === selectedKey) || {};
    const intro = selectedKey === 'intro' ? (found.intro_notes || COMMON_OPENING_TEXT) : found.intro_notes;
    const parts = selectedKey === 'intro'
      ? splitCards(intro, 'مقدمة كل ساعة', '🔔', 'intro')
      : [
          ...splitCards(found.intro_notes, 'مقدمة الساعة والمزمور الخمسين', '💧', 'i'),
          ...splitCards(found.psalms_text, 'المزامير', '📖', 'p'),
          ...splitCards(found.gospel_text, 'الإنجيل المقدس', '✝', 'g'),
          ...splitCards(found.litanies_text, 'القطع', '🕯️', 'l'),
          ...splitCards(found.absolution_text, 'التحليل والختام', '🕊️', 'a')
        ];
    return parts.map(c => ({ id: newId(), title: c.title, icon: c.icon, color: 'burgundy', image: '', tabs: [{ id: newId('t'), title: 'النص', body: c.html }] }));
  }, [rows, selectedKey]);

  const saved = cfg.hours?.[selectedKey];
  const cards = draft || saved || legacyCards;

  const startManage = () => { setDraft(JSON.parse(JSON.stringify(saved || legacyCards))); setManage(true); };
  const cancelManage = () => { setDraft(null); setManage(false); setEditCard(null); };
  const persist = async () => {
    setSaving(true);
    const { error } = await saveHourCards(selectedKey, draft || []);
    setSaving(false);
    if (error) return alert('تعذر الحفظ: ' + error.message);
    setDraft(null); setManage(false);
  };
  const move = (i, d) => setDraft(prev => { const a = [...prev]; const j = i + d; if (j < 0 || j >= a.length) return a; [a[i], a[j]] = [a[j], a[i]]; return a; });
  const removeCard = (id) => { if (confirm('حذف الكارت؟')) setDraft(prev => prev.filter(c => c.id !== id)); };
  const addCard = () => setEditCard({ isNew: true, id: newId(), title: '', icon: '🙏', color: 'burgundy', image: '', tabs: [{ id: newId('t'), title: 'النص', body: '' }] });
  const commitCard = () => {
    if (!editCard.title.trim()) return alert('اكتب عنوان الكارت.');
    const { isNew, ...c } = editCard;
    setDraft(prev => (prev.some(x => x.id === c.id) ? prev.map(x => (x.id === c.id ? c : x)) : [...prev, c]));
    setEditCard(null);
  };
  const pickImage = (file) => {
    if (!file) return;
    if (file.size > 400 * 1024) return alert('الصورة كبيرة (أكبر من 400 كيلو). صغّرها أو استخدم رابط.');
    const r = new FileReader();
    r.onload = () => setEditCard(prev => ({ ...prev, image: String(r.result) }));
    r.readAsDataURL(file);
  };

  // استيراد ملف JSON للأجبية بالكامل مرة واحدة (النصوص القديمة)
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

  const openIdx = viewCard ? cards.findIndex(c => c.id === viewCard) : -1;
  const open = openIdx >= 0 ? cards[openIdx] : null;
  const go = (d) => { const n = cards[openIdx + d]; if (n) { setViewCard(n.id); setViewTab(0); } };

  return (
    <div className="space-y-4 text-xs md:text-sm" dir="rtl">
      <div className="bg-white p-4 rounded-3xl border shadow-sm space-y-3">
        <div className="flex flex-wrap justify-between items-center gap-2">
          <div>
            <h3 className="text-base font-black text-[#7a1c24] flex items-center gap-1.5"><BookOpen size={18} /> الأجبية المقدسة (صلوات السواعي)</h3>
            <p className="text-xs text-gray-500">اختر الساعة لتفتح كروتها، واضغط على أي كارت لتفتح تاباته</p>
          </div>
          {canEdit && (
            <div className="flex flex-wrap gap-2">
              <label className="px-3 py-2 bg-gray-50 text-gray-800 border border-gray-200 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer">
                <Upload size={14} /> استيراد JSON
                <input type="file" accept=".json,application/json" className="hidden" onChange={handleImportJson} />
              </label>
              {!manage
                ? <button type="button" onClick={startManage} className="px-3.5 py-2 bg-[#f9ecee] text-[#7a1c24] border border-[#e8c9cd] rounded-xl text-xs font-black flex items-center gap-1 cursor-pointer"><Edit3 size={14} /> تحرير كروت الساعة</button>
                : <button type="button" onClick={cancelManage} className="px-3.5 py-2 bg-gray-100 rounded-xl text-xs font-black flex items-center gap-1 cursor-pointer"><Eye size={14} /> إلغاء التحرير</button>}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {AGPEYA_HOURS.map(h => {
            const active = selectedKey === h.key;
            const emoji = h.title.trim().split(/\s+/)[0];
            const name = h.title.trim().split(/\s+/).slice(1).join(' ');
            const has = (cfg.hours?.[h.key]?.length || 0) > 0 || rows.some(r => r.hour_key === h.key);
            return (
              <button key={h.key} type="button" disabled={manage && !active} onClick={() => { setSelectedKey(h.key); }}
                className={`relative overflow-hidden p-3 rounded-2xl text-right border-2 cursor-pointer transition flex flex-col gap-1.5 disabled:opacity-40 ${active ? 'bg-linear-to-l from-[#7a1c24] to-[#a8404b] text-white border-[#7a1c24] shadow-lg scale-[1.02]' : 'bg-white hover:bg-[#f9ecee] border-gray-200 text-gray-900'}`}>
                <span style={{ background: 'var(--ui-icon-bg, linear-gradient(135deg,#f0cf7a,#c8962e))', color: 'var(--ui-icon-fg, #4a0e13)', borderRadius: 'var(--ui-icon-radius, 0.75rem)', border: 'var(--ui-icon-border, none)', boxShadow: 'var(--ui-icon-shadow, none)' }} className="w-10 h-10 rounded-xl flex items-center justify-center text-xl shadow">{emoji}</span>
                <span className="text-xs font-black leading-tight">{name}</span>
                <span className={`text-[10px] font-bold ${active ? 'text-white/80' : 'text-gray-500'}`}>{h.time}</span>
                {has && <span className={`absolute top-2 left-2 w-2.5 h-2.5 rounded-full ${active ? 'bg-amber-300' : 'bg-emerald-500'}`} />}
              </button>
            );
          })}
        </div>
      </div>

      <div className="relative overflow-hidden rounded-3xl bg-linear-to-l from-[#7a1c24] via-[#8f2530] to-[#a8404b] text-white p-4 md:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="absolute -left-4 -bottom-6 text-[110px] opacity-10 leading-none select-none">✝</div>
        <div className="relative">
          <h4 className="text-lg font-black">{currentHourMeta.title}</h4>
          <p className="text-xs text-white/80 font-bold">{currentHourMeta.time} • {cards.length} كارت{manage ? ' • وضع التحرير' : ''}</p>
        </div>
        {manage && (
          <div className="relative flex gap-2">
            <button type="button" onClick={addCard} className="px-4 py-2 bg-white text-[#7a1c24] rounded-xl text-xs font-black flex items-center gap-1 cursor-pointer"><Plus size={14} /> كارت جديد</button>
            <button type="button" disabled={saving} onClick={persist} className="px-4 py-2 bg-amber-300 text-[#4a0e13] rounded-xl text-xs font-black flex items-center gap-1 cursor-pointer"><Save size={14} /> {saving ? 'جاري الحفظ...' : 'حفظ الكروت'}</button>
          </div>
        )}
      </div>

      {cards.length === 0 ? (
        <div className="p-8 bg-white rounded-3xl border border-dashed text-center space-y-2">
          <p className="text-sm font-bold text-gray-700">لا توجد كروت لـ ({currentHourMeta.title}) بعد.</p>
          {canEdit && <button type="button" onClick={() => { startManage(); setTimeout(addCard, 0); }} className="px-4 py-2 bg-[#7a1c24] text-white rounded-xl text-xs font-black cursor-pointer">+ إضافة أول كارت</button>}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {cards.map((c, i) => (
            <div key={c.id} className="group relative overflow-hidden bg-white rounded-3xl border border-gray-200 shadow-sm hover:shadow-xl hover:-translate-y-1 transition flex flex-col">
              <button type="button" disabled={manage} onClick={() => { setViewCard(c.id); setViewTab(0); }} className="text-right flex-1 cursor-pointer disabled:cursor-default">
                {c.image
                  ? <div className="h-24 bg-cover bg-center" style={{ backgroundImage: `url(${c.image})` }}><div className="h-full w-full" style={{ background: 'linear-gradient(to top, rgba(0,0,0,.45), transparent)' }} /></div>
                  : <div className="h-2" style={{ background: grad(c.color) }} />}
                <div className="p-3.5 space-y-2">
                  <span style={{ background: 'var(--ui-icon-bg, linear-gradient(135deg,#f0cf7a,#c8962e))', color: 'var(--ui-icon-fg, #4a0e13)', borderRadius: 'var(--ui-icon-radius, 0.75rem)', border: 'var(--ui-icon-border, none)', boxShadow: 'var(--ui-icon-shadow, none)' }} className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl shadow">{c.icon}</span>
                  <strong className="block text-sm md:text-base text-gray-900 leading-tight">{c.title}</strong>
                  <span className="inline-flex px-2 py-0.5 rounded-lg text-[10px] font-black text-white" style={{ background: grad(c.color) }}>{c.tabs.length} {c.tabs.length > 1 ? 'تابات' : 'تاب'}</span>
                </div>
              </button>
              {manage && (
                <div className="flex items-center justify-between gap-1 p-2 border-t bg-gray-50">
                  <div className="flex gap-1">
                    <button type="button" onClick={() => move(i, -1)} className="p-1.5 bg-white border rounded-lg cursor-pointer"><ArrowUp size={13} /></button>
                    <button type="button" onClick={() => move(i, 1)} className="p-1.5 bg-white border rounded-lg cursor-pointer"><ArrowDown size={13} /></button>
                  </div>
                  <div className="flex gap-1">
                    <button type="button" onClick={() => setEditCard(JSON.parse(JSON.stringify(c)))} className="px-2.5 py-1.5 bg-[#f9ecee] text-[#7a1c24] rounded-lg font-black flex items-center gap-1 cursor-pointer"><Edit3 size={12} /> تعديل</button>
                    <button type="button" onClick={() => removeCard(c.id)} className="p-1.5 bg-red-50 text-red-700 rounded-lg cursor-pointer"><Trash2 size={13} /></button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* نافذة الكارت: تابات من جوه */}
      {open && !manage && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-60 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={() => setViewCard(null)}>
          <div className="bg-white w-full sm:max-w-3xl max-h-[92dvh] rounded-t-3xl sm:rounded-3xl overflow-hidden flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="relative p-4 text-white flex items-center gap-3" style={{ background: grad(open.color) }}>
              {open.image && <div className="absolute inset-0 bg-cover bg-center opacity-25" style={{ backgroundImage: `url(${open.image})` }} />}
              <span style={{ background: 'var(--ui-icon-bg, linear-gradient(135deg,#f0cf7a,#c8962e))', color: 'var(--ui-icon-fg, #4a0e13)', borderRadius: 'var(--ui-icon-radius, 0.75rem)', border: 'var(--ui-icon-border, none)', boxShadow: 'var(--ui-icon-shadow, none)' }} className="relative w-12 h-12 rounded-2xl flex items-center justify-center text-2xl shadow">{open.icon}</span>
              <div className="relative flex-1 min-w-0">
                <h4 className="text-lg font-black leading-tight">{open.title}</h4>
                <p className="text-xs text-white/80 font-bold">{currentHourMeta.title} • {openIdx + 1} من {cards.length}</p>
              </div>
              <button type="button" onClick={() => setViewCard(null)} className="relative p-2 bg-white/20 hover:bg-white/30 rounded-xl cursor-pointer"><X size={18} /></button>
            </div>
            {open.tabs.length > 1 && (
              <div className="flex gap-1.5 overflow-x-auto p-2.5 bg-gray-50 border-b">
                {open.tabs.map((t, ti) => (
                  <button key={t.id} type="button" onClick={() => setViewTab(ti)} className={`px-4 py-2 rounded-xl text-xs font-black shrink-0 cursor-pointer ${viewTab === ti ? 'text-white shadow' : 'bg-white border text-gray-700'}`} style={viewTab === ti ? { background: grad(open.color) } : undefined}>{t.title}</button>
                ))}
              </div>
            )}
            <div className="p-5 overflow-y-auto text-base leading-loose text-gray-800 flex-1">
              {isEmptyRich(open.tabs[viewTab]?.body) ? <p className="text-gray-400 text-center font-bold">لم يُضف نص لهذا التاب بعد.</p> : <RichText value={open.tabs[viewTab].body} controls={false} />}
            </div>
            <div className="p-3 border-t flex justify-between bg-gray-50">
              <button type="button" disabled={openIdx <= 0} onClick={() => go(-1)} className="px-4 py-2 bg-white border rounded-xl font-black flex items-center gap-1 disabled:opacity-30 cursor-pointer"><ChevronRight size={15} /> السابق</button>
              <button type="button" disabled={openIdx >= cards.length - 1} onClick={() => go(1)} className="px-4 py-2 bg-white border rounded-xl font-black flex items-center gap-1 disabled:opacity-30 cursor-pointer">التالي <ChevronLeft size={15} /></button>
            </div>
          </div>
        </div>
      )}

      {/* نافذة تعديل كارت (أدمن) */}
      {editCard && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-60 flex items-center justify-center p-3">
          <div className="bg-white w-full max-w-3xl max-h-[94dvh] rounded-3xl overflow-y-auto p-5 space-y-4 font-bold">
            <div className="flex justify-between items-center border-b pb-2">
              <h4 className="text-base font-black text-[#7a1c24]">{editCard.isNew ? '➕ كارت جديد' : '✏️ تعديل الكارت'}</h4>
              <button type="button" onClick={() => setEditCard(null)} className="p-1.5 bg-gray-100 rounded-xl cursor-pointer"><X size={16} /></button>
            </div>
            <div className="grid md:grid-cols-2 gap-3">
              <label><span className="block text-[11px] text-gray-500 mb-1">عنوان الكارت *</span><input className="w-full p-2.5 border rounded-xl" placeholder="مثال: أبانا الذي في السماوات" value={editCard.title} onChange={e => setEditCard({ ...editCard, title: e.target.value })} /></label>
              <label><span className="block text-[11px] text-gray-500 mb-1">الأيقونة</span>
                <input className="w-full p-2.5 border rounded-xl text-xl" value={editCard.icon} onChange={e => setEditCard({ ...editCard, icon: e.target.value })} />
              </label>
            </div>
            <div className="flex flex-wrap gap-1.5">{QUICK_ICONS.map(ic => <button key={ic} type="button" onClick={() => setEditCard({ ...editCard, icon: ic })} className={`w-9 h-9 rounded-xl border text-lg cursor-pointer ${editCard.icon === ic ? 'border-[#7a1c24] bg-[#f9ecee]' : 'bg-white'}`}>{ic}</button>)}</div>
            <div className="space-y-1.5">
              <span className="block text-[11px] text-gray-500">لون الكارت</span>
              <div className="flex flex-wrap gap-2">{Object.entries(CARD_COLORS).map(([k, c]) => <button key={k} type="button" onClick={() => setEditCard({ ...editCard, color: k })} style={{ background: `linear-gradient(to left, ${c.a}, ${c.b})` }} className={`h-9 px-3 rounded-xl text-[10px] text-white font-black cursor-pointer border-2 ${editCard.color === k ? 'border-gray-900 scale-105' : 'border-transparent'}`}>{c.label}</button>)}</div>
            </div>
            <div className="space-y-1.5">
              <span className="block text-[11px] text-gray-500">صورة الكارت (اختياري)</span>
              <div className="flex flex-wrap items-center gap-2">
                <label className="px-3 py-2 bg-gray-50 border rounded-xl cursor-pointer flex items-center gap-1"><ImageIcon size={14} /> رفع صورة<input type="file" accept="image/*" className="hidden" onChange={e => pickImage(e.target.files?.[0])} /></label>
                <input className="flex-1 min-w-[180px] p-2.5 border rounded-xl text-xs" placeholder="أو رابط صورة https://..." value={editCard.image?.startsWith('data:') ? '' : editCard.image} onChange={e => setEditCard({ ...editCard, image: e.target.value })} />
                {editCard.image && <button type="button" onClick={() => setEditCard({ ...editCard, image: '' })} className="px-3 py-2 bg-red-50 text-red-700 rounded-xl cursor-pointer">إزالة</button>}
              </div>
              {editCard.image && <div className="h-24 rounded-2xl bg-cover bg-center border" style={{ backgroundImage: `url(${editCard.image})` }} />}
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between"><strong className="text-sm text-[#7a1c24]">التابات داخل الكارت</strong>
                <button type="button" onClick={() => setEditCard({ ...editCard, tabs: [...editCard.tabs, { id: newId('t'), title: `تاب ${editCard.tabs.length + 1}`, body: '' }] })} className="px-3 py-1.5 bg-[#f9ecee] text-[#7a1c24] rounded-xl font-black cursor-pointer">+ تاب</button></div>
              {editCard.tabs.map((t, ti) => (
                <div key={t.id} className="p-3 rounded-2xl border bg-gray-50 space-y-2">
                  <div className="flex gap-2">
                    <input className="flex-1 p-2 border rounded-xl bg-white" placeholder="اسم التاب (مثال: النص / ماذا تصلي)" value={t.title} onChange={e => setEditCard({ ...editCard, tabs: editCard.tabs.map((x, xi) => (xi === ti ? { ...x, title: e.target.value } : x)) })} />
                    {editCard.tabs.length > 1 && <button type="button" onClick={() => setEditCard({ ...editCard, tabs: editCard.tabs.filter((_, xi) => xi !== ti) })} className="p-2 bg-red-50 text-red-700 rounded-xl cursor-pointer"><Trash2 size={14} /></button>}
                  </div>
                  <RichTextEditor minHeight={160} placeholder="النص..." value={t.body} onChange={v => setEditCard(prev => ({ ...prev, tabs: prev.tabs.map((x, xi) => (xi === ti ? { ...x, body: v } : x)) }))} />
                </div>
              ))}
            </div>
            <div className="flex gap-2 pt-2 border-t">
              <button type="button" onClick={commitCard} className="flex-1 py-3 bg-[#7a1c24] text-white rounded-xl font-black cursor-pointer">تثبيت الكارت</button>
              <button type="button" onClick={() => setEditCard(null)} className="px-5 py-3 bg-gray-100 rounded-xl font-black cursor-pointer">إلغاء</button>
            </div>
            <p className="text-[11px] text-gray-500">بعد تثبيت الكارت اضغط "حفظ الكروت" فوق عشان يتحفظ في الداتابيز.</p>
          </div>
        </div>
      )}
    </div>
  );
}
