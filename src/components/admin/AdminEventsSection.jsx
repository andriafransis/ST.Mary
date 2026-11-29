import { useState } from 'react';
import { CalendarPlus, Edit3, Trash2, Clock, MapPin, UserRound } from 'lucide-react';
import { emptyEvent } from '../../utils/churchHierarchy';
import { TypePicker } from './ServiceBuilder';
import PlacePicker from './PlacePicker';
import EventTimePicker from './EventTimePicker';
import { useEventTypes, saveEventTypes } from '../../lib/eventTypes';

const inputCls = 'w-full p-2.5 border border-gray-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#7a1c24]/25 focus:border-[#7a1c24]/50';
const labelCls = 'block text-[11px] font-black text-gray-600 mb-1';

export default function AdminEventsSection({
  events = [],
  priestsList = [],
  isAdmin,
  canEdit = true,
  canDelete = true,
  requireAdminGuard,
  onAddEvent,
  onUpdateEvent,
  onDeleteEvent
}) {
  const [evForm, setEvForm] = useState(emptyEvent);
  const [editingEvId, setEditingEvId] = useState(null);
  const types = useEventTypes();
  const [filter, setFilter] = useState('');
  const set = (patch) => setEvForm({ ...evForm, ...patch });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (requireAdminGuard && !requireAdminGuard(editingEvId ? 'edit' : 'add')) return;
    if (!String(evForm.event_time || '').trim()) { alert('حدد اليوم والساعة (أو اكتب الميعاد).'); return; }
    const payload = { ...evForm, event_type: evForm.event_type || types[0] || 'موعد' };
    if (editingEvId) {
      onUpdateEvent({ ...payload, id: editingEvId });
      setEditingEvId(null);
    } else {
      onAddEvent(payload);
    }
    setEvForm(emptyEvent);
  };

  const usedTypes = [...new Set(events.map((ev) => ev.event_type).filter(Boolean))];
  const shown = filter ? events.filter((ev) => ev.event_type === filter) : events;

  return (
    <div className="space-y-3 text-xs">
      {isAdmin && (
        <form onSubmit={handleSubmit} className="bg-white p-4 rounded-3xl border border-gray-200 space-y-3 font-bold shadow-2xs">
          <h3 className="text-sm font-black flex items-center gap-1.5 text-[#7a1c24]">
            <CalendarPlus size={16} /> {editingEvId ? 'تعديل الموعد' : 'إضافة موعد (قداس / عشية / اجتماع…)'}
          </h3>

          <div>
            <label className={labelCls}>نوع الموعد</label>
            <TypePicker
              value={evForm.event_type}
              onChange={(v) => set({ event_type: v })}
              useTypes={useEventTypes}
              saveTypes={saveEventTypes}
              emptyHint="أضف نوع موعد (قداس، عشية…) بزر نوع جديد."
            />
          </div>

          <div className="grid md:grid-cols-2 gap-2.5">
            <div>
              <label className={labelCls}>الاسم *</label>
              <input required placeholder="مثال: قداس الأربعاء" className={inputCls} value={evForm.title} onChange={(e) => set({ title: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>الموعد *</label>
              <EventTimePicker value={evForm.event_time} onChange={(v) => set({ event_time: v })} />
            </div>
            <div>
              <label className={labelCls}>المكان *</label>
              <PlacePicker value={evForm.place} onChange={(v) => set({ place: v })} />
            </div>
            <div>
              <label className={labelCls}>الأب الكاهن المصلي</label>
              <div className="flex gap-1.5">
                {priestsList.length > 0 && (
                  <select value="" onChange={(e) => { if (e.target.value) set({ priest_name: e.target.value }); }} className="p-2.5 border border-gray-200 rounded-xl bg-gray-50 max-w-36 text-[12px]">
                    <option value="">اختر…</option>
                    {priestsList.map((p) => <option key={p.id} value={p.full_name}>{p.full_name}</option>)}
                  </select>
                )}
                <input placeholder="اسم الكاهن" className={inputCls} value={evForm.priest_name || ''} onChange={(e) => set({ priest_name: e.target.value })} />
              </div>
            </div>
          </div>

          <div className="flex gap-2">
            <button type="submit" className="flex-1 py-3 bg-[#7a1c24] text-white rounded-xl font-black shadow cursor-pointer">
              {editingEvId ? '💾 حفظ التعديل' : '➕ حفظ الموعد'}
            </button>
            {editingEvId && (
              <button type="button" onClick={() => { setEditingEvId(null); setEvForm(emptyEvent); }} className="px-5 border rounded-xl bg-white font-black cursor-pointer">إلغاء</button>
            )}
          </div>
        </form>
      )}

      {usedTypes.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          <button type="button" onClick={() => setFilter('')} className={`px-3 py-1.5 rounded-full text-[11px] font-black border cursor-pointer ${!filter ? 'bg-[#7a1c24] text-white border-[#7a1c24]' : 'bg-white text-gray-700'}`}>الكل ({events.length})</button>
          {usedTypes.map((t) => (
            <button key={t} type="button" onClick={() => setFilter(t === filter ? '' : t)} className={`px-3 py-1.5 rounded-full text-[11px] font-black border cursor-pointer ${filter === t ? 'bg-[#7a1c24] text-white border-[#7a1c24]' : 'bg-white text-gray-700'}`}>{t}</button>
          ))}
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-2">
        {shown.map((ev) => (
          <div key={ev.id} className="bg-white p-3.5 rounded-2xl border border-gray-200 shadow-2xs space-y-1.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <span className="inline-block px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-black text-[10px] mb-1">{ev.event_type}</span>
                <strong className="block text-sm text-gray-900">{ev.title}</strong>
              </div>
              {isAdmin && (canEdit || canDelete) && (
                <div className="flex gap-1 shrink-0">
                  {canEdit && <button type="button" onClick={() => { setEditingEvId(ev.id); setEvForm({ ...emptyEvent, ...ev }); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="p-2 bg-gray-100 hover:bg-amber-100 rounded-lg cursor-pointer" title="تعديل"><Edit3 size={13} /></button>}
                  {canDelete && <button type="button" onClick={() => { if (requireAdminGuard && !requireAdminGuard('delete')) return; if (confirm(`مسح "${ev.title}"؟`)) onDeleteEvent(ev.id); }} className="p-2 bg-red-50 hover:bg-red-100 text-red-700 rounded-lg cursor-pointer" title="مسح"><Trash2 size={13} /></button>}
                </div>
              )}
            </div>
            <div className="text-[11px] text-gray-600 font-bold space-y-0.5">
              {ev.event_time && <p className="flex items-center gap-1"><Clock size={11} /> {ev.event_time}</p>}
              {ev.place && <p className="flex items-center gap-1"><MapPin size={11} /> {ev.place}</p>}
              {ev.priest_name && <p className="flex items-center gap-1"><UserRound size={11} /> {ev.priest_name}</p>}
            </div>
          </div>
        ))}
        {shown.length === 0 && <p className="text-gray-500 font-bold p-4">مفيش مواعيد لسه.</p>}
      </div>
    </div>
  );
}
