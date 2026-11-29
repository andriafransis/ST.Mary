import { useState } from 'react';
import { X, Palette, RotateCcw, Save } from 'lucide-react';
import { PALETTE, ICON_STYLES, sanitizeTheme, savePriestTheme } from '../../lib/priestTheme';

const CARD_NAMES = {
  service_hub: '🏫 الخدمة', confessions: '🙏 الاعترافات', family_visitation: '👨‍👩‍👧‍👦 افتقاد الأسر',
  event_invitations: '💌 دعوات المناسبات', certificates: '📜 التوثيق وخلو الموانع', masses: '⛪ القداسات',
  personal: '📅 الجدول الخاص', cases: '🔍 بحث الحالة', edu_center: '🎓 المركز التعليمي', joseph_arimathea: '🕊️ يوسف الرامي'
};

const Swatch = ({ id, active, onClick }) => {
  const p = PALETTE[id];
  return (
    <button type="button" onClick={onClick} title={p.label}
      className={`h-9 min-w-[56px] px-2 rounded-xl text-[10px] font-black text-white cursor-pointer border-2 transition ${active ? 'border-gray-900 scale-105 shadow-md' : 'border-transparent opacity-90 hover:opacity-100'}`}
      style={{ background: `linear-gradient(to left, ${p.a}, ${p.b})` }}>{p.label}</button>
  );
};

export default function PriestThemeManager({ cfg, onClose }) {
  const [draft, setDraft] = useState(sanitizeTheme(cfg));
  const [saving, setSaving] = useState(false);
  const setCard = (id, key) => setDraft((d) => {
    const cards = { ...d.cards };
    if (key) cards[id] = key; else delete cards[id];
    return { ...d, cards };
  });
  const save = async () => {
    setSaving(true);
    const { error } = await savePriestTheme(draft);
    setSaving(false);
    if (error) { alert('تعذر الحفظ: ' + error.message); return; }
    onClose();
  };
  return (
    <div className="fixed inset-0 bg-black/55 backdrop-blur-sm flex items-center justify-center p-3 z-60" dir="rtl">
      <div className="bg-white rounded-3xl w-full max-w-2xl max-h-[92dvh] overflow-y-auto p-5 space-y-4 text-xs font-bold">
        <div className="flex justify-between items-center border-b pb-2">
          <h3 className="text-base font-black text-[#7a1c24] flex items-center gap-2"><Palette size={18} /> تخصيص ألوان صفحة الكاهن</h3>
          <button type="button" onClick={onClose} className="p-1.5 bg-gray-100 rounded-xl cursor-pointer"><X size={16} /></button>
        </div>

        <div className="space-y-2">
          <strong className="block text-sm">اللون العام (لكل الكروت والبانرات والتابات)</strong>
          <div className="flex flex-wrap gap-2">
            {Object.keys(PALETTE).map((k) => <Swatch key={k} id={k} active={draft.all === k} onClick={() => setDraft({ ...draft, all: k })} />)}
          </div>
        </div>

        <div className="space-y-2">
          <strong className="block text-sm">شكل مربع الأيقونة</strong>
          <div className="flex flex-wrap gap-2">
            {Object.entries(ICON_STYLES).map(([k, st]) => (
              <button key={k} type="button" onClick={() => setDraft({ ...draft, icon: k })}
                className={`flex items-center gap-2 px-3 py-2 rounded-xl border-2 cursor-pointer ${draft.icon === k ? 'border-gray-900' : 'border-gray-200'}`}>
                <span className="w-8 h-8 rounded-lg flex items-center justify-center text-lg" style={{ background: st.bg, color: st.color }}>🙏</span>{st.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <strong className="block text-sm">لون مختلف لكارت معيّن (اختياري)</strong>
          <div className="space-y-2">
            {Object.entries(CARD_NAMES).map(([id, name]) => (
              <div key={id} className="flex flex-wrap items-center gap-2 p-2 rounded-2xl bg-gray-50 border">
                <span className="w-40 font-black">{name}</span>
                <button type="button" onClick={() => setCard(id, '')} className={`px-2.5 h-9 rounded-xl border-2 cursor-pointer ${!draft.cards[id] ? 'border-gray-900 bg-white' : 'border-gray-200 bg-white'}`}>العام</button>
                {Object.keys(PALETTE).map((k) => <Swatch key={k} id={k} active={draft.cards[id] === k} onClick={() => setCard(id, k)} />)}
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-2 border-t">
          <button type="button" disabled={saving} onClick={save} className="flex-1 py-3 bg-[#7a1c24] text-white rounded-xl font-black flex items-center justify-center gap-1.5 cursor-pointer"><Save size={15} /> {saving ? 'جاري الحفظ...' : 'حفظ لكل الكهنة'}</button>
          <button type="button" onClick={() => setDraft(sanitizeTheme({}))} className="px-4 py-3 bg-gray-100 rounded-xl font-black flex items-center gap-1 cursor-pointer"><RotateCcw size={14} /> الافتراضي</button>
        </div>
      </div>
    </div>
  );
}
