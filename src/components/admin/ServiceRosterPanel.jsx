import { useEffect, useMemo, useState } from 'react';
import { Printer, Search } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { buildServiceHierarchy } from '../../utils/churchHierarchy';
import { openPrintWindow, escapeHtml as esc } from '../../lib/printWindow';

const ROLE_TEXT = { member: 'مخدوم', servant: 'خادم', head: 'أمين خدمة', vice: 'مساعد أمين', priest: 'كاهن', guardian: 'ولي أمر', worker: 'عامل' };
const ROLE_FILTERS = [
  { id: 'members', label: 'المخدومين', roles: ['member'] },
  { id: 'servants', label: 'الخدام والأمناء', roles: ['servant', 'head', 'vice'] },
  { id: 'priests', label: 'الكهنة', roles: ['priest'] },
  { id: 'guardians', label: 'أولياء الأمور', roles: ['guardian'] },
  { id: 'all', label: 'الكل', roles: ['member', 'servant', 'head', 'vice', 'priest', 'guardian', 'worker'] }
];
const COLS = [
  { id: 'role', label: 'الدور' },
  { id: 'cls', label: 'الخدمة / السنة' },
  { id: 'phone', label: 'التليفون' },
  { id: 'parents', label: 'تليفون الأب / الأم' },
  { id: 'grand', label: 'تليفون الجد والجدة (للتواصل)' },
  { id: 'address', label: 'العنوان' },
  { id: 'notes', label: 'ملاحظات الافتقاد (فاضي للكتابة)' }
];

// العنوان المخزّن ممكن يكون متكرر (اتضاف بين أقواس في كل حفظ): ناخد آخر نسخة مفصّلة بس
const cleanAddress = (addr) => {
  const t = String(addr || '').trim();
  if (!t) return '';
  const blocks = [...t.matchAll(/\(([^()]*منطقة[^()]*)\)/g)];
  return blocks.length ? blocks[blocks.length - 1][1].trim() : t;
};
const normTxt = (s) => String(s || '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim();

// ألوان مباشرة على الخانة عشان تغلب قاعدة .screen-root thead th في الـ CSS العام
const HEAD_STYLE = { background: '#7a1c24', color: '#ffffff', borderColor: '#5a1219' };

// تليفون الأب والأم والجد والجدة: من الحسابات المربوطة بالسلسلة
// (الابن ← father_id/mother_id، والجد والجدة = father_id و mother_id بتوع الأب، وكمان بتوع الأم لو متسجلين)
// الحقل القديم father_phone/mother_phone جوه حساب الابن بيتستخدم بس لو مفيش حساب مربوط
const parentPhones = (u, byId) => {
  const get = (id) => (id ? byId.get(String(id)) : null);
  const f = get(u.father_id);
  const m = get(u.mother_id);
  const ph = (x) => (x?.phone || '').trim();
  const grand = [
    ph(get(f?.father_id)) && `جد: ${ph(get(f?.father_id))}`,
    ph(get(f?.mother_id)) && `جدة: ${ph(get(f?.mother_id))}`,
    ph(get(m?.father_id)) && `جد (من الأم): ${ph(get(m?.father_id))}`,
    ph(get(m?.mother_id)) && `جدة (من الأم): ${ph(get(m?.mother_id))}`
  ].filter(Boolean).join('\n');
  return {
    father: f ? ph(f) : (u.father_id ? '' : (u.father_phone || '')),
    mother: m ? ph(m) : (u.mother_id ? '' : (u.mother_phone || '')),
    grand
  };
};

const selCls = 'w-full p-2.5 border border-gray-200 rounded-xl bg-white text-xs';

// كشف افتقاد لأي خدمة / مرحلة / فصل — من جدول الربط (service_assignments) مع طباعة PDF بجدول كبير
export default function ServiceRosterPanel({ groups = [], services = [], users = [] }) {
  const [groupName, setGroupName] = useState('');
  const [year, setYear] = useState('');
  const [clsId, setClsId] = useState('');
  const [roleFilter, setRoleFilter] = useState('members');
  const [q, setQ] = useState('');
  const [cols, setCols] = useState(['role', 'cls', 'phone', 'parents', 'grand', 'address', 'notes']);
  const [rows, setRows] = useState([]);
  const [state, setState] = useState({ loading: false, error: '' });

  const group = groups.find((g) => g.group_name === groupName) || null;
  const hierarchy = useMemo(() => (group ? buildServiceHierarchy(group.group_name, groups, services) : { years: [], ungroupedClasses: [] }), [group, groups, services]);
  const yearObj = hierarchy.years.find((y) => y.yearName === year) || null;
  const groupClasses = useMemo(() => [...hierarchy.years.flatMap((y) => y.dbClasses || []), ...(hierarchy.ungroupedClasses || [])], [hierarchy]);
  const classOptions = yearObj ? (yearObj.dbClasses || []) : groupClasses;

  useEffect(() => { setYear(''); setClsId(''); }, [groupName]);
  useEffect(() => { setClsId(''); }, [year]);

  const idsKey = groupClasses.map((c) => c.id).join(',');
  // تحميل الناس المربوطين بالخدمة
  useEffect(() => {
    if (!group) { setRows([]); return; }
    let alive = true;
    (async () => {
      setState({ loading: true, error: '' });
      const ids = groupClasses.map((c) => c.id).filter(Boolean);
      const parts = [`group_id.eq.${group.id}`];
      if (ids.length) parts.push(`class_id.in.(${ids.join(',')})`);
      const { data, error } = await supabase.from('v_service_roster').select('*').or(parts.join(','));
      if (!alive) return;
      if (error) { setState({ loading: false, error: /v_service_roster|does not exist|schema/i.test(error.message) ? 'جدول الربط مش موجود: شغّل ملف service_links.sql في Supabase.' : error.message }); setRows([]); return; }
      setRows(data || []);
      setState({ loading: false, error: '' });
    })();
    return () => { alive = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [group?.id, idsKey]);

  const userById = useMemo(() => new Map(users.map((u) => [String(u.id), u])), [users]);
  const allowedRoles = ROLE_FILTERS.find((r) => r.id === roleFilter)?.roles || [];

  const list = useMemo(() => {
    const classIdsInScope = new Set((clsId ? [clsId] : (yearObj ? (yearObj.dbClasses || []).map((c) => String(c.id)) : [])).map(String));
    const needClassScope = Boolean(clsId || yearObj);
    const byUser = new Map();
    rows.forEach((r) => {
      if (!allowedRoles.includes(r.role)) return;
      if (needClassScope && !(r.class_id != null && classIdsInScope.has(String(r.class_id)))) return;
      const key = String(r.user_id);
      const u = userById.get(key) || {};
      const cur = byUser.get(key) || { id: key, name: r.full_name || u.full_name || '—', roles: new Set(), classes: new Set(), u, phone: r.phone || u.phone || '' };
      cur.roles.add(r.role);
      // "الخدمة ← السنة" بدل اسم الفصل؛ الفصل بيتضاف بس لو اسمه فيه حاجة زيادة عن السنة (مش مجرد "- اولي")
      const cls = r.class_id != null ? services.find((c) => String(c.id) === String(r.class_id)) : null;
      if (cls) {
        const yr = String(cls.stage_name || '').trim();
        const rest = normTxt(String(cls.class_name || '').replace(yr, '').replace(/^[\s\-–—:]+/, ''));
        const extra = rest && !normTxt(yr).includes(rest) ? ` (${rest})` : '';
        cur.classes.add(`${groupName}${yr ? ` ← ${yr}` : ''}${extra}`);
      } else if (r.group_name) {
        cur.classes.add(r.group_name);
      }
      byUser.set(key, cur);
    });
    let out = [...byUser.values()].map((x) => ({ ...x, roles: [...x.roles], classes: [...x.classes] }));
    const needle = q.trim().toLowerCase();
    if (needle) out = out.filter((x) => `${x.name} ${x.phone} ${parentPhones(x.u, userById).father} ${parentPhones(x.u, userById).mother} ${parentPhones(x.u, userById).grand} ${x.u.address || ''}`.toLowerCase().includes(needle));
    out.sort((a, b) => (a.classes[0] || '').localeCompare(b.classes[0] || '', 'ar') || a.name.localeCompare(b.name, 'ar'));
    return out;
  }, [rows, allowedRoles, clsId, yearObj, userById, q, services, groupName]);

  const cell = (x, id) => {
    if (id === 'role') return x.roles.map((r) => ROLE_TEXT[r] || r).join('، ');
    if (id === 'cls') {
      const arr = x.classes;
      const hasDetailed = arr.some((c) => c.includes(' ← '));
      return (hasDetailed ? arr.filter((c) => c.includes(' ← ')) : arr).join('، ') || (year || '');
    }
    if (id === 'phone') return x.phone || '';
    if (id === 'grand') return parentPhones(x.u, userById).grand;
    if (id === 'parents') { const p = parentPhones(x.u, userById); return [p.father && `أب: ${p.father}`, p.mother && `أم: ${p.mother}`].filter(Boolean).join('\n'); }
    if (id === 'address') return cleanAddress(x.u.address) || x.u.sector || '';
    return '';
  };
  const activeCols = COLS.filter((c) => cols.includes(c.id));
  const scopeText = [groupName, year, clsId && classOptions.find((c) => String(c.id) === String(clsId))?.class_name].filter(Boolean).join(' ← ');

  const print = () => {
    if (!list.length) { alert('مفيش أسماء تتطبع. اختار خدمة فيها ناس مربوطين.'); return; }
    const head = `<tr><th class="n">م</th><th>الاسم</th>${activeCols.map((c) => `<th${c.id === 'notes' ? ' class="notes"' : ''}>${esc(c.label)}</th>`).join('')}</tr>`;
    const body = list.map((x, i) => `<tr><td class="n">${i + 1}</td><td class="nm">${esc(x.name)}</td>${activeCols.map((c) => `<td>${esc(cell(x, c.id))}</td>`).join('')}</tr>`).join('');
    const html = `<div class="wrap"><h1>كشف افتقاد — ${esc(scopeText || 'كل الخدمات')}</h1>
<div class="meta">${esc(ROLE_FILTERS.find((r) => r.id === roleFilter)?.label || '')} • العدد: ${list.length} • ${esc(new Date().toLocaleDateString('ar-EG'))}</div>
<table><thead>${head}</thead><tbody>${body}</tbody></table></div>`;
    const css = `@page { size: A4 landscape; margin: 10mm; }
.wrap { padding: 8px 12px; } h1 { font-size: 18px; margin: 4px 0; } .meta { color: #4b5563; margin-bottom: 8px; font-weight: 700; }
table { width: 100%; border-collapse: collapse; table-layout: auto; } th, td { border: 1px solid #374151; padding: 6px 7px; text-align: right; vertical-align: top; font-size: 11px; font-weight: 700; }
th { text-align: center; font-size: 13px; font-weight: 900; vertical-align: middle; }
thead { display: table-header-group; } th { background: #7a1c24; color: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
tr { page-break-inside: avoid; } td.n, th.n { width: 28px; text-align: center; } td.nm { font-weight: 800; white-space: nowrap; } th.notes { min-width: 170px; }
tbody tr { height: 30px; } td { white-space: pre-line; } td.nm { white-space: nowrap; } tbody tr:nth-child(even) td { background: #f9fafb; -webkit-print-color-adjust: exact; print-color-adjust: exact; }`;
    openPrintWindow(`كشف افتقاد ${scopeText}`, html, css);
  };

  return (
    <div className="bg-white rounded-2xl border p-3.5 space-y-3 text-xs" dir="rtl">
      <div className="font-black text-[#7a1c24] text-sm">📋 كشف الافتقاد / الأسماء (طباعة PDF)</div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div>
          <label className="block mb-1 font-bold">① الخدمة</label>
          <select className={selCls} value={groupName} onChange={(e) => setGroupName(e.target.value)}>
            <option value="">-- اختر الخدمة --</option>
            {groups.map((g) => <option key={g.id || g.group_name} value={g.group_name}>{g.group_name}</option>)}
          </select>
        </div>
        <div>
          <label className="block mb-1 font-bold">② المرحلة / السنة</label>
          <select className={selCls} value={year} onChange={(e) => setYear(e.target.value)} disabled={!hierarchy.years.length}>
            <option value="">{hierarchy.years.length ? 'كل المراحل' : 'الخدمة دي من غير مراحل'}</option>
            {hierarchy.years.map((y) => <option key={y.yearName} value={y.yearName}>{y.yearName}</option>)}
          </select>
        </div>
        <div>
          <label className="block mb-1 font-bold">③ الفصل</label>
          <select className={selCls} value={clsId} onChange={(e) => setClsId(e.target.value)} disabled={!classOptions.length}>
            <option value="">{classOptions.length ? 'كل الفصول' : 'مفيش فصول'}</option>
            {classOptions.map((c) => <option key={c.id} value={c.id}>{c.class_name}</option>)}
          </select>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {ROLE_FILTERS.map((r) => (
          <button key={r.id} type="button" onClick={() => setRoleFilter(r.id)}
            className={`px-3 py-1.5 rounded-xl border font-black cursor-pointer ${roleFilter === r.id ? 'bg-[#7a1c24] text-white border-[#7a1c24]' : 'bg-gray-50 text-gray-800'}`}>{r.label}</button>
        ))}
      </div>

      <div className="flex flex-wrap gap-x-3 gap-y-1 items-center">
        <span className="font-black text-gray-700">الأعمدة:</span>
        {COLS.map((c) => (
          <label key={c.id} className="flex items-center gap-1 cursor-pointer">
            <input type="checkbox" checked={cols.includes(c.id)} onChange={() => setCols(cols.includes(c.id) ? cols.filter((x) => x !== c.id) : [...cols, c.id])} /> {c.label}
          </label>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[180px]">
          <Search size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input className={`${selCls} pr-9`} placeholder="بحث بالاسم أو التليفون أو العنوان..." value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <button type="button" onClick={print} disabled={!group || !list.length}
          className="px-4 py-2.5 rounded-xl bg-[#7a1c24] text-white font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed">
          <Printer size={14} /> طباعة / حفظ PDF ({list.length})
        </button>
      </div>

      {!group && <div className="p-6 text-center text-gray-500 font-bold border rounded-xl bg-gray-50">اختار الخدمة (وبعدها المرحلة والفصل لو عايز) عشان تظهر الأسماء.</div>}
      {state.loading && <div className="text-gray-500 font-bold">جاري التحميل…</div>}
      {state.error && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 font-bold">{state.error}</div>}
      {group && !state.loading && !state.error && list.length === 0 && (
        <div className="p-4 text-center text-gray-500 font-bold border rounded-xl bg-gray-50">مفيش حد مربوط بالاختيار ده. اربط الناس بالخدمة من شاشة الحسابات أولًا.</div>
      )}

      {list.length > 0 && (
        <div className="overflow-auto max-h-[52dvh] border rounded-xl">
          <table className="w-full text-[11px] border-collapse">
            <thead className="sticky top-0 z-10">
              <tr>
                <th style={HEAD_STYLE} className="p-2 border w-8 text-center text-xs font-black">م</th>
                <th style={HEAD_STYLE} className="p-2 border text-center text-xs font-black">الاسم</th>
                {activeCols.map((c) => <th key={c.id} style={HEAD_STYLE} className="p-2 border text-center text-xs font-black">{c.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {list.map((x, i) => (
                <tr key={x.id} className={i % 2 ? 'bg-gray-50' : 'bg-white'}>
                  <td className="p-1.5 border text-center">{i + 1}</td>
                  <td className="p-1.5 border font-black whitespace-nowrap">{x.name}</td>
                  {activeCols.map((c) => <td key={c.id} className="p-1.5 border font-semibold whitespace-pre-line">{cell(x, c.id)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
