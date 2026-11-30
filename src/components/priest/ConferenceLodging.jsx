import { useMemo, useState } from 'react';
import { Building2, Plus, Trash2, Printer, Wand2, Users, BedDouble, X } from 'lucide-react';
import { normalizeBuses } from './BusTripManager';
import { openPrintWindow, escapeHtml } from '../../lib/printWindow';

// تسكين المؤتمر: مباني ← أدوار ← غرف ← أفراد. الراكبين بيتسحبوا من حجز الأتوبيسات.
const uid = (p) => `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
const FLOOR_NAMES = ['الدور الأرضي', 'الدور الأول', 'الدور الثاني', 'الدور الثالث', 'الدور الرابع', 'الدور الخامس', 'الدور السادس', 'الدور السابع'];
const AC_TYPES = ['مكيفة ❄️', 'مروحة 🌀', 'بدون تكييف'];
const GENDERS = ['ذكور', 'إناث', 'مختلط (عائلات)'];
const genderOk = (roomGender, personGender) => !personGender || roomGender.startsWith('مختلط') || (roomGender === 'ذكور' && personGender === 'ذكر') || (roomGender === 'إناث' && personGender === 'أنثى');

export const emptyLodging = () => ({ buildings: [] });
export const normalizeLodging = (v) => {
  const b = Array.isArray(v?.buildings) ? v.buildings : [];
  return { buildings: b.map(x => ({ id: x.id || uid('b'), name: x.name || 'مبنى', floors: (x.floors || []).map(f => ({ id: f.id || uid('f'), name: f.name || 'دور', rooms: (f.rooms || []).map(r => ({ id: r.id || uid('r'), name: r.name || 'غرفة', capacity: Number(r.capacity || 2), gender: r.gender || 'ذكور', ac: r.ac || '', occupants_note: r.occupants_note || '', occupants: Array.isArray(r.occupants) ? r.occupants : [] })) })) })) };
};

export default function ConferenceLodging({ value, onChange, rawBuses, localUsers = [], title = 'المؤتمر' }) {
  const lodging = normalizeLodging(value);
  const set = (next) => onChange(next);
  const [bName, setBName] = useState('');
  const [floorCount, setFloorCount] = useState({});
  const [floorName, setFloorName] = useState({});
  const [roomForm, setRoomForm] = useState({});
  const [open, setOpen] = useState(true);

  // الأفراد من حجز الأتوبيسات (بدون تكرار)
  const people = useMemo(() => {
    const map = new Map();
    normalizeBuses(rawBuses).forEach(bus => (bus.seats || []).forEach(s => {
      if (s.isDoor || !s.occupant) return;
      const name = String(s.occupant).trim();
      const phone = String(s.phone || '').replace(/\s+/g, '');
      const lu = s.user_id ? localUsers.find(u => u.id === s.user_id) : localUsers.find(u => (phone && String(u.phone || '').replace(/\s+/g, '') === phone) || u.full_name === name);
      const key = s.user_id || (phone.length >= 6 ? phone : name);
      if (!map.has(key)) map.set(key, { key, name, gender: lu?.gender || '' });
    }));
    return Array.from(map.values());
  }, [rawBuses, localUsers]);

  const assignedKeys = new Set(lodging.buildings.flatMap(b => b.floors.flatMap(f => f.rooms.flatMap(r => r.occupants.map(o => o.key)))));
  const unassigned = people.filter(p => !assignedKeys.has(p.key));
  const totalCap = lodging.buildings.reduce((n, b) => n + b.floors.reduce((m, f) => m + f.rooms.reduce((k, r) => k + r.capacity, 0), 0), 0);
  const roomsCount = lodging.buildings.reduce((n, b) => n + b.floors.reduce((m, f) => m + f.rooms.length, 0), 0);

  const mutate = (fn) => { const copy = JSON.parse(JSON.stringify(lodging)); fn(copy); set(copy); };
  const addBuilding = () => { const n = bName.trim(); if (!n) return; mutate(l => l.buildings.push({ id: uid('b'), name: n, floors: [] })); setBName(''); };
  const addFloors = (bid) => {
    const cnt = Math.max(1, Math.min(12, Number(floorCount[bid] || 1)));
    const custom = String(floorName[bid] || '').trim();
    mutate(l => { const b = l.buildings.find(x => x.id === bid); for (let i = 0; i < cnt; i++) b.floors.push({ id: uid('f'), name: custom ? (cnt > 1 ? `${custom} ${i + 1}` : custom) : (FLOOR_NAMES[b.floors.length] || `الدور ${b.floors.length}`), rooms: [] }); });
    setFloorCount({ ...floorCount, [bid]: 1 });
    setFloorName({ ...floorName, [bid]: '' });
  };
  const rf = (fid) => ({ count: 1, capacity: 4, gender: 'ذكور', ac: 'مكيفة ❄️', prefix: 'غرفة', ...(roomForm[fid] || {}) });
  const addRooms = (bid, fid) => {
    const f = rf(fid);
    mutate(l => {
      const fl = l.buildings.find(x => x.id === bid).floors.find(x => x.id === fid);
      for (let i = 0; i < Math.max(1, Math.min(60, Number(f.count))); i++) fl.rooms.push({ id: uid('r'), name: `${f.prefix} ${fl.rooms.length + 1}`, capacity: Math.max(1, Number(f.capacity)), gender: f.gender, ac: f.ac, occupants: [] });
    });
  };
  const edit = (bid, fid, rid, patch) => mutate(l => { const r = l.buildings.find(x => x.id === bid).floors.find(x => x.id === fid).rooms.find(x => x.id === rid); Object.assign(r, patch); });
  const delRoom = (bid, fid, rid) => mutate(l => { const fl = l.buildings.find(x => x.id === bid).floors.find(x => x.id === fid); fl.rooms = fl.rooms.filter(r => r.id !== rid); });
  const delFloor = (bid, fid) => { if (!confirm('حذف الدور بغرفه؟')) return; mutate(l => { const b = l.buildings.find(x => x.id === bid); b.floors = b.floors.filter(f => f.id !== fid); }); };
  const delBuilding = (bid) => { if (!confirm('حذف المبنى بكل أدواره وغرفه؟')) return; mutate(l => { l.buildings = l.buildings.filter(b => b.id !== bid); }); };
  const addOccupant = (bid, fid, rid, key) => {
    const p = people.find(x => x.key === key); if (!p) return;
    mutate(l => { const r = l.buildings.find(x => x.id === bid).floors.find(x => x.id === fid).rooms.find(x => x.id === rid); if (r.occupants.length < r.capacity) r.occupants.push({ key: p.key, name: p.name, gender: p.gender }); });
  };
  const removeOccupant = (bid, fid, rid, key) => mutate(l => { const r = l.buildings.find(x => x.id === bid).floors.find(x => x.id === fid).rooms.find(x => x.id === rid); r.occupants = r.occupants.filter(o => o.key !== key); });

  const autoDistribute = () => {
    const pool = [...unassigned];
    if (!pool.length) return alert('كل الأفراد متسكنين بالفعل.');
    let placed = 0;
    mutate(l => {
      l.buildings.forEach(b => b.floors.forEach(f => f.rooms.forEach(r => {
        for (let i = pool.length - 1; i >= 0 && r.occupants.length < r.capacity; i--) {
          if (genderOk(r.gender, pool[i].gender)) { const p = pool.splice(i, 1)[0]; r.occupants.push({ key: p.key, name: p.name, gender: p.gender }); placed++; }
        }
      })));
    });
    setTimeout(() => alert(`تم تسكين ${placed} فرد${pool.length ? ` — متبقي ${pool.length} بدون غرفة (الغرف المتاحة ما تكفي أو النوع غير مطابق)` : ''}`), 50);
  };

  const printSheet = () => {
    if (!roomsCount) return alert('أضف مباني وغرف أولاً.');
    const sections = lodging.buildings.map(b => {
      const rows = b.floors.flatMap(f => f.rooms.map(r => `<tr><td>${escapeHtml(f.name)}</td><td class="b">${escapeHtml(r.name)}</td><td>${escapeHtml(r.gender)}${r.ac ? '<br>' + escapeHtml(r.ac) : ''}</td><td>${r.occupants.length}/${r.capacity}</td><td class="r">${r.occupants.map((o, i) => `${i + 1}. ${escapeHtml(o.name)}`).join('<br>') || '—'}</td><td class="sg"></td></tr>`)).join('');
      return `<section class="pg"><div class="top"><div><h1>كشف تسكين ${escapeHtml(title)}</h1><div class="st">${escapeHtml(b.name)}</div></div></div>
<table><thead><tr><th style="width:12%">الدور</th><th style="width:12%">الغرفة</th><th style="width:10%">النوع</th><th style="width:8%">السراير</th><th>الأسماء</th><th style="width:12%">استلام المفتاح</th></tr></thead><tbody>${rows || '<tr><td colspan="6">لا توجد غرف</td></tr>'}</tbody></table></section>`;
    }).join('');
    const un = unassigned.length ? `<section class="pg"><div class="top"><h1>غير مسكّنين (${unassigned.length})</h1></div><div class="un">${unassigned.map((p, i) => `${i + 1}. ${escapeHtml(p.name)}`).join('<br>')}</div></section>` : '';
    const css = `@page{size:A4 portrait;margin:10mm}.pg{page-break-after:always}.pg:last-child{page-break-after:auto}
.top{border-bottom:3px solid #7a1c24;padding-bottom:6px;margin-bottom:8px}h1{margin:0;font-size:19px;color:#7a1c24}.st{font-size:15px;font-weight:900}
table{width:100%;border-collapse:collapse;font-size:11.5px}th,td{border:1px solid #333;padding:5px 6px;text-align:center;vertical-align:top}
th{background:#7a1c24;color:#fff;font-weight:900}td.r{text-align:right}td.b{font-weight:900}td.sg{height:34px}tbody tr:nth-child(even) td{background:#f7f2f2}.un{font-size:13px;line-height:2}`;
    openPrintWindow('كشف التسكين', sections + un, css);
  };

  const cell = 'p-2 border border-gray-200 rounded-xl bg-white text-xs';
  return (
    <div className="bg-white rounded-3xl border border-gray-200 shadow-sm overflow-hidden text-xs">
      <button type="button" onClick={() => setOpen(!open)} className="w-full relative overflow-hidden bg-linear-to-l from-[#7a1c24] via-[#8f2530] to-[#a8404b] text-white p-4 flex flex-wrap items-center justify-between gap-3 cursor-pointer text-right">
        <span className="flex items-center gap-3">
          <span style={{ background: 'var(--ui-icon-bg, linear-gradient(135deg,#f0cf7a,#c8962e))', color: 'var(--ui-icon-fg, #4a0e13)', borderRadius: 'var(--ui-icon-radius, 0.75rem)', border: 'var(--ui-icon-border, none)', boxShadow: 'var(--ui-icon-shadow, none)' }} className="w-11 h-11 rounded-2xl flex items-center justify-center shadow"><Building2 size={22} /></span>
          <span><strong className="block text-base font-black">السكن والتسكين</strong><span className="text-white/80 font-bold">مباني • أدوار • غرف • توزيع الأفراد</span></span>
        </span>
        <span className="flex flex-wrap gap-2 font-black">
          <span className="px-3 py-1.5 rounded-xl bg-white/15">🏢 {lodging.buildings.length} مبنى</span>
          <span className="px-3 py-1.5 rounded-xl bg-white/15">🚪 {roomsCount} غرفة / {totalCap} سرير</span>
          <span className="px-3 py-1.5 rounded-xl bg-white/15">👥 {people.length - unassigned.length}/{people.length} متسكن</span>
        </span>
      </button>

      {open && (
        <div className="p-4 space-y-4">
          <div className="flex flex-wrap gap-2 items-center">
            <input placeholder="اسم مبنى جديد (مثال: مبنى الشباب)" className={`${cell} flex-1 min-w-[200px]`} value={bName} onChange={e => setBName(e.target.value)} />
            <button type="button" onClick={addBuilding} className="px-4 py-2.5 bg-[#7a1c24] text-white rounded-xl font-black flex items-center gap-1 cursor-pointer"><Plus size={14} /> إضافة مبنى</button>
            <button type="button" onClick={autoDistribute} className="px-4 py-2.5 bg-[#f9ecee] text-[#7a1c24] border border-[#e8c9cd] rounded-xl font-black flex items-center gap-1 cursor-pointer"><Wand2 size={14} /> توزيع تلقائي</button>
            <button type="button" onClick={printSheet} className="px-4 py-2.5 bg-gray-900 text-white rounded-xl font-black flex items-center gap-1 cursor-pointer"><Printer size={14} /> طباعة كشف التسكين</button>
          </div>

          {people.length === 0 && <p className="p-3 bg-amber-50 border border-amber-200 rounded-xl font-bold text-amber-900">لا يوجد أفراد محجوزين في الأتوبيسات لسه — الأفراد بيتسحبوا من حجز الأتوبيسات اللي فوق.</p>}

          {lodging.buildings.map(b => (
            <div key={b.id} className="rounded-3xl border-2 border-[#e8c9cd] overflow-hidden">
              <div className="bg-[#f9ecee] p-3 flex flex-wrap items-center justify-between gap-2">
                <strong className="text-sm text-[#7a1c24] flex items-center gap-1.5"><Building2 size={16} /> <input className="bg-transparent border-b border-dashed border-[#c9a0a6] font-black outline-none w-40" value={b.name} onChange={e => mutate(l => { l.buildings.find(x => x.id === b.id).name = e.target.value; })} /> <span className="text-gray-500 font-bold">({b.floors.length} دور)</span></strong>
                <div className="flex flex-wrap items-center gap-1.5">
                  <input className={`${cell} w-36`} placeholder="اسم الدور (اختياري)" value={floorName[b.id] || ''} onChange={e => setFloorName({ ...floorName, [b.id]: e.target.value })} />
                  <input type="number" min="1" max="12" className={`${cell} w-16`} title="عدد الأدوار" value={floorCount[b.id] || 1} onChange={e => setFloorCount({ ...floorCount, [b.id]: e.target.value })} />
                  <button type="button" onClick={() => addFloors(b.id)} className="px-3 py-2 bg-white border border-[#e8c9cd] text-[#7a1c24] rounded-xl font-black cursor-pointer">+ أدوار</button>
                  <button type="button" onClick={() => delBuilding(b.id)} className="p-2 bg-red-50 text-red-700 rounded-xl cursor-pointer"><Trash2 size={14} /></button>
                </div>
              </div>
              <div className="p-3 space-y-3">
                {b.floors.length === 0 && <p className="text-gray-400 font-bold text-center py-2">أضف أدوار للمبنى.</p>}
                {b.floors.map(f => {
                  const x = rf(f.id);
                  const upd = (patch) => setRoomForm({ ...roomForm, [f.id]: { ...x, ...patch } });
                  return (
                    <div key={f.id} className="rounded-2xl border border-gray-200 bg-gray-50/60 p-3 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <strong className="text-sm flex items-center gap-1">🪜 <input className="bg-transparent border-b border-dashed border-gray-300 font-black outline-none w-32" value={f.name} onChange={e => mutate(l => { l.buildings.find(x => x.id === b.id).floors.find(x => x.id === f.id).name = e.target.value; })} /> <span className="text-gray-400 font-bold">({f.rooms.length} غرفة • {f.rooms.reduce((n, r) => n + r.capacity, 0)} سرير)</span></strong>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <input className={`${cell} w-20`} placeholder="بادئة" value={x.prefix} onChange={e => upd({ prefix: e.target.value })} />
                          <input type="number" min="1" className={`${cell} w-16`} title="عدد الغرف" value={x.count} onChange={e => upd({ count: e.target.value })} />
                          <input type="number" min="1" className={`${cell} w-16`} title="عدد السراير في الغرفة" value={x.capacity} onChange={e => upd({ capacity: e.target.value })} />
                          <select className={cell} value={x.gender} onChange={e => upd({ gender: e.target.value })}>{GENDERS.map(g => <option key={g}>{g}</option>)}</select>
                          <select className={cell} value={x.ac} onChange={e => upd({ ac: e.target.value })}>{AC_TYPES.map(g => <option key={g}>{g}</option>)}</select>
                          <button type="button" onClick={() => addRooms(b.id, f.id)} className="px-3 py-2 bg-[#7a1c24] text-white rounded-xl font-black cursor-pointer">+ غرف</button>
                          <button type="button" onClick={() => delFloor(b.id, f.id)} className="p-2 bg-red-50 text-red-700 rounded-xl cursor-pointer"><Trash2 size={13} /></button>
                        </div>
                      </div>
                      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        {f.rooms.map(r => {
                          const full = r.occupants.length >= r.capacity;
                          const candidates = unassigned.filter(p => genderOk(r.gender, p.gender));
                          return (
                            <div key={r.id} className={`relative overflow-hidden bg-white rounded-2xl border p-3 space-y-2 ${full ? 'border-emerald-300' : 'border-gray-200'}`}>
                              <span className={`absolute top-0 right-0 left-0 h-1 ${r.gender === 'ذكور' ? 'bg-sky-500' : r.gender === 'إناث' ? 'bg-pink-500' : 'bg-amber-500'}`} />
                              <div className="flex items-center justify-between gap-1 pt-1">
                                <input className="font-black text-sm bg-transparent border-b border-dashed border-gray-300 w-24 outline-none" value={r.name} onChange={e => edit(b.id, f.id, r.id, { name: e.target.value })} />
                                <div className="flex items-center gap-1">
                                  <BedDouble size={13} className="text-gray-400" />
                                  <input type="number" min="1" className="w-11 p-1 border rounded-lg text-center" value={r.capacity} onChange={e => edit(b.id, f.id, r.id, { capacity: Math.max(1, Number(e.target.value)) })} />
                                  <button type="button" onClick={() => delRoom(b.id, f.id, r.id)} className="p-1 text-red-600 cursor-pointer"><X size={14} /></button>
                                </div>
                              </div>
                              <div className="grid grid-cols-2 gap-1.5">
                                <select className="w-full p-1.5 border rounded-lg bg-gray-50" value={r.gender} onChange={e => edit(b.id, f.id, r.id, { gender: e.target.value })}>{GENDERS.map(g => <option key={g}>{g}</option>)}</select>
                                <select className="w-full p-1.5 border rounded-lg bg-gray-50" value={r.ac || ''} onChange={e => edit(b.id, f.id, r.id, { ac: e.target.value })}><option value="">التكييف؟</option>{AC_TYPES.map(g => <option key={g}>{g}</option>)}</select>
                              </div>
                              <div className="space-y-1 min-h-[24px]">
                                {r.occupants.map(o => (
                                  <div key={o.key} className="flex items-center justify-between gap-1 px-2 py-1 bg-[#f9ecee] text-[#7a1c24] rounded-lg font-bold">
                                    <span className="truncate">{o.name}</span>
                                    <button type="button" onClick={() => removeOccupant(b.id, f.id, r.id, o.key)} className="cursor-pointer"><X size={12} /></button>
                                  </div>
                                ))}
                              </div>
                              {!full && (
                                <select className="w-full p-1.5 border rounded-lg bg-white" value="" onChange={e => e.target.value && addOccupant(b.id, f.id, r.id, e.target.value)}>
                                  <option value="">+ إضافة فرد ({r.occupants.length}/{r.capacity})</option>
                                  {candidates.map(p => <option key={p.key} value={p.key}>{p.name}</option>)}
                                </select>
                              )}
                              {full && <div className="text-center text-emerald-700 font-black">✓ مكتملة {r.occupants.length}/{r.capacity}</div>}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          {unassigned.length > 0 && lodging.buildings.length > 0 && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-2xl">
              <strong className="flex items-center gap-1 text-amber-900"><Users size={14} /> بدون غرفة ({unassigned.length}):</strong>
              <p className="mt-1 font-bold text-amber-950">{unassigned.map(p => p.name).join(' • ')}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
