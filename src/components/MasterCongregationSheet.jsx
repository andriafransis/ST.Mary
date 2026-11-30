import { useState, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import {
  FileSpreadsheet, Printer, Download, Search, Users,
  UserCheck, AlertCircle, UserMinus, HeartHandshake, Sparkles, LayoutGrid, List, Phone, MapPin, X
} from 'lucide-react';
import { openPrintWindow, escapeHtml } from '../lib/printWindow';
import { buildUserAddress } from '../lib/addressFormat';
import { syncUserAssignments } from '../lib/serviceLinks';

const ROLE_LABELS = {
  admin: 'سوبر أدمن',
  priest: 'أب كاهن',
  head_servant: 'أمين الخدمة',
  vice_head_servant: 'مساعد أمين الخدمة',
  servant: 'خادم مرحلة',
  meeting_servant: 'خادم اجتماع',
  mercy_servant: 'خادم إخوة رب',
  member: 'مخدوم (رعية)',
  parent: 'ولي أمر',
  pension: 'معاشات',
  worker: 'عامل / فراش كنيسة'
};

const STATUS_META = {
  active: {
    label: 'نشط / موجود',
    badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    selectClass: 'bg-emerald-50 text-emerald-950 border-emerald-300'
  },
  needs_visitation: {
    label: 'محتاج افتقاد',
    badgeClass: 'bg-amber-100 text-amber-950 border-amber-300',
    selectClass: 'bg-amber-50 text-amber-950 border-amber-300'
  },
  inactive: {
    label: 'منقطع / غياب متكرر',
    badgeClass: 'bg-rose-100 text-rose-900 border-rose-300',
    selectClass: 'bg-rose-50 text-rose-950 border-rose-300'
  },
  transferred: {
    label: 'منتقل خارج الكنيسة',
    badgeClass: 'bg-sky-100 text-sky-900 border-sky-300',
    selectClass: 'bg-sky-50 text-sky-950 border-sky-300'
  },
  departed: {
    label: 'منتقل للسماء (ذكرى ترحيم)',
    badgeClass: 'bg-slate-800 text-amber-200 border-slate-700',
    selectClass: 'bg-slate-800 text-amber-200 border-slate-700'
  }
};

const BASE_SERVICES = [
  'ابتدائي',
  'إعدادي',
  'ثانوي',
  'جامعة وخريجين',
  'المعاشات',
  'الاجتماع العام'
];

const NO_CLASS_SERVICES = ['المعاشات', 'أصحاب معاشات', 'الاجتماع العام', 'شعب عام', 'اجتماع الأرامل', 'إخوة الرب'];

const ALLOWED_SHEET_ROLES = new Set(['admin', 'priest', 'head_servant']);

const keywordService = (text, role) => {
  if (text.includes('معاش') || role === 'pension') return 'المعاشات';
  if (text.includes('ابتدائي')) return 'ابتدائي';
  if (text.includes('إعدادي') || text.includes('اعدادي')) return 'إعدادي';
  if (text.includes('ثانوي')) return 'ثانوي';
  if (text.includes('جامعة') || text.includes('خريج')) return 'جامعة وخريجين';
  if (text.includes('اجتماع') || text.includes('شعب') || text.includes('رعية')) return 'الاجتماع العام';
  return '';
};

// الخدمة المحفوظة صراحةً (service_stage) هي المرجع الأول: لو الأدمن غيّرها تفضل زي ما اختارها.
// التخمين من باقي الحقول (الفصل/الوظيفة...) بيشتغل بس لو مفيش خدمة محفوظة.
const detectUserService = (u, known = null) => {
  const explicit = String(u.service_stage || '').trim();
  // لو الخدمة المحفوظة اسم خدمة حقيقية من الداتابيز، تتعرض زي ما هي (من غير تحويلها لكلمة مفتاحية)
  if (explicit && known && known.has(explicit)) return explicit;
  if (explicit) return keywordService(explicit, u.role) || explicit;
  const fromStage = keywordService(String(u.detailed_stage || ''), u.role);
  if (fromStage) return fromStage;
  const combined = `${u.assigned_class || ''} ${u.service_role || ''} ${u.job_title || ''}`;
  return keywordService(combined, u.role) || String(u.detailed_stage || 'الاجتماع العام').trim();
};

const buildRowAddressSummary = (row) => buildUserAddress(row);

export function canExtractMasterSheet(user) {
  if (!user) return false;
  if (user.permissions?.screens?.master_sheet?.view === false) return false;
  if (user.permissions?.can_extract_master_sheet === true) return true;
  return ALLOWED_SHEET_ROLES.has(user.role);
}

export default function MasterCongregationSheet({
  users = [],
  services = [],
  serviceGroups = [],
  currentUser = null,
  churchName = 'كنيسة السيدة العذراء مريم بالمطرية',
  onUpdateUser,
  onRefresh
}) {
  const canAccess = canExtractMasterSheet(currentUser);
  const canEditStatus = ['admin', 'priest', 'head_servant'].includes(currentUser?.role) ||
    Boolean(currentUser?.permissions?.can_edit_members);
  const canReassignService = currentUser?.role === 'admin';

  const [serviceTab, setServiceTab] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [stageFilter, setStageFilter] = useState('all');
  const [sectorFilter, setSectorFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [savingRowId, setSavingRowId] = useState(null);
  const [viewMode, setViewMode] = useState(() => (typeof window !== 'undefined' && window.innerWidth < 768 ? 'cards' : 'table'));
  const [limit, setLimit] = useState(100);
  const [flash, setFlash] = useState('');
  const TITLE_KEY = 'church_master_sheet_title';
  const [sheetTitleNote, setSheetTitleNoteState] = useState(() => {
    try { return localStorage.getItem(TITLE_KEY) || 'كشف افتقاد ومتابعة الرعية والخدام'; } catch { return 'كشف افتقاد ومتابعة الرعية والخدام'; }
  });
  const setSheetTitleNote = (v) => {
    setSheetTitleNoteState(v);
    try { localStorage.setItem(TITLE_KEY, v); } catch { /* ignore */ }
  };

  const todayISO = new Date().toISOString().split('T')[0];

  const knownServices = useMemo(() => {
    const set = new Set(BASE_SERVICES);
    serviceGroups.forEach(g => { if (g?.group_name) set.add(String(g.group_name).trim()); });
    services.forEach(sv => { if (sv?.stage_name) set.add(String(sv.stage_name).trim()); });
    return set;
  }, [serviceGroups, services]);

  const sequencedUsers = useMemo(() => {
    const sorted = [...users].sort((a, b) => {
      const ta = a.created_at ? new Date(a.created_at).getTime() : 0;
      const tb = b.created_at ? new Date(b.created_at).getTime() : 0;
      if (ta !== tb) return ta - tb;
      return String(a.id).localeCompare(String(b.id));
    });

    return sorted.map((u, idx) => ({
      ...u,
      serialNo: idx + 1,
      detectedService: detectUserService(u, knownServices),
      statusKey: STATUS_META[u.member_status] ? u.member_status : 'active',
      fullAddressSummary: buildRowAddressSummary(u)
    }));
  }, [users, knownServices]);

  const serviceTabs = useMemo(() => {
    const set = new Set(BASE_SERVICES);
    serviceGroups.forEach(g => {
      if (g?.group_name) set.add(g.group_name.trim());
    });
    services.forEach(s => {
      if (s?.stage_name) set.add(s.stage_name.trim());
    });
    sequencedUsers.forEach(u => {
      if (u.detectedService) set.add(u.detectedService);
    });
    return Array.from(set);
  }, [serviceGroups, services, sequencedUsers]);

  const isCurrentServiceNoClass =
    serviceTab !== 'all' && NO_CLASS_SERVICES.some(name => serviceTab.includes(name));

  const stageOptions = useMemo(() => {
    const set = new Set();
    sequencedUsers.forEach(u => {
      if (NO_CLASS_SERVICES.some(name => u.detectedService.includes(name))) return;
      const val = (u.detailed_stage || u.service_stage || '').trim();
      if (val) set.add(val);
    });
    return Array.from(set);
  }, [sequencedUsers]);

  const sectorOptions = useMemo(() => {
    const set = new Set();
    sequencedUsers.forEach(u => {
      const val = (u.sector || '').trim();
      if (val) set.add(val);
    });
    return Array.from(set);
  }, [sequencedUsers]);

  const stats = useMemo(() => {
    const pool = serviceTab === 'all'
      ? sequencedUsers
      : sequencedUsers.filter(u => u.detectedService === serviceTab);

    const total = pool.length;
    const servants = pool.filter(u =>
      ['head_servant', 'vice_head_servant', 'servant', 'meeting_servant', 'mercy_servant'].includes(u.role)
    ).length;
    const members = pool.filter(u => u.role === 'member' || u.role === 'pension').length;
    const needsVisitation = pool.filter(u => u.statusKey === 'needs_visitation').length;
    const inactive = pool.filter(u => u.statusKey === 'inactive').length;
    const departed = pool.filter(u => u.statusKey === 'departed').length;
    return { total, servants, members, needsVisitation, inactive, departed };
  }, [sequencedUsers, serviceTab]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sequencedUsers.filter(row => {
      if (serviceTab !== 'all' && row.detectedService !== serviceTab) {
        return false;
      }

      if (roleFilter !== 'all') {
        if (roleFilter === 'servants') {
          if (!['head_servant', 'vice_head_servant', 'servant', 'meeting_servant', 'mercy_servant'].includes(row.role)) {
            return false;
          }
        } else if (roleFilter === 'deacons') {
          if (!row.is_deacon) return false;
        } else if (row.role !== roleFilter) {
          return false;
        }
      }

      if (stageFilter !== 'all') {
        const st = (row.detailed_stage || row.service_stage || '').trim();
        if (st !== stageFilter) return false;
      }

      if (sectorFilter !== 'all') {
        const sec = (row.sector || '').trim();
        if (sec !== sectorFilter) return false;
      }

      if (statusFilter !== 'all' && row.statusKey !== statusFilter) {
        return false;
      }

      if (q) {
        const hay = [
          row.serialNo,
          row.full_name || '',
          row.phone || '',
          row.fullAddressSummary || row.address || '',
          row.building_no || '',
          row.floor_no || '',
          row.apartment_no || '',
          row.address_notes || '',
          row.sector || '',
          row.detectedService || '',
          row.detailed_stage || row.service_stage || '',
          row.assigned_class || '',
          ROLE_LABELS[row.role] || row.role || ''
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [sequencedUsers, serviceTab, roleFilter, stageFilter, sectorFilter, statusFilter, searchQuery]);

  if (!canAccess) {
    return (
      <div className="bg-red-50 border border-red-200 text-red-900 p-6 rounded-3xl text-xs font-bold text-center">
        🔒 هذا الشيت متاح فقط للسوبر أدمن، الأب الكاهن، وأمين الخدمة.
      </div>
    );
  }

  const persistUserPatch = async (row, patch, allowAction) => {
    if (!allowAction) return;
    setSavingRowId(row.id);
    try {
      const { data, error } = await supabase
        .from('church_users')
        .update(patch)
        .eq('id', row.id)
        .select('id');
      if (error) {
        alert('تعذر حفظ التعديل في قاعدة البيانات: ' + error.message);
        return;
      }
      if (!data || data.length === 0) {
        alert('لم يتم الحفظ: قاعدة البيانات لم تعدّل أي صف (غالبًا صلاحية RLS على جدول church_users).');
        return;
      }
      // ربط الخدمة بجدول التكليفات عشان تظهر في كل الشاشات
      try { await syncUserAssignments({ user: { ...row, ...patch }, groups: serviceGroups, classes: services }); } catch { /* ignore */ }
      if (typeof onRefresh === 'function') await onRefresh();
      else if (typeof onUpdateUser === 'function') await onUpdateUser({ ...row, ...patch });
      setFlash(`✅ تم حفظ تعديل ${row.full_name || ''}`);
      setTimeout(() => setFlash(''), 2500);
    } finally {
      setSavingRowId(null);
    }
  };

  const handleStatusChange = (row, nextStatus) =>
    persistUserPatch(row, { member_status: nextStatus }, canEditStatus);

  const handleServiceChange = (row, nextService) => {
    if (!canReassignService) return;
    const noClass = NO_CLASS_SERVICES.some(name => nextService.includes(name));
    return persistUserPatch(
      row,
      {
        service_stage: nextService,
        detailed_stage: noClass ? null : nextService,
        assigned_class: null
      },
      true
    );
  };

  const handleExportCSV = () => {
    const headers = [
      'مسلسل ثابت',
      'الاسم الرباعي',
      'الدور / الصفة',
      'الخدمة',
      ...(isCurrentServiceNoClass ? [] : ['المرحلة / الفصل']),
      'القطاع',
      'رقم الهاتف',
      'العنوان',
      'حالة الفرد (افتقاد / ترحيم)',
      'تاريخ الإضافة'
    ];

    const lines = filteredRows.map(r => [
      r.serialNo,
      r.full_name || '',
      r.permissions?.custom_role_label || ROLE_LABELS[r.role] || r.role || '',
      r.detectedService || '',
      ...(isCurrentServiceNoClass ? [] : [`${r.detailed_stage || r.service_stage || ''}${r.assigned_class ? ` - ${r.assigned_class}` : ''}`]),
      r.sector || '',
      r.phone || '',
      r.fullAddressSummary || r.address || '',
      STATUS_META[r.statusKey]?.label || r.statusKey,
      r.created_at ? new Date(r.created_at).toLocaleDateString('ar-EG') : ''
    ]);

    const csv = '\uFEFF' + [headers, ...lines]
      .map(cols => cols.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `congregation-sheet-${serviceTab}-${todayISO}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const lateOf = (row) => (row.statusKey === 'departed' || row.is_deceased ? `${row.gender === 'أنثى' ? 'المرحومة' : 'المرحوم'} ` : '');
  const roleText = (row) => row.permissions?.custom_role_label || ROLE_LABELS[row.role] || row.role || '';
  const stageText = (row) => `${row.detailed_stage || row.service_stage || ''}${row.assigned_class ? ` - ${row.assigned_class}` : ''}`;

  const handlePrint = () => {
    const rows = filteredRows.map((r, i) => `<tr>
<td class="c">${r.serialNo}</td>
<td class="n">${escapeHtml(lateOf(r) + (r.full_name || ''))}</td>
<td>${escapeHtml(roleText(r))}${r.is_deacon ? ' (شماس)' : ''}</td>
<td>${escapeHtml(r.detectedService || '')}</td>
${isCurrentServiceNoClass ? '' : `<td>${escapeHtml(stageText(r) || '—')}</td>`}
<td>${escapeHtml(r.sector || '—')}</td>
<td class="c ph">${escapeHtml(r.phone || '—')}</td>
<td>${escapeHtml(r.fullAddressSummary || r.address || '—')}</td>
<td class="c">${escapeHtml(STATUS_META[r.statusKey]?.label || '')}</td>
<td class="note"></td></tr>`).join('');
    const css = `@page{size:A4 landscape;margin:8mm}
.hd{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #7a1c24;padding-bottom:6px;margin-bottom:8px}
h1{margin:0;font-size:17px;color:#7a1c24;font-weight:900}.sub{font-size:10px;color:#6b7280;margin-top:2px}
.chips{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px}.chip{border:1px solid #e5e7eb;background:#faf7f2;border-radius:8px;padding:3px 10px;font-size:10px}.chip b{color:#7a1c24;font-size:12px;margin-left:4px}
table{table-layout:fixed;font-size:9.5px}th{background:#7a1c24;color:#fff;border:1px solid #5c1319;padding:5px 3px;font-size:9.5px}
td{border:1px solid #cfcfcf;padding:3px 4px;vertical-align:top;line-height:1.5}td.c{text-align:center}td.n{font-weight:900}td.ph{direction:ltr}td.note{height:22px}
tbody tr:nth-child(even) td{background:#faf7f2}`;
    const w = isCurrentServiceNoClass ? [4, 22, 10, 10, 9, 9, 15, 10, 11] : [4, 20, 9, 9, 10, 8, 9, 14, 9, 8];
    const heads = ['م', 'الاسم الرباعي', 'الصفة', 'الخدمة', ...(isCurrentServiceNoClass ? [] : ['المرحلة / الفصل']), 'القطاع', 'التليفون', 'العنوان', 'الحالة', 'ملاحظات'];
    const colgroup = `<colgroup>${heads.map((_, i) => `<col style="width:${w[i] || 8}%">`).join('')}</colgroup>`;
    const html = `<div class="hd"><div><h1>${escapeHtml(sheetTitleNote)}</h1><div class="sub">${escapeHtml(churchName)} • ${serviceTab === 'all' ? 'كل الخدمات' : 'خدمة: ' + escapeHtml(serviceTab)} • ${new Date().toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' })}</div></div><div class="sub">إجمالي الصفوف: ${filteredRows.length}</div></div>
<div class="chips"><span class="chip"><b>${stats.total}</b>الإجمالي</span><span class="chip"><b>${stats.servants}</b>خدام</span><span class="chip"><b>${stats.members}</b>رعية</span><span class="chip"><b>${stats.needsVisitation}</b>محتاج افتقاد</span><span class="chip"><b>${stats.inactive}</b>منقطع</span><span class="chip"><b>${stats.departed}</b>ترحيم</span></div>
<table>${colgroup}<thead><tr>${heads.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows || `<tr><td colspan="${heads.length}" class="c">لا توجد بيانات</td></tr>`}</tbody></table>`;
    openPrintWindow(sheetTitleNote, html, css);
  };

  const GOLD = { background: 'var(--ui-icon-bg, linear-gradient(135deg,#f0cf7a,#c8962e))', color: 'var(--ui-icon-fg, #4a0e13)' };
  const statTiles = [
    { label: 'إجمالي الخدمة', value: stats.total, icon: Users, apply: () => { setRoleFilter('all'); setStatusFilter('all'); }, active: roleFilter === 'all' && statusFilter === 'all', tone: 'burg' },
    { label: 'الخدام والأمناء', value: stats.servants, icon: UserCheck, apply: () => { setRoleFilter('servants'); setStatusFilter('all'); }, active: roleFilter === 'servants', tone: 'burg' },
    { label: 'المخدومون / الرعية', value: stats.members, icon: HeartHandshake, apply: () => { setRoleFilter('member'); setStatusFilter('all'); }, active: roleFilter === 'member', tone: 'burg' },
    { label: 'محتاج افتقاد', value: stats.needsVisitation, icon: AlertCircle, apply: () => { setStatusFilter('needs_visitation'); setRoleFilter('all'); }, active: statusFilter === 'needs_visitation', tone: 'amber' },
    { label: 'منقطع / غياب', value: stats.inactive, icon: UserMinus, apply: () => { setStatusFilter('inactive'); setRoleFilter('all'); }, active: statusFilter === 'inactive', tone: 'rose' },
    { label: 'ذكرى ترحيم', value: stats.departed, icon: Sparkles, apply: () => { setStatusFilter('departed'); setRoleFilter('all'); }, active: statusFilter === 'departed', tone: 'slate' }
  ];
  const toneCls = { burg: 'border-[#e8c9cd]', amber: 'border-amber-300', rose: 'border-rose-300', slate: 'border-slate-300' };
  const shown = filteredRows.slice(0, limit);
  const anyFilter = roleFilter !== 'all' || stageFilter !== 'all' || sectorFilter !== 'all' || statusFilter !== 'all' || searchQuery;
  const fieldCls = 'w-full p-2.5 bg-white border border-gray-200 rounded-xl font-bold outline-none focus:border-[#7a1c24] focus:ring-2 focus:ring-[#7a1c24]/20';
  const initials = (n) => String(n || '?').trim().split(/\s+/)[0].slice(0, 2);

  const statusControl = (row, stMeta) => (canEditStatus ? (
    <select disabled={savingRowId === row.id} value={row.statusKey} onChange={e => handleStatusChange(row, e.target.value)} className={`px-2.5 py-1.5 rounded-xl border font-black text-[11px] outline-none cursor-pointer ${stMeta.selectClass}`}>
      <option value="active">نشط / موجود</option>
      <option value="needs_visitation">محتاج افتقاد</option>
      <option value="inactive">منقطع / غياب متكرر</option>
      <option value="transferred">منتقل خارج الكنيسة</option>
      <option value="departed">منتقل للسماء (ذكرى ترحيم)</option>
    </select>
  ) : (
    <span className={`px-2.5 py-1 rounded-xl border font-black text-[11px] ${stMeta.badgeClass}`}>{stMeta.label}</span>
  ));
  const serviceControl = (row) => (canReassignService ? (
    <select disabled={savingRowId === row.id} value={row.detectedService} onChange={e => handleServiceChange(row, e.target.value)} className="px-2 py-1 rounded-xl border border-amber-200 bg-amber-50 text-amber-950 font-black text-[11px] outline-none cursor-pointer">
      {(serviceTabs.includes(row.detectedService) ? serviceTabs : [row.detectedService, ...serviceTabs]).map(srv => (<option key={srv} value={srv}>{srv}</option>))}
    </select>
  ) : (<span className="font-bold text-gray-800">{row.detectedService}</span>));

  return (
    <div className="space-y-4 text-xs screen-root" dir="rtl">
      <div className="relative overflow-hidden rounded-3xl text-white p-4 md:p-5" style={{ background: 'linear-gradient(to left,#7a1c24,#8f2530 55%,#a8404b)' }}>
        <div className="absolute -left-4 -bottom-8 text-[120px] opacity-10 leading-none select-none">✝</div>
        <div className="relative flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span style={GOLD} className="w-14 h-14 rounded-2xl flex items-center justify-center shadow-lg shrink-0"><FileSpreadsheet size={26} /></span>
            <div>
              <h2 className="text-lg md:text-xl font-black leading-tight">شيت التسلسل والافتقاد والترحيم</h2>
              <p className="text-white/80 font-bold mt-0.5">{churchName} • {serviceTab === 'all' ? 'كل الخدمات' : `خدمة ${serviceTab}`} • ترقيم تسلسلي ثابت</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 print:hidden">
            <button type="button" onClick={handleExportCSV} className="px-4 py-2.5 bg-white/15 hover:bg-white/25 border border-white/25 rounded-xl font-black flex items-center gap-1.5 cursor-pointer transition"><Download size={15} /> تصدير Excel</button>
            <button type="button" onClick={handlePrint} style={GOLD} className="px-4 py-2.5 rounded-xl font-black flex items-center gap-1.5 shadow cursor-pointer"><Printer size={15} /> طباعة الكشف (A4)</button>
          </div>
        </div>
      </div>

      {flash && <div className="fixed top-4 left-1/2 -translate-x-1/2 z-70 px-5 py-3 bg-emerald-700 text-white rounded-2xl font-black shadow-xl print:hidden">{flash}</div>}

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {statTiles.map(t => {
          const Icon = t.icon;
          return (
            <button key={t.label} type="button" onClick={t.apply} className={`text-right bg-white border-2 rounded-2xl p-3 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition cursor-pointer ${t.active ? 'border-[#7a1c24] ring-2 ring-[#7a1c24]/15' : toneCls[t.tone]}`}>
              <div className="flex items-center justify-between">
                <span style={GOLD} className="w-9 h-9 rounded-xl flex items-center justify-center shadow-sm"><Icon size={17} /></span>
                <strong className="text-2xl font-black text-[#7a1c24]">{t.value}</strong>
              </div>
              <span className="block mt-2 text-[11px] font-black text-gray-700">{t.label}</span>
            </button>
          );
        })}
      </div>

      <div className="bg-white p-3.5 md:p-4 rounded-3xl border border-gray-200 shadow-sm space-y-3 print:hidden">
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {[{ key: 'all', label: 'الكل', n: sequencedUsers.length }, ...serviceTabs.map(srv => ({ key: srv, label: srv, n: sequencedUsers.filter(u => u.detectedService === srv).length }))].map(t => {
            const active = serviceTab === t.key;
            return (
              <button key={t.key} type="button" onClick={() => { setServiceTab(t.key); setStageFilter('all'); setLimit(100); }}
                className={`shrink-0 px-3.5 py-2 rounded-xl font-black cursor-pointer transition border ${active ? 'text-white border-[#7a1c24] shadow' : 'bg-white text-gray-800 border-gray-200 hover:bg-[#f9ecee]'}`}
                style={active ? { background: 'var(--ui-sel-bg, linear-gradient(to left,#7a1c24,#a8404b))' } : undefined}>
                {t.label} <span className={`mr-1 px-1.5 py-0.5 rounded-md text-[10px] ${active ? 'bg-white/20' : 'bg-gray-100 text-gray-600'}`}>{t.n}</span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <div className="relative lg:col-span-2">
            <Search size={15} className="absolute right-3 top-3 text-gray-400" />
            <input type="text" placeholder="بحث بالرقم (#)، الاسم، التليفون، العنوان..." className={`${fieldCls} pr-9`} value={searchQuery} onChange={e => { setSearchQuery(e.target.value); setLimit(100); }} />
          </div>
          <select className={fieldCls} value={roleFilter} onChange={e => setRoleFilter(e.target.value)}>
            <option value="all">كل الفئات والأدوار</option>
            <option value="servants">الخدام وأمناء الخدمة</option>
            <option value="member">المخدومون (رعية)</option>
            <option value="pension">معاشات</option>
            <option value="parent">أولياء الأمور</option>
            <option value="priest">الآباء الكهنة</option>
            <option value="deacons">الشمامسة</option>
            <option value="worker">عامل / فراش كنيسة</option>
          </select>
          {!isCurrentServiceNoClass ? (
            <select className={fieldCls} value={stageFilter} onChange={e => setStageFilter(e.target.value)}>
              <option value="all">كل المراحل</option>
              {stageOptions.map(st => <option key={st} value={st}>{st}</option>)}
            </select>
          ) : (
            <div className="p-2.5 bg-amber-50/60 border border-amber-200 rounded-xl font-bold text-amber-950 flex items-center justify-center">بدون فصول دراسية</div>
          )}
          <select className={fieldCls} value={sectorFilter} onChange={e => setSectorFilter(e.target.value)}>
            <option value="all">كل القطاعات / المناطق</option>
            {sectorOptions.map(sec => <option key={sec} value={sec}>{sec}</option>)}
          </select>
          <select className={fieldCls} value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
            <option value="all">كل الحالات</option>
            <option value="active">نشط / موجود</option>
            <option value="needs_visitation">محتاج افتقاد</option>
            <option value="inactive">منقطع / غياب متكرر</option>
            <option value="transferred">منتقل خارج الكنيسة</option>
            <option value="departed">منتقل للسماء (ذكرى ترحيم)</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-600">
          <div className="flex flex-wrap items-center gap-2">
            <span>عنوان الكشف المطبوع:</span>
            <input type="text" value={sheetTitleNote} onChange={e => setSheetTitleNote(e.target.value)} className="px-2.5 py-1.5 bg-[#fbfaf7] border border-gray-200 rounded-lg font-bold text-gray-900 min-w-[220px]" />
            {anyFilter && <button type="button" onClick={() => { setRoleFilter('all'); setStageFilter('all'); setSectorFilter('all'); setStatusFilter('all'); setSearchQuery(''); }} className="px-2.5 py-1.5 bg-red-50 text-red-700 border border-red-200 rounded-lg font-black flex items-center gap-1 cursor-pointer"><X size={12} /> مسح الفلاتر</button>}
          </div>
          <div className="flex items-center gap-2">
            <span>الظاهر: <strong className="text-[#7a1c24]">{filteredRows.length}</strong> من <strong>{stats.total}</strong></span>
            <div className="flex rounded-xl border border-gray-200 overflow-hidden">
              <button type="button" onClick={() => setViewMode('table')} className={`px-2.5 py-1.5 cursor-pointer ${viewMode === 'table' ? 'bg-[#7a1c24] text-white' : 'bg-white'}`} title="جدول"><List size={14} /></button>
              <button type="button" onClick={() => setViewMode('cards')} className={`px-2.5 py-1.5 cursor-pointer ${viewMode === 'cards' ? 'bg-[#7a1c24] text-white' : 'bg-white'}`} title="كروت"><LayoutGrid size={14} /></button>
            </div>
          </div>
        </div>
      </div>

      {filteredRows.length === 0 ? (
        <div className="bg-white rounded-3xl border border-dashed p-10 text-center text-gray-400 font-bold">لا توجد بيانات مطابقة لمعايير البحث والفلترة الحالية.</div>
      ) : viewMode === 'cards' ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {shown.map(row => {
            const stMeta = STATUS_META[row.statusKey] || STATUS_META.active;
            const rowNoClass = NO_CLASS_SERVICES.some(name => row.detectedService.includes(name));
            return (
              <div key={row.id} className="relative overflow-hidden bg-white rounded-3xl border border-gray-200 shadow-sm p-3.5 space-y-2.5">
                <span className="absolute top-0 right-0 left-0 h-1.5" style={{ background: 'var(--ui-sel-bg, linear-gradient(to left,#7a1c24,#a8404b))' }} />
                <div className="flex items-start gap-3 pt-1">
                  <span style={GOLD} className="w-11 h-11 rounded-2xl flex items-center justify-center font-black text-sm shadow shrink-0">{initials(row.full_name)}</span>
                  <div className="flex-1 min-w-0">
                    <strong className="block text-sm text-gray-950 leading-tight">{lateOf(row)}{row.full_name}</strong>
                    <span className="text-[11px] text-gray-500 font-bold">{roleText(row)}{row.is_deacon ? ' • شماس' : ''}</span>
                  </div>
                  <span className="px-2 py-1 rounded-lg bg-[#f9ecee] text-[#7a1c24] font-black text-[11px]">#{row.serialNo}</span>
                </div>
                <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
                  <span className="px-2 py-1 rounded-lg bg-amber-50 text-amber-950 border border-amber-200">{row.detectedService}</span>
                  {!rowNoClass && stageText(row) && <span className="px-2 py-1 rounded-lg bg-gray-100 text-gray-700">{stageText(row)}</span>}
                  {row.sector && <span className="px-2 py-1 rounded-lg bg-gray-100 text-gray-700">{row.sector}</span>}
                </div>
                {row.phone && <a href={`tel:${row.phone}`} className="flex items-center gap-1.5 text-[#7a1c24] font-black" dir="ltr"><Phone size={13} /> {row.phone}</a>}
                {(row.fullAddressSummary || row.address) && <div className="flex items-start gap-1.5 text-gray-600 font-bold"><MapPin size={13} className="shrink-0 mt-0.5" /> {row.fullAddressSummary || row.address}</div>}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-100">
                  {statusControl(row, stMeta)}
                  {canReassignService && serviceControl(row)}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr>
                  {['#', 'الاسم الرباعي', 'الصفة / الدور', 'الخدمة', ...(isCurrentServiceNoClass ? [] : ['المرحلة / الفصل']), 'القطاع والتليفون', 'الحالة', 'تاريخ الإضافة'].map(h => (
                    <th key={h} className="p-3 font-black text-white whitespace-nowrap" style={{ background: 'linear-gradient(to left,#7a1c24,#8f2530)', color: '#fff', textAlign: 'right' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map((row, index) => {
                  const stMeta = STATUS_META[row.statusKey] || STATUS_META.active;
                  const rowNoClass = NO_CLASS_SERVICES.some(name => row.detectedService.includes(name));
                  return (
                    <tr key={row.id} className={`border-b border-gray-100 last:border-b-0 ${index % 2 === 1 ? 'bg-[#fbf6f6]' : 'bg-white'} hover:bg-amber-50/50 transition`}>
                      <td className="p-3 font-black text-[#7a1c24] whitespace-nowrap">#{row.serialNo}</td>
                      <td className="p-3">
                        <div className="flex items-center gap-2.5">
                          <span style={GOLD} className="w-8 h-8 rounded-xl flex items-center justify-center font-black text-[11px] shadow-xs shrink-0">{initials(row.full_name)}</span>
                          <strong className="text-gray-950">{lateOf(row)}{row.full_name}</strong>
                        </div>
                      </td>
                      <td className="p-3 font-bold text-gray-700 whitespace-nowrap">
                        {roleText(row)}
                        {row.is_deacon && <span className="mr-1.5 px-2 py-0.5 rounded-lg bg-[#f9ecee] text-[#7a1c24] text-[10px] font-black">شماس</span>}
                      </td>
                      <td className="p-3 whitespace-nowrap">{serviceControl(row)}</td>
                      {!isCurrentServiceNoClass && (
                        <td className="p-3 text-gray-700">
                          {rowNoClass ? <span className="text-[11px] text-gray-400">—</span> : (<><span className="font-bold">{row.detailed_stage || row.service_stage || '—'}</span>{row.assigned_class && <span className="block text-[11px] text-gray-500">فصل: {row.assigned_class}</span>}</>)}
                        </td>
                      )}
                      <td className="p-3 text-gray-700">
                        <span className="font-bold">{row.sector || '—'}</span>
                        {row.phone && <a href={`tel:${row.phone}`} className="block text-[11px] text-[#7a1c24] font-mono font-black" dir="ltr">{row.phone}</a>}
                      </td>
                      <td className="p-3 whitespace-nowrap">{statusControl(row, stMeta)}</td>
                      <td className="p-3 text-gray-500 whitespace-nowrap">{row.created_at ? new Date(row.created_at).toLocaleDateString('ar-EG') : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {filteredRows.length > limit && (
        <div className="text-center print:hidden">
          <button type="button" onClick={() => setLimit(limit + 100)} className="px-6 py-3 bg-[#f9ecee] text-[#7a1c24] border border-[#e8c9cd] rounded-xl font-black cursor-pointer">عرض المزيد ({filteredRows.length - limit} متبقي)</button>
        </div>
      )}
    </div>
  );
}
