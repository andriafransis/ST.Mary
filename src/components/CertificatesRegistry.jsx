
import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { toCopticDate } from '../utils/copticDate';
import { openPrintWindow, escapeHtml } from '../lib/printWindow';
import {
  Search, Printer, Plus, Trash2, Award, Droplets, X,
  SlidersHorizontal, Save, ShieldCheck, Lock, Edit3
} from 'lucide-react';

const RANK_ICONS = ['🎵', '📖', '🕯️', '✝', '👑'];
const DEACON_RANKS = [
  'أبصالتس (مرتل)',
  'اغنسطس (قارئ)',
  'إبصاديا (مساعد شماس)',
  'دياكون (شماس كامل)',
  'أرشيدياكون (رئيس شمامسة)'
];

const CLEARANCE_MARITAL_OPTIONS = [
  'أعزب / لم يسبق له الزواج',
  'آنسة / لم يسبق لها الزواج',
  'أرمل / أرملة',
  'حاصل على تصريح زواج ثانٍ من المجلس الإكليريكي'
];

const CERT_DESIGN_KEY = 'church_cert_design_prefs_v1';

const DEFAULT_DESIGN = {
  fontSize: 'large',
  fontFamily: 'cairo',
  themeColor: '#7a1c24',
  accentColor: '#b8892b',
  borderStyle: 'double',
  baptismTitle: 'شهادة معمودية مقدسة',
  deaconTitlePrefix: 'شهادة',
  clearanceTitle: 'شهادة خلو موانع للزواج',
  baptismIntro: 'بأنه بنعمة ربنا يسوع المسيح قد تم عماد',
  deaconIntro: 'بوضع اليد الرسولي ونعمة الروح القدس، تشهد الكنيسة بأنه قد تمت',
  clearanceIntro: 'تشهد الكنيسة بعد البحث والتحري في السجلات الكنسية أنه لا يوجد أي مانع كنسي أو شرعي يمنع من إتمام سر الزيجة المقدس لـ',
  baptismSigRight: 'توقيع الأب الكاهن المعمد',
  baptismSigLeft: 'خاتم الكنيسة',
  deaconSigRight: 'توقيع نيافة الأب الأسقف',
  deaconSigLeft: 'خاتم الإيبارشية / الكنيسة',
  clearanceSigRight: 'توقيع الأب الكاهن المختص',
  clearanceSigLeft: 'خاتم الكنيسة والإيبارشية'
};

const FONT_PRESETS = {
  medium: {
    diocese: 'text-base sm:text-lg',
    church: 'text-sm sm:text-base',
    record: 'text-xs sm:text-sm',
    title: 'text-2xl sm:text-3xl',
    intro: 'text-sm sm:text-base',
    mainName: 'text-lg sm:text-xl',
    fields: 'text-sm sm:text-base',
    sig: 'text-xs sm:text-sm'
  },
  large: {
    diocese: 'text-lg sm:text-xl',
    church: 'text-base sm:text-lg',
    record: 'text-xs sm:text-sm',
    title: 'text-3xl sm:text-4xl',
    intro: 'text-base sm:text-lg',
    mainName: 'text-xl sm:text-2xl',
    fields: 'text-base sm:text-lg',
    sig: 'text-sm sm:text-base'
  },
  xlarge: {
    diocese: 'text-xl sm:text-2xl',
    church: 'text-lg sm:text-xl',
    record: 'text-sm sm:text-base',
    title: 'text-3xl sm:text-5xl',
    intro: 'text-lg sm:text-xl',
    mainName: 'text-2xl sm:text-3xl',
    fields: 'text-lg sm:text-xl',
    sig: 'text-base sm:text-lg'
  }
};

export default function CertificatesRegistry({ users = [], onRefresh, initialTab = 'baptism' }) {
  const [tab, setTab] = useState(initialTab || 'baptism');
  const [searchQ, setSearchQ] = useState('');
  const [ordRank, setOrdRank] = useState('all');

  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);

  const [settings, setSettings] = useState({
    diocese_name: 'الكنيسة القبطية الأرثوذكسية',
    church_name: 'كنيستنا المباركة',
    logo_url: ''
  });
  const [baptisms, setBaptisms] = useState([]);
  const [ordinations, setOrdinations] = useState([]);
  const [clearances, setClearances] = useState([]);

  const [printBaptism, setPrintBaptism] = useState(null);
  const [printOrdination, setPrintOrdination] = useState(null);
  const [printClearance, setPrintClearance] = useState(null);
  const [showDesignPanel, setShowDesignPanel] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  const [design, setDesign] = useState(() => {
    try {
      const saved = localStorage.getItem(CERT_DESIGN_KEY);
      return saved ? { ...DEFAULT_DESIGN, ...JSON.parse(saved) } : DEFAULT_DESIGN;
    } catch {
      return DEFAULT_DESIGN;
    }
  });

  const updateDesign = (patch) => {
    setDesign(prev => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(CERT_DESIGN_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const resetDesign = () => {
    setDesign(DEFAULT_DESIGN);
    try {
      localStorage.removeItem(CERT_DESIGN_KEY);
    } catch {
      // ignore
    }
  };

  const todayISO = new Date().toISOString().split('T')[0];

  const emptyBap = {
    child_full_name: '', baptism_name: '', gender: 'ذكر',
    dob: '', baptism_date: todayISO, father_name: '', mother_name: '',
    godparent_name: '', priest_name: '', church_name: '', phone: '', notes: ''
  };
  const [bapForm, setBapForm] = useState(emptyBap);

  const emptyOrd = {
    user_id: '', deacon_full_name: '', action_type: 'رسامة جديدة',
    deacon_rank: 'أبصالتس (مرتل)', ordination_date: todayISO,
    bishop_name: 'نيافة الأنبا ...', church_name: '', notes: ''
  };
  const [ordForm, setOrdForm] = useState(emptyOrd);

  const emptyClearance = {
    national_id: '',
    full_name: '',
    gender: 'ذكر',
    dob: '',
    phone: '',
    address: '',
    marital_status: CLEARANCE_MARITAL_OPTIONS[0],
    baptism_church: '',
    confession_father: '',
    fiance_name: '',
    fiance_national_id: '',
    issue_date: todayISO,
    church_name: '',
    priest_name: '',
    purpose: 'إتمام سر الزيجة المقدس',
    notes: ''
  };
  const [clearanceForm, setClearanceForm] = useState(emptyClearance);
  const [editingClearanceNid, setEditingClearanceNid] = useState(null);

  const loadData = async () => {
    const [st, logoRes, bp, or, cl] = await Promise.all([
      supabase.from('church_settings').select('*').eq('id', 1).maybeSingle(),
      supabase.from('church_public_content').select('title, url').eq('kind', 'logo').limit(1).maybeSingle(),
      supabase.from('baptism_records').select('*').order('record_number', { ascending: false }),
      supabase.from('deacon_ordinations').select('*').order('record_number', { ascending: false }),
      supabase.from('impediment_clearances').select('*').order('record_number', { ascending: false })
    ]);
    setSettings(prev => ({
      diocese_name: st?.data?.diocese_name || prev.diocese_name,
      church_name: logoRes?.data?.title || st?.data?.church_name || prev.church_name,
      logo_url: logoRes?.data?.url || st?.data?.logo_url || ''
    }));
    if (bp.data) setBaptisms(bp.data);
    if (or.data) setOrdinations(or.data);
    if (!cl.error && cl.data) setClearances(cl.data);
  };

  useEffect(() => { loadData(); }, []);

  const saveBaptism = async (e) => {
    e.preventDefault();
    const payload = {
      ...bapForm,
      dob: bapForm.dob || null,
      coptic_baptism_date: toCopticDate(bapForm.baptism_date),
      church_name: bapForm.church_name || settings.church_name
    };
    const { data, error } = await supabase.from('baptism_records').insert([payload]).select().single();
    if (!error && data) {
      setBaptisms([data, ...baptisms]);
      setBapForm(emptyBap);
      setPrintBaptism(data);
      setShowDesignPanel(false);
    } else if (error) alert(error.message);
  };

  const handleSaveBaptismEdit = async () => {
    if (!printBaptism?.id) return;
    setSavingEdit(true);
    try {
      const payload = {
        child_full_name: printBaptism.child_full_name,
        baptism_name: printBaptism.baptism_name || '',
        gender: printBaptism.gender || 'ذكر',
        dob: printBaptism.dob || null,
        baptism_date: printBaptism.baptism_date,
        coptic_baptism_date: toCopticDate(printBaptism.baptism_date),
        father_name: printBaptism.father_name,
        mother_name: printBaptism.mother_name,
        godparent_name: printBaptism.godparent_name,
        priest_name: printBaptism.priest_name,
        church_name: printBaptism.church_name || settings.church_name
      };
      const { data, error } = await supabase
        .from('baptism_records')
        .update(payload)
        .eq('id', printBaptism.id)
        .select()
        .single();
      if (error) return alert('تعذر حفظ التعديل: ' + error.message);
      if (data) {
        setPrintBaptism(data);
        setBaptisms(prev => prev.map(b => (b.id === data.id ? data : b)));
        alert('تم تحديث بيانات الشهادة في السجل بنجاح ✅');
      }
    } finally {
      setSavingEdit(false);
    }
  };

  const deleteBaptism = async (id) => {
    if (!confirm('حذف سجل المعمودية؟')) return;
    const { error } = await supabase.from('baptism_records').delete().eq('id', id);
    if (!error) setBaptisms(baptisms.filter(b => b.id !== id));
  };

  const saveOrdination = async (e) => {
    e.preventDefault();
    const payload = {
      ...ordForm,
      user_id: ordForm.user_id || null,
      coptic_ordination_date: toCopticDate(ordForm.ordination_date),
      church_name: ordForm.church_name || settings.church_name
    };
    const { data, error } = await supabase.from('deacon_ordinations').insert([payload]).select().single();
    if (!error && data) {
      if (ordForm.user_id) {
        await supabase
          .from('church_users')
          .update({
            is_deacon: true,
            deacon_rank: ordForm.deacon_rank
          })
          .eq('id', ordForm.user_id);
        onRefresh?.();
      }
      setOrdinations([data, ...ordinations]);
      setOrdForm(emptyOrd);
      setPrintOrdination(data);
      setShowDesignPanel(false);
    } else if (error) alert(error.message);
  };

  const handleSaveOrdinationEdit = async () => {
    if (!printOrdination?.id) return;
    setSavingEdit(true);
    try {
      const payload = {
        deacon_full_name: printOrdination.deacon_full_name,
        action_type: printOrdination.action_type,
        deacon_rank: printOrdination.deacon_rank,
        ordination_date: printOrdination.ordination_date,
        coptic_ordination_date: toCopticDate(printOrdination.ordination_date),
        bishop_name: printOrdination.bishop_name,
        church_name: printOrdination.church_name || settings.church_name
      };
      const { data, error } = await supabase
        .from('deacon_ordinations')
        .update(payload)
        .eq('id', printOrdination.id)
        .select()
        .single();
      if (error) return alert('تعذر حفظ التعديل: ' + error.message);
      if (data) {
        setPrintOrdination(data);
        setOrdinations(prev => prev.map(o => (o.id === data.id ? data : o)));
        alert('تم تحديث بيانات شهادة الشماسية بنجاح ✅');
      }
    } finally {
      setSavingEdit(false);
    }
  };

  const deleteOrdination = async (id) => {
    if (!confirm('حذف سجل الشماسية؟')) return;
    const { error } = await supabase.from('deacon_ordinations').delete().eq('id', id);
    if (!error) setOrdinations(ordinations.filter(o => o.id !== id));
  };

  // ====== خلو الموانع (المفتاح الأساسي: رقم البطاقة الشخصية + تسلسل رقمي) ======
  const saveClearance = async (e) => {
    e.preventDefault();
    const cleanNid = String(clearanceForm.national_id || '').replace(/\D/g, '');

    if (editingClearanceNid) {
      // تحديث السجل دون المساس بالمفتاح الأساسي (national_id) نهائياً
      const { national_id, record_number, created_at, ...updatable } = clearanceForm;
      const payload = {
        ...updatable,
        dob: updatable.dob || null,
        coptic_issue_date: toCopticDate(updatable.issue_date),
        church_name: updatable.church_name || settings.church_name
      };
      const { data, error } = await supabase
        .from('impediment_clearances')
        .update(payload)
        .eq('national_id', editingClearanceNid)
        .select()
        .single();
      if (error) return alert('تعذر تعديل سجل خلو الموانع: ' + error.message);
      if (data) {
        setClearances(prev => prev.map(c => (c.national_id === editingClearanceNid ? data : c)));
        setEditingClearanceNid(null);
        setClearanceForm(emptyClearance);
        setPrintClearance(data);
        setShowDesignPanel(false);
      }
      return;
    }

    if (cleanNid.length !== 14) {
      return alert('رقم البطاقة الشخصية (الرقم القومي) يجب أن يتكون من 14 رقماً صحيحاً — وهو مفتاح أساسي لا يمكن تغييره بعد الحفظ.');
    }

    if (clearances.some(c => c.national_id === cleanNid)) {
      return alert('⚠️ رقم البطاقة الشخصية هذا مسجل بالفعل في سجل خلو الموانع (المفتاح الأساسي فريد ولا يمكن تكراره). يمكنك تعديله من القائمة.');
    }

    const payload = {
      ...clearanceForm,
      national_id: cleanNid,
      dob: clearanceForm.dob || null,
      coptic_issue_date: toCopticDate(clearanceForm.issue_date),
      church_name: clearanceForm.church_name || settings.church_name
    };

    const { data, error } = await supabase
      .from('impediment_clearances')
      .insert([payload])
      .select()
      .single();

    if (error) {
      alert('تعذر حفظ شهادة خلو الموانع: ' + error.message);
      return;
    }

    if (data) {
      setClearances(prev => [data, ...prev]);
      setClearanceForm(emptyClearance);
      setPrintClearance(data);
      setShowDesignPanel(false);
    }
  };

  const handleSaveClearanceEdit = async () => {
    if (!printClearance?.national_id) return;
    setSavingEdit(true);
    try {
      // national_id غير قابل للتغيير نهائياً
      const payload = {
        full_name: printClearance.full_name,
        gender: printClearance.gender || 'ذكر',
        dob: printClearance.dob || null,
        phone: printClearance.phone || '',
        address: printClearance.address || '',
        marital_status: printClearance.marital_status || CLEARANCE_MARITAL_OPTIONS[0],
        baptism_church: printClearance.baptism_church || '',
        confession_father: printClearance.confession_father || '',
        fiance_name: printClearance.fiance_name || '',
        fiance_national_id: printClearance.fiance_national_id || '',
        issue_date: printClearance.issue_date,
        coptic_issue_date: toCopticDate(printClearance.issue_date),
        church_name: printClearance.church_name || settings.church_name,
        priest_name: printClearance.priest_name || '',
        purpose: printClearance.purpose || 'إتمام سر الزيجة المقدس',
        notes: printClearance.notes || ''
      };
      const { data, error } = await supabase
        .from('impediment_clearances')
        .update(payload)
        .eq('national_id', printClearance.national_id)
        .select()
        .single();
      if (error) return alert('تعذر حفظ التعديل: ' + error.message);
      if (data) {
        setPrintClearance(data);
        setClearances(prev => prev.map(c => (c.national_id === data.national_id ? data : c)));
        alert('تم تحديث بيانات شهادة خلو الموانع بنجاح ✅');
      }
    } finally {
      setSavingEdit(false);
    }
  };

  const deleteClearance = async (nationalId) => {
    if (!confirm(`حذف سجل خلو الموانع للرقم القومي (${nationalId})؟`)) return;
    const { error } = await supabase
      .from('impediment_clearances')
      .delete()
      .eq('national_id', nationalId);
    if (!error) setClearances(prev => prev.filter(c => c.national_id !== nationalId));
  };

  const priestsList = users.filter(u => u.role === 'priest');

  const maleCandidates = users.filter(u => {
    const isMale = u.gender === 'ذكر' || u.gender !== 'أنثى';
    if (!isMale) return false;
    if (u.role === 'priest' || u.role === 'admin') return false;
    if (ordForm.action_type === 'ترقية رتبة') return Boolean(u.is_deacon);
    return true;
  });

  const filteredBaptisms = baptisms.filter(b =>
    (String(b.record_number) + ' ' + b.child_full_name + ' ' + b.father_name + ' ' + b.mother_name + ' ' + b.godparent_name).toLowerCase().includes(searchQ.toLowerCase())
  );

  const filteredOrdinations = ordinations.filter(o =>
    (ordRank === 'all' || o.deacon_rank === ordRank) &&
    (String(o.record_number) + ' ' + o.deacon_full_name + ' ' + o.deacon_rank + ' ' + o.bishop_name).toLowerCase().includes(searchQ.toLowerCase())
  );

  const filteredClearances = clearances.filter(c =>
    (String(c.record_number) + ' ' + (c.national_id || '') + ' ' + (c.full_name || '') + ' ' + (c.fiance_name || '') + ' ' + (c.priest_name || '')).toLowerCase().includes(searchQ.toLowerCase())
  );

  const fp = FONT_PRESETS[design.fontSize] || FONT_PRESETS.large;
  const certFontStyle = {
    fontFamily: design.fontFamily === 'amiri' ? "'Amiri', serif" : "'Cairo', system-ui, sans-serif"
  };

  const printRegister = () => {
    const th = (arr) => `<thead><tr><th style="width:4%">م</th>${arr.map(x => `<th>${x}</th>`).join('')}</tr></thead>`;
    const td = (v, cls = '') => `<td class="${cls}">${escapeHtml(String(v ?? '') || '—')}</td>`;
    let title, head, rows;
    if (tab === 'baptism') {
      title = 'سجل المعمودية';
      head = th(['رقم القيد', 'اسم الطفل', 'النوع', 'تاريخ الميلاد', 'تاريخ المعمودية', 'الأب', 'الأم', 'الإشبين', 'الكاهن المعمد']);
      rows = filteredBaptisms.map((b, i) => `<tr><td>${i + 1}</td>${td(b.record_number)}${td(b.child_full_name, 'r')}${td(b.gender)}${td(b.dob)}${td(b.baptism_date)}${td(b.father_name, 'r')}${td(b.mother_name, 'r')}${td(b.godparent_name, 'r')}${td(b.priest_name, 'r')}</tr>`);
    } else if (tab === 'deacons') {
      title = 'سجل الشمامسة';
      head = th(['رقم القيد', 'اسم الشماس', 'نوع القيد', 'الرتبة', 'تاريخ الرسامة', 'الأب الأسقف']);
      rows = filteredOrdinations.map((o, i) => `<tr><td>${i + 1}</td>${td(o.record_number)}${td(o.deacon_full_name, 'r')}${td(o.action_type)}${td(o.deacon_rank)}${td(o.ordination_date)}${td(o.bishop_name, 'r')}</tr>`);
    } else {
      title = 'سجل خلو الموانع';
      head = th(['التسلسل', 'الرقم القومي', 'الاسم', 'الحالة', 'الطرف الآخر', 'أب الاعتراف', 'تاريخ التحرير', 'الكاهن المصدر']);
      rows = filteredClearances.map((c, i) => `<tr><td>${i + 1}</td>${td(c.record_number)}${td(c.national_id, 'm')}${td(c.full_name, 'r')}${td(c.marital_status)}${td(c.fiance_name, 'r')}${td(c.confession_father, 'r')}${td(c.issue_date)}${td(c.priest_name, 'r')}</tr>`);
    }
    const css = `@page{size:A4 landscape;margin:10mm}
h1{text-align:center;font-size:20px;margin:6px 0 2px;color:#7a1c24}
.sub{text-align:center;font-size:12px;font-weight:700;margin-bottom:8px;color:#444}
table{width:100%;border-collapse:collapse;font-size:12px}
th,td{border:1px solid #333;padding:5px 6px;text-align:center;vertical-align:middle}
th{background:#7a1c24;color:#fff;font-weight:900;font-size:13px}
td.r{text-align:right;font-weight:700}td.m{font-family:monospace}
tr:nth-child(even) td{background:#f6f1f1}`;
    openPrintWindow(title, `<h1>${title}</h1><div class="sub">${escapeHtml(settings.church_name || '')} — العدد: ${rows.length} — ${new Date().toLocaleDateString('ar-EG')}</div><table>${head}<tbody>${rows.join('')}</tbody></table>`, css);
  };

  return (
    <div className="space-y-4 text-xs" dir="rtl">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&display=swap');

        @media print {
          @page {
            size: A4 landscape;
            margin: 0;
          }
          html, body {
            width: 297mm !important;
            height: 210mm !important;
            margin: 0 !important;
            padding: 0 !important;
            overflow: hidden !important;
            background: #fffdf9 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body * {
            visibility: hidden !important;
          }
          #printable-cert, #printable-cert * {
            visibility: visible !important;
          }
          #printable-cert {
            position: fixed !important;
            top: 0 !important;
            left: 0 !important;
            width: 297mm !important;
            height: 210mm !important;
            margin: 0 !important;
            padding: 9mm !important;
            box-sizing: border-box !important;
            background: #fffdf9 !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            overflow: hidden !important;
            display: flex !important;
            flex-direction: column !important;
            justify-content: space-between !important;
            page-break-after: avoid !important;
            break-inside: avoid !important;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      {/* هيدر + تبويبات التوثيق */}
      <div className="relative overflow-hidden rounded-3xl bg-linear-to-l from-[#7a1c24] via-[#8f2530] to-[#a8404b] text-white p-4 md:p-5 shadow-md print:hidden">
        <div className="absolute -left-6 -bottom-8 text-[120px] opacity-10 leading-none select-none">📜</div>
        <h3 className="text-base md:text-lg font-black relative">الشهادات الكنسية</h3>
        <p className="text-xs text-white/80 font-bold relative">قيد المعمودية والشمامسة وخلو الموانع، مع استخراج الشهادات وطباعتها وطباعة السجل كاملاً.</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-3 relative">
          {[
            { id: 'baptism', icon: <Droplets size={20} />, label: 'سجل المعمودية', n: baptisms.length },
            { id: 'deacons', icon: <Award size={20} />, label: 'سجل الشمامسة', n: ordinations.length },
            { id: 'clearance', icon: <ShieldCheck size={20} />, label: 'كارت خلو الموانع', n: clearances.length }
          ].map(t => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-3 p-3 rounded-2xl text-right cursor-pointer transition border-2 ${
                tab === t.id ? 'bg-white text-[#7a1c24] border-white shadow-lg scale-[1.02]' : 'bg-white/10 hover:bg-white/20 text-white border-white/20'
              }`}
            >
              <span className={`w-11 h-11 rounded-xl flex items-center justify-center ${tab === t.id ? 'bg-[#f9ecee]' : 'bg-white/15'}`}>{t.icon}</span>
              <span className="flex-1">
                <span className="block text-sm font-black">{t.label}</span>
                <span className="block text-[11px] font-bold opacity-80">{t.n} سجل</span>
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* شريط البحث + طباعة السجل */}
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <div className="relative flex-1 min-w-[240px]">
          <Search size={16} className="absolute right-3.5 top-3 text-gray-400" />
          <input
            placeholder="بحث برقم التسلسل / القيد أو الرقم القومي أو الاسم..."
            className="w-full pr-10 pl-4 py-2.5 bg-white border border-gray-200 rounded-2xl outline-none focus:border-[#7a1c24] shadow-2xs"
            value={searchQ}
            onChange={e => setSearchQ(e.target.value)}
          />
        </div>
        <span className="px-3 py-2 bg-[#f9ecee] text-[#7a1c24] rounded-xl font-black">
          {tab === 'baptism' ? filteredBaptisms.length : tab === 'deacons' ? filteredOrdinations.length : filteredClearances.length} نتيجة
        </span>
        <button type="button" onClick={printRegister} className="px-4 py-2.5 bg-[#7a1c24] hover:bg-[#5c1319] text-white rounded-xl font-black flex items-center gap-1.5 shadow cursor-pointer">
          <Printer size={15} /> طباعة السجل (جدول PDF)
        </button>
      </div>

      {/* 1. سجل المعمودية */}
      {tab === 'baptism' && (
        <div className="space-y-4 print:hidden">
          <form onSubmit={saveBaptism} className="space-y-3 font-bold">
            <div className="grid lg:grid-cols-2 gap-3">
              <div className="bg-white p-4 rounded-3xl border border-gray-200 shadow-sm space-y-2.5">
                <h3 className="text-sm font-black text-[#7a1c24] flex items-center gap-2"><span className="w-6 h-6 rounded-full bg-[#7a1c24] text-white text-xs flex items-center justify-center">1</span> الطفل / الطفلة</h3>
                <div className="grid grid-cols-2 gap-2.5">
                  {[{ v: 'ذكر', icon: '👦' }, { v: 'أنثى', icon: '👧' }].map(g => {
                    const on = bapForm.gender === g.v;
                    return (
                      <button key={g.v} type="button" onClick={() => setBapForm({ ...bapForm, gender: g.v })}
                        className={`p-3 rounded-2xl border-2 cursor-pointer transition flex items-center gap-2 ${on ? 'text-white border-[#7a1c24] shadow-lg' : 'bg-white border-gray-200 hover:bg-[#f9ecee]'}`}
                        style={on ? { background: 'var(--ui-sel-bg, linear-gradient(to left,#7a1c24,#a8404b))' } : undefined}>
                        <span style={{ background: 'var(--ui-icon-bg, linear-gradient(135deg,#f0cf7a,#c8962e))', color: 'var(--ui-icon-fg, #4a0e13)', borderRadius: 'var(--ui-icon-radius, 0.75rem)', border: 'var(--ui-icon-border, none)', boxShadow: 'var(--ui-icon-shadow, none)' }} className="w-9 h-9 rounded-xl flex items-center justify-center text-lg shadow">{g.icon}</span>
                        <strong className="text-sm">{g.v}</strong>
                      </button>
                    );
                  })}
                </div>
                <input required placeholder="اسم الطفل / الطفلة رباعي *" className="w-full p-2.5 border rounded-xl" value={bapForm.child_full_name} onChange={e => setBapForm({ ...bapForm, child_full_name: e.target.value })} />
                <input placeholder="اسم المعمودية (إن وجد)" className="w-full p-2.5 border rounded-xl" value={bapForm.baptism_name} onChange={e => setBapForm({ ...bapForm, baptism_name: e.target.value })} />
              </div>
              <div className="bg-white p-4 rounded-3xl border border-gray-200 shadow-sm space-y-2.5">
                <h3 className="text-sm font-black text-[#7a1c24] flex items-center gap-2"><span className="w-6 h-6 rounded-full bg-[#7a1c24] text-white text-xs flex items-center justify-center">2</span> التواريخ</h3>
                <label className="block"><span className="block text-[11px] text-gray-500 mb-1">تاريخ الميلاد</span><input type="date" className="w-full p-2.5 border rounded-xl" value={bapForm.dob} onChange={e => setBapForm({ ...bapForm, dob: e.target.value })} /></label>
                <label className="block"><span className="block text-[11px] text-gray-500 mb-1">تاريخ المعمودية *</span><input required type="date" className="w-full p-2.5 border rounded-xl" value={bapForm.baptism_date} onChange={e => setBapForm({ ...bapForm, baptism_date: e.target.value })} /></label>
                {bapForm.baptism_date && <span className="block text-[11px] text-[#7a1c24]">التاريخ القبطي للمعمودية: {toCopticDate(bapForm.baptism_date)}</span>}
              </div>
            </div>
            <div className="grid lg:grid-cols-2 gap-3">
              <div className="bg-white p-4 rounded-3xl border border-gray-200 shadow-sm space-y-2.5">
                <h3 className="text-sm font-black text-[#7a1c24] flex items-center gap-2"><span className="w-6 h-6 rounded-full bg-[#7a1c24] text-white text-xs flex items-center justify-center">3</span> الأسرة والإشبين</h3>
                <label className="block"><span className="block text-[11px] text-gray-500 mb-1">اسم الأب رباعي *</span><input required className="w-full p-2.5 border rounded-xl" value={bapForm.father_name} onChange={e => setBapForm({ ...bapForm, father_name: e.target.value })} /></label>
                <label className="block"><span className="block text-[11px] text-gray-500 mb-1">اسم الأم رباعي *</span><input required className="w-full p-2.5 border rounded-xl" value={bapForm.mother_name} onChange={e => setBapForm({ ...bapForm, mother_name: e.target.value })} /></label>
                <label className="block"><span className="block text-[11px] text-gray-500 mb-1">اسم الإشبين *</span><input required className="w-full p-2.5 border rounded-xl" value={bapForm.godparent_name} onChange={e => setBapForm({ ...bapForm, godparent_name: e.target.value })} /></label>
              </div>
              <div className="bg-white p-4 rounded-3xl border border-gray-200 shadow-sm space-y-2.5">
                <h3 className="text-sm font-black text-[#7a1c24] flex items-center gap-2"><span className="w-6 h-6 rounded-full bg-[#7a1c24] text-white text-xs flex items-center justify-center">4</span> الكاهن والتواصل</h3>
                <label className="block"><span className="block text-[11px] text-gray-500 mb-1">الأب الكاهن المعمّد *</span><input required list="priests-datalist" placeholder="اختر أو اكتب" className="w-full p-2.5 border rounded-xl" value={bapForm.priest_name} onChange={e => setBapForm({ ...bapForm, priest_name: e.target.value })} /><datalist id="priests-datalist">{priestsList.map(p => <option key={p.id} value={p.full_name} />)}</datalist></label>
                <label className="block"><span className="block text-[11px] text-gray-500 mb-1">رقم الهاتف (للتواصل)</span><input className="w-full p-2.5 border rounded-xl" value={bapForm.phone} onChange={e => setBapForm({ ...bapForm, phone: e.target.value })} /></label>
                <button type="submit" style={{ background: 'var(--ui-icon-bg, linear-gradient(135deg,#f0cf7a,#c8962e))', color: 'var(--ui-icon-fg, #4a0e13)' }} className="w-full px-5 py-3 rounded-xl flex items-center justify-center gap-1.5 shadow-lg font-black cursor-pointer">
                  <Plus size={16} /> حفظ القيد ومعاينة الشهادة
                </button>
              </div>
            </div>
          </form>

          <div className="grid gap-2.5">
            {filteredBaptisms.length === 0 && <div className="bg-white p-6 rounded-2xl border border-dashed text-center text-gray-400">لا توجد قيود معمودية مطابقة.</div>}
            {filteredBaptisms.map(b => (
              <div key={b.id} className="relative overflow-hidden bg-white p-4 pr-5 rounded-2xl border border-gray-200 shadow-sm hover:shadow-md transition flex flex-col lg:flex-row lg:justify-between lg:items-center gap-3">
                <span className="absolute right-0 top-0 bottom-0 w-1.5 bg-linear-to-b from-[#7a1c24] to-[#a8404b]" />
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <span style={{ background: 'var(--ui-icon-bg, linear-gradient(135deg,#f0cf7a,#c8962e))', color: 'var(--ui-icon-fg, #4a0e13)', borderRadius: 'var(--ui-icon-radius, 0.75rem)', border: 'var(--ui-icon-border, none)', boxShadow: 'var(--ui-icon-shadow, none)' }} className="w-12 h-12 shrink-0 rounded-2xl flex items-center justify-center text-xl font-black shadow">{(b.child_full_name || '؟').trim().charAt(0)}</span>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="text-base text-gray-900">{b.child_full_name}</strong>
                      <span className="px-2.5 py-0.5 bg-gray-900 text-white rounded-lg font-black text-[10px]">قيد #{b.record_number}</span>
                      <span className="text-gray-500">({b.gender})</span>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-x-4 gap-y-1.5">
                      <div><span className="block text-[10px] text-gray-400 font-black">الأب</span><span className="block text-gray-800 font-bold">{b.father_name || '—'}</span></div><div><span className="block text-[10px] text-gray-400 font-black">الأم</span><span className="block text-gray-800 font-bold">{b.mother_name || '—'}</span></div><div><span className="block text-[10px] text-gray-400 font-black">الإشبين</span><span className="block text-gray-800 font-bold">{b.godparent_name || '—'}</span></div><div><span className="block text-[10px] text-gray-400 font-black">تاريخ المعمودية</span><span className="block text-gray-800 font-bold">{b.baptism_date + (b.coptic_baptism_date ? ' (' + b.coptic_baptism_date + ')' : '') || '—'}</span></div><div><span className="block text-[10px] text-gray-400 font-black">الكاهن المعمد</span><span className="block text-gray-800 font-bold">{b.priest_name || '—'}</span></div><div><span className="block text-[10px] text-gray-400 font-black">تاريخ الميلاد</span><span className="block text-gray-800 font-bold">{b.dob || '—'}</span></div>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button type="button" onClick={() => { setPrintBaptism(b); setShowDesignPanel(false); }} className="flex-1 sm:flex-initial px-3.5 py-2 bg-[#f9ecee] hover:bg-[#f3dcdf] text-[#7a1c24] rounded-xl font-black flex items-center justify-center gap-1.5 cursor-pointer"><Printer size={14} /> طباعة وتعديل الشهادة</button>
                  <button type="button" onClick={() => deleteBaptism(b.id)} className="p-2 bg-red-50 hover:bg-red-100 text-red-700 rounded-xl cursor-pointer"><Trash2 size={15} /></button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2. سجل رشومات وترقيات الشمامسة (ذكور فقط) */}
      {tab === 'deacons' && (
        <div className="space-y-4 print:hidden">
          <form onSubmit={saveOrdination} className="space-y-3 font-bold">
            <div className="grid lg:grid-cols-2 gap-3">
              {/* 1) نوع القيد */}
              <div className="bg-white p-4 rounded-3xl border border-gray-200 shadow-sm space-y-2.5">
                <h3 className="text-sm font-black text-[#7a1c24] flex items-center gap-2"><span className="w-6 h-6 rounded-full bg-[#7a1c24] text-white text-xs flex items-center justify-center">1</span> نوع القيد</h3>
                <div className="grid grid-cols-2 gap-2.5">
                  {[{ v: 'رسامة جديدة', icon: '✝', t: 'رسامة جديدة', d: 'شماس جديد يُرسم لأول مرة' }, { v: 'ترقية رتبة', icon: '⬆️', t: 'ترقية رتبة', d: 'شماس حالي يُرقّى لرتبة أعلى' }].map(o => {
                    const on = ordForm.action_type === o.v;
                    return (
                      <button key={o.v} type="button" onClick={() => setOrdForm({ ...ordForm, action_type: o.v })}
                        className={`text-right p-3 rounded-2xl border-2 cursor-pointer transition ${on ? 'text-white border-[#7a1c24] shadow-lg' : 'bg-white border-gray-200 hover:bg-[#f9ecee]'}`}
                        style={on ? { background: 'var(--ui-sel-bg, linear-gradient(to left,#7a1c24,#a8404b))' } : undefined}>
                        <span style={{ background: 'var(--ui-icon-bg, linear-gradient(135deg,#f0cf7a,#c8962e))', color: 'var(--ui-icon-fg, #4a0e13)', borderRadius: 'var(--ui-icon-radius, 0.75rem)', border: 'var(--ui-icon-border, none)', boxShadow: 'var(--ui-icon-shadow, none)' }} className="w-10 h-10 rounded-xl flex items-center justify-center text-lg shadow">{o.icon}</span>
                        <strong className="block mt-1.5 text-sm">{o.t}</strong>
                        <span className={`block text-[10px] ${on ? 'text-white/80' : 'text-gray-500'}`}>{o.d}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2) الشخص */}
              <div className="bg-white p-4 rounded-3xl border border-gray-200 shadow-sm space-y-2.5">
                <h3 className="text-sm font-black text-[#7a1c24] flex items-center gap-2"><span className="w-6 h-6 rounded-full bg-[#7a1c24] text-white text-xs flex items-center justify-center">2</span> الشماس</h3>
                <select
                  className="w-full p-2.5 border rounded-xl bg-gray-50"
                  value={ordForm.user_id}
                  onChange={e => {
                    const u = users.find(x => x.id === e.target.value);
                    setOrdForm({ ...ordForm, user_id: e.target.value, deacon_full_name: u?.full_name || ordForm.deacon_full_name });
                  }}
                >
                  <option value="">-- اختر من المسجلين (ذكور فقط) --</option>
                  {maleCandidates.map(u => (
                    <option key={u.id} value={u.id}>{u.full_name} {u.is_deacon ? `(${u.deacon_rank || 'شماس'})` : ''}</option>
                  ))}
                </select>
                <input required placeholder="اسم الشماس رباعي *" className="w-full p-2.5 border rounded-xl" value={ordForm.deacon_full_name} onChange={e => setOrdForm({ ...ordForm, deacon_full_name: e.target.value })} />
              </div>
            </div>

            {/* 3) الرتبة */}
            <div className="bg-white p-4 rounded-3xl border border-gray-200 shadow-sm space-y-2.5">
              <h3 className="text-sm font-black text-[#7a1c24] flex items-center gap-2"><span className="w-6 h-6 rounded-full bg-[#7a1c24] text-white text-xs flex items-center justify-center">3</span> الرتبة الشماسية</h3>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2.5">
                {DEACON_RANKS.map((r, i) => {
                  const on = ordForm.deacon_rank === r;
                  const [name, ...rest] = r.split(' ');
                  return (
                    <button key={r} type="button" onClick={() => setOrdForm({ ...ordForm, deacon_rank: r })}
                      className={`text-right p-3 rounded-2xl border-2 cursor-pointer transition hover:-translate-y-0.5 ${on ? 'text-white border-[#7a1c24] shadow-lg' : 'bg-white border-gray-200 hover:bg-[#f9ecee]'}`}
                      style={on ? { background: 'var(--ui-sel-bg, linear-gradient(to left,#7a1c24,#a8404b))' } : undefined}>
                      <span style={{ background: 'var(--ui-icon-bg, linear-gradient(135deg,#f0cf7a,#c8962e))', color: 'var(--ui-icon-fg, #4a0e13)', borderRadius: 'var(--ui-icon-radius, 0.75rem)', border: 'var(--ui-icon-border, none)', boxShadow: 'var(--ui-icon-shadow, none)' }} className="w-10 h-10 rounded-xl flex items-center justify-center text-lg shadow">{RANK_ICONS[i] || '✝'}</span>
                      <strong className="block mt-1.5 text-sm leading-tight">{name}</strong>
                      <span className={`block text-[10px] ${on ? 'text-white/80' : 'text-gray-500'}`}>{rest.join(' ').replace(/[()]/g, '')}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid lg:grid-cols-2 gap-3">
              {/* 4) بيانات الرسامة */}
              <div className="bg-white p-4 rounded-3xl border border-gray-200 shadow-sm space-y-2.5">
                <h3 className="text-sm font-black text-[#7a1c24] flex items-center gap-2"><span className="w-6 h-6 rounded-full bg-[#7a1c24] text-white text-xs flex items-center justify-center">4</span> بيانات الرسامة</h3>
                <label className="block"><span className="block text-[11px] text-gray-500 mb-1">تاريخ الرسامة *</span>
                  <input required type="date" className="w-full p-2.5 border rounded-xl" value={ordForm.ordination_date} onChange={e => setOrdForm({ ...ordForm, ordination_date: e.target.value })} />
                  {ordForm.ordination_date && <span className="block mt-1 text-[11px] text-[#7a1c24]">التاريخ القبطي: {toCopticDate(ordForm.ordination_date)}</span>}
                </label>
                <label className="block"><span className="block text-[11px] text-gray-500 mb-1">نيافة الأب الأسقف المرشم *</span>
                  <input required placeholder="مثال: نيافة الأنبا ..." className="w-full p-2.5 border rounded-xl" value={ordForm.bishop_name} onChange={e => setOrdForm({ ...ordForm, bishop_name: e.target.value })} />
                </label>
              </div>

              {/* 5) المعاينة والحفظ */}
              <div className="relative overflow-hidden rounded-3xl p-4 text-white space-y-2.5" style={{ background: 'linear-gradient(to left,#7a1c24,#8f2530 55%,#a8404b)' }}>
                <div className="absolute -left-3 -bottom-6 text-[100px] opacity-10 leading-none select-none">✝</div>
                <h3 className="relative text-sm font-black flex items-center gap-2"><span className="w-6 h-6 rounded-full bg-white text-[#7a1c24] text-xs flex items-center justify-center">5</span> ملخص القيد</h3>
                <div className="relative space-y-1 text-sm">
                  <div><span className="text-white/70 text-[11px]">الاسم: </span><strong>{ordForm.deacon_full_name || '—'}</strong></div>
                  <div><span className="text-white/70 text-[11px]">{ordForm.action_type}: </span><strong>{ordForm.deacon_rank}</strong></div>
                  <div><span className="text-white/70 text-[11px]">التاريخ: </span><strong>{ordForm.ordination_date || '—'}</strong></div>
                  <div><span className="text-white/70 text-[11px]">بيد: </span><strong>{ordForm.bishop_name || '—'}</strong></div>
                </div>
                <button type="submit" style={{ background: 'var(--ui-icon-bg, linear-gradient(135deg,#f0cf7a,#c8962e))', color: 'var(--ui-icon-fg, #4a0e13)' }} className="relative w-full px-5 py-3 rounded-xl flex items-center justify-center gap-1.5 shadow font-black cursor-pointer">
                  <Plus size={16} /> حفظ القيد ومعاينة شهادة الشماسية
                </button>
              </div>
            </div>
          </form>

          {/* عدّادات الرتب كفلاتر */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {[{ key: 'all', label: 'كل القيود', n: ordinations.length }, ...DEACON_RANKS.map(r => ({ key: r, label: r.split(' ')[0], n: ordinations.filter(o => o.deacon_rank === r).length }))].map(t => (
              <button key={t.key} type="button" onClick={() => setOrdRank(t.key)} className={`text-right p-3 rounded-2xl border-2 cursor-pointer transition ${ordRank === t.key ? 'border-[#7a1c24] bg-[#f9ecee]' : 'bg-white border-gray-200 hover:bg-[#f9ecee]'}`}>
                <strong className="block text-xl text-[#7a1c24]">{t.n}</strong>
                <span className="text-[11px] font-black text-gray-700">{t.label}</span>
              </button>
            ))}
          </div>

          <div className="grid gap-2.5">
            {filteredOrdinations.length === 0 && <div className="bg-white p-6 rounded-2xl border border-dashed text-center text-gray-400">لا توجد قيود شمامسة مطابقة.</div>}
            {filteredOrdinations.map(o => (
              <div key={o.id} className="relative overflow-hidden bg-white p-4 pr-5 rounded-2xl border border-gray-200 shadow-sm hover:shadow-md transition flex flex-col lg:flex-row lg:justify-between lg:items-center gap-3">
                <span className="absolute right-0 top-0 bottom-0 w-1.5 bg-linear-to-b from-[#7a1c24] to-[#a8404b]" />
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <span style={{ background: 'var(--ui-icon-bg, linear-gradient(135deg,#f0cf7a,#c8962e))', color: 'var(--ui-icon-fg, #4a0e13)', borderRadius: 'var(--ui-icon-radius, 0.75rem)', border: 'var(--ui-icon-border, none)', boxShadow: 'var(--ui-icon-shadow, none)' }} className="w-12 h-12 shrink-0 rounded-2xl flex items-center justify-center text-xl font-black shadow">{(o.deacon_full_name || '؟').trim().charAt(0)}</span>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="text-base text-gray-900">{o.deacon_full_name}</strong>
                      <span className="px-2.5 py-0.5 bg-gray-900 text-white rounded-lg font-black text-[10px]">قيد #{o.record_number}</span>
                      <span className="px-2 py-0.5 bg-[#f9ecee] text-[#7a1c24] rounded-lg font-black text-[10px]">{o.action_type}: {o.deacon_rank}</span>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-x-4 gap-y-1.5">
                      <div><span className="block text-[10px] text-gray-400 font-black">تاريخ الرسامة</span><span className="block text-gray-800 font-bold">{o.ordination_date + (o.coptic_ordination_date ? ' (' + o.coptic_ordination_date + ')' : '') || '—'}</span></div><div><span className="block text-[10px] text-gray-400 font-black">بيد الأب الأسقف</span><span className="block text-gray-800 font-bold">{o.bishop_name || '—'}</span></div><div><span className="block text-[10px] text-gray-400 font-black">الرتبة</span><span className="block text-gray-800 font-bold">{o.deacon_rank || '—'}</span></div>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button type="button" onClick={() => { setPrintOrdination(o); setShowDesignPanel(false); }} className="flex-1 sm:flex-initial px-3.5 py-2 bg-[#f9ecee] hover:bg-[#f3dcdf] text-[#7a1c24] rounded-xl font-black flex items-center justify-center gap-1.5 cursor-pointer"><Printer size={14} /> طباعة وتعديل الشهادة</button>
                  <button type="button" onClick={() => deleteOrdination(o.id)} className="p-2 bg-red-50 hover:bg-red-100 text-red-700 rounded-xl cursor-pointer"><Trash2 size={15} /></button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. كارت وسجل خلو الموانع (تسلسل رقمي + الرقم القومي كمفتاح أساسي غير قابل للتغيير) */}
      {tab === 'clearance' && (
        <div className="space-y-4 print:hidden">
          <form onSubmit={saveClearance} className="space-y-3 font-bold">
            <div className="px-5 py-3.5 bg-[#f9ecee] border border-[#e8c9cd] rounded-3xl flex flex-wrap justify-between items-center gap-2">
              <div>
                <h3 className="text-sm font-black text-[#7a1c24] flex items-center gap-1.5">
                  <ShieldCheck size={17} /> {editingClearanceNid ? `✏️ تعديل شهادة خلو موانع (الرقم القومي مقفل كمفتاح أساسي)` : '📜 إصدار قيد وشهادة خلو موانع (تسلسل رقمي + رقم البطاقة الشخصية كمفتاح أساسي)'}
                </h3>
                <p className="text-[11px] text-gray-500 font-normal mt-0.5">
                  رقم البطاقة الشخصية (14 رقم) يُحفظ كمفتاح أساسي فريد لا يمكن تغييره بعد الحفظ، ويحصل كل سجل على تسلسل رقمي تلقائي.
                </p>
              </div>
              {editingClearanceNid && (
                <button
                  type="button"
                  onClick={() => { setEditingClearanceNid(null); setClearanceForm(emptyClearance); }}
                  className="px-3 py-1.5 bg-gray-100 rounded-xl text-xs cursor-pointer"
                >
                  إلغاء التعديل
                </button>
              )}
            </div>

            <div className="bg-white p-4 rounded-3xl border border-gray-200 shadow-sm space-y-2.5"><h3 className="text-sm font-black text-[#7a1c24] flex items-center gap-2"><span className="w-6 h-6 rounded-full bg-[#7a1c24] text-white text-xs flex items-center justify-center">1</span> البيانات الشخصية</h3>
            {!editingClearanceNid && users.length > 0 && (
              <div className="bg-[#f9ecee]/60 p-2.5 rounded-2xl border border-[#e8c9cd]">
                <label className="block text-[10px] text-[#7a1c24] mb-1">اختيار سريع من شعب الكنيسة لملء البيانات تلقائياً (اختياري):</label>
                <select
                  className="w-full p-2 border rounded-xl bg-white"
                  defaultValue=""
                  onChange={e => {
                    const u = users.find(x => x.id === e.target.value);
                    if (u) {
                      setClearanceForm(prev => ({
                        ...prev,
                        full_name: u.full_name || prev.full_name,
                        gender: u.gender || prev.gender,
                        dob: u.dob || prev.dob,
                        phone: u.phone || prev.phone,
                        address: u.address || prev.address,
                        confession_father: u.confession_father || prev.confession_father
                      }));
                    }
                  }}
                >
                  <option value="">-- اختر فرداً من قاعدة البيانات (أو أدخل البيانات يدوياً) --</option>
                  {users.filter(u => u.role !== 'admin' && u.role !== 'priest').map(u => (
                    <option key={u.id} value={u.id}>{u.full_name} {u.phone ? `(${u.phone})` : ''}</option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
              <div>
                <label className="text-[10px] text-[#7a1c24] mb-0.5 flex items-center gap-1">
                  <Lock size={11} /> رقم البطاقة الشخصية (14 رقم — مفتاح أساسي) *
                </label>
                <input
                  required
                  type="text"
                  maxLength={14}
                  disabled={Boolean(editingClearanceNid)}
                  readOnly={Boolean(editingClearanceNid)}
                  placeholder="14 رقم قومي..."
                  className={`w-full p-2.5 border rounded-xl font-black tracking-wider ${
                    editingClearanceNid ? 'bg-gray-100 text-gray-600 cursor-not-allowed border-gray-300' : 'bg-[#f9ecee]/50 border-[#e8c9cd]'
                  }`}
                  value={clearanceForm.national_id}
                  onChange={e => setClearanceForm({ ...clearanceForm, national_id: e.target.value.replace(/\D/g, '').slice(0, 14) })}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[10px] text-gray-500 mb-0.5">الاسم بالكامل رباعي *</label>
                <input
                  required
                  placeholder="الاسم رباعي مطابق للبطاقة *"
                  className="w-full p-2.5 border rounded-xl"
                  value={clearanceForm.full_name}
                  onChange={e => setClearanceForm({ ...clearanceForm, full_name: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-[10px] text-gray-500 mb-0.5">النوع</label>
                <select className="w-full p-2.5 border rounded-xl bg-white" value={clearanceForm.gender} onChange={e => setClearanceForm({ ...clearanceForm, gender: e.target.value })}>
                  <option value="ذكر">ذكر</option>
                  <option value="أنثى">أنثى</option>
                </select>
              </div>
            </div>
            </div>

            <div className="bg-white p-4 rounded-3xl border border-gray-200 shadow-sm space-y-2.5"><h3 className="text-sm font-black text-[#7a1c24] flex items-center gap-2"><span className="w-6 h-6 rounded-full bg-[#7a1c24] text-white text-xs flex items-center justify-center">2</span> التواريخ والحالة</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
              <div>
                <label className="block text-[10px] text-gray-500 mb-0.5">تاريخ الميلاد</label>
                <input type="date" className="w-full p-2.5 border rounded-xl" value={clearanceForm.dob} onChange={e => setClearanceForm({ ...clearanceForm, dob: e.target.value })} />
              </div>
              <div>
                <label className="block text-[10px] text-gray-500 mb-0.5">تاريخ التحرير *</label>
                <input required type="date" className="w-full p-2.5 border rounded-xl" value={clearanceForm.issue_date} onChange={e => setClearanceForm({ ...clearanceForm, issue_date: e.target.value })} />
              </div>
              <div>
                <label className="block text-[10px] text-gray-500 mb-0.5">الحالة الاجتماعية الكنسية</label>
                <select className="w-full p-2.5 border rounded-xl bg-white" value={clearanceForm.marital_status} onChange={e => setClearanceForm({ ...clearanceForm, marital_status: e.target.value })}>
                  {CLEARANCE_MARITAL_OPTIONS.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[10px] text-gray-500 mb-0.5">رقم التليفون</label>
                <input type="tel" placeholder="01xxxxxxxxx" className="w-full p-2.5 border rounded-xl" value={clearanceForm.phone} onChange={e => setClearanceForm({ ...clearanceForm, phone: e.target.value })} />
              </div>
            </div>
            </div>

            <div className="bg-white p-4 rounded-3xl border border-gray-200 shadow-sm space-y-2.5"><h3 className="text-sm font-black text-[#7a1c24] flex items-center gap-2"><span className="w-6 h-6 rounded-full bg-[#7a1c24] text-white text-xs flex items-center justify-center">3</span> الكنيسة والتواصل</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
              <input placeholder="العنوان بالكامل" className="p-2.5 border rounded-xl" value={clearanceForm.address} onChange={e => setClearanceForm({ ...clearanceForm, address: e.target.value })} />
              <input placeholder="كنيسة المعمودية" className="p-2.5 border rounded-xl" value={clearanceForm.baptism_church} onChange={e => setClearanceForm({ ...clearanceForm, baptism_church: e.target.value })} />
              <input placeholder="أب الاعتراف" className="p-2.5 border rounded-xl" value={clearanceForm.confession_father} onChange={e => setClearanceForm({ ...clearanceForm, confession_father: e.target.value })} />
              <div>
                <input list="priests-datalist-cl" placeholder="اسم الأب الكاهن المُصدر للشهادة" className="w-full p-2.5 border rounded-xl" value={clearanceForm.priest_name} onChange={e => setClearanceForm({ ...clearanceForm, priest_name: e.target.value })} />
                <datalist id="priests-datalist-cl">{priestsList.map(p => <option key={p.id} value={p.full_name} />)}</datalist>
              </div>
            </div>
            </div>

            <div className="bg-white p-4 rounded-3xl border border-gray-200 shadow-sm space-y-2.5"><h3 className="text-sm font-black text-[#7a1c24] flex items-center gap-2"><span className="w-6 h-6 rounded-full bg-[#7a1c24] text-white text-xs flex items-center justify-center">4</span> الطرف الآخر والغرض</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input placeholder="اسم الطرف الآخر (الخطيب / الخطيبة)" className="p-2.5 border rounded-xl" value={clearanceForm.fiance_name} onChange={e => setClearanceForm({ ...clearanceForm, fiance_name: e.target.value })} />
              <input placeholder="الرقم القومي للطرف الآخر (اختياري)" maxLength={14} className="p-2.5 border rounded-xl" value={clearanceForm.fiance_national_id} onChange={e => setClearanceForm({ ...clearanceForm, fiance_national_id: e.target.value.replace(/\D/g, '').slice(0, 14) })} />
              <input placeholder="الغرض (مثلاً: إتمام سر الزيجة المقدس)" className="p-2.5 border rounded-xl" value={clearanceForm.purpose} onChange={e => setClearanceForm({ ...clearanceForm, purpose: e.target.value })} />
            </div>
            </div>

            <button type="submit" style={{ background: 'var(--ui-icon-bg, linear-gradient(135deg,#f0cf7a,#c8962e))', color: 'var(--ui-icon-fg, #4a0e13)' }} className="w-full px-5 py-3.5 rounded-2xl font-black shadow-lg flex items-center justify-center gap-1.5 shadow cursor-pointer">
              <Plus size={15} /> {editingClearanceNid ? 'حفظ التعديلات ومعاينة الشهادة' : 'حفظ القيد (بالتسلسل الرقمي) ومعاينة الشهادة'}
            </button>
          </form>

          <div className="grid gap-2.5">
            {filteredClearances.length === 0 ? (
              <div className="bg-white p-6 rounded-2xl border border-dashed text-center text-gray-400">
                لا توجد شهادات خلو موانع مسجلة حتى الآن.
              </div>
            ) : (
              filteredClearances.map(c => (
                <div key={c.national_id} className="relative overflow-hidden bg-white p-4 pr-5 rounded-2xl border border-gray-200 shadow-sm hover:shadow-md transition flex flex-col lg:flex-row lg:justify-between lg:items-center gap-3">
                <span className="absolute right-0 top-0 bottom-0 w-1.5 bg-linear-to-b from-[#7a1c24] to-[#a8404b]" />
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <span style={{ background: 'var(--ui-icon-bg, linear-gradient(135deg,#f0cf7a,#c8962e))', color: 'var(--ui-icon-fg, #4a0e13)', borderRadius: 'var(--ui-icon-radius, 0.75rem)', border: 'var(--ui-icon-border, none)', boxShadow: 'var(--ui-icon-shadow, none)' }} className="w-12 h-12 shrink-0 rounded-2xl flex items-center justify-center text-xl font-black shadow">{(c.full_name || '؟').trim().charAt(0)}</span>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="text-base text-gray-900">{c.full_name}</strong>
                      <span className="px-2.5 py-0.5 bg-gray-900 text-white rounded-lg font-black text-[10px]">تسلسل #{c.record_number}</span>
                      <span className="px-2.5 py-0.5 bg-[#f9ecee] text-[#7a1c24] rounded-lg font-black text-[10px] inline-flex items-center gap-1"><Lock size={10} /> {c.national_id}</span>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-x-4 gap-y-1.5">
                      <div><span className="block text-[10px] text-gray-400 font-black">الحالة</span><span className="block text-gray-800 font-bold">{c.marital_status || '—'}</span></div><div><span className="block text-[10px] text-gray-400 font-black">الطرف الآخر</span><span className="block text-gray-800 font-bold">{c.fiance_name || '—'}</span></div><div><span className="block text-[10px] text-gray-400 font-black">أب الاعتراف</span><span className="block text-gray-800 font-bold">{c.confession_father || '—'}</span></div><div><span className="block text-[10px] text-gray-400 font-black">تاريخ التحرير</span><span className="block text-gray-800 font-bold">{c.issue_date + (c.coptic_issue_date ? ' (' + c.coptic_issue_date + ')' : '') || '—'}</span></div><div><span className="block text-[10px] text-gray-400 font-black">الكاهن المصدر</span><span className="block text-gray-800 font-bold">{c.priest_name || '—'}</span></div><div><span className="block text-[10px] text-gray-400 font-black">الغرض</span><span className="block text-gray-800 font-bold">{c.purpose || '—'}</span></div>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                    <button type="button" onClick={() => { setPrintClearance(c); setShowDesignPanel(false); }} className="px-3.5 py-2 bg-[#f9ecee] hover:bg-[#f3dcdf] text-[#7a1c24] rounded-xl font-black flex items-center justify-center gap-1.5 cursor-pointer"><Printer size={14} /> طباعة الشهادة</button>
                    <button type="button" onClick={() => { setEditingClearanceNid(c.national_id); setClearanceForm({ ...emptyClearance, ...c }); }} className="p-2 bg-blue-50 hover:bg-blue-100 text-blue-800 rounded-xl cursor-pointer" title="تعديل البيانات (الرقم القومي غير قابل للتغيير)"><Edit3 size={15} /></button>
                    <button type="button" onClick={() => deleteClearance(c.national_id)} className="p-2 bg-red-50 hover:bg-red-100 text-red-700 rounded-xl cursor-pointer"><Trash2 size={15} /></button>
                  </div>
              </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* معاينة وطباعة وتعديل شهادة المعمودية */}
      {printBaptism && (
        <div className="fixed inset-0 bg-black/65 flex items-start justify-center p-2 sm:p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-5xl w-full p-4 sm:p-6 space-y-4 my-auto">
            <div className="flex flex-wrap justify-between items-center gap-2 no-print">
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => window.print()} className="px-4 sm:px-5 py-2.5 bg-[#7a1c24] hover:bg-[#5c1319] text-white rounded-xl font-bold flex items-center gap-2 shadow cursor-pointer">
                  <Printer size={16} /> طباعة الشهادة (A4 بالعرض) / حفظ PDF
                </button>
                <button
                  type="button"
                  onClick={() => setShowDesignPanel(prev => !prev)}
                  className={`px-4 py-2.5 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer border transition ${
                    showDesignPanel ? 'bg-gray-900 text-white border-gray-900' : 'bg-amber-50 hover:bg-amber-100 text-amber-950 border-amber-300'
                  }`}
                >
                  <SlidersHorizontal size={15} /> {showDesignPanel ? 'إخفاء التعديل' : 'تعديل الشكل والخط والبيانات'}
                </button>
              </div>
              <button type="button" onClick={() => setPrintBaptism(null)} className="p-2 bg-gray-100 hover:bg-gray-200 rounded-xl cursor-pointer">
                <X size={18} />
              </button>
            </div>

            {showDesignPanel && (
              <div className="bg-[#fbfaf7] border border-amber-300 rounded-2xl p-4 space-y-4 no-print">
                <div className="flex flex-wrap justify-between items-center gap-2 border-b pb-2">
                  <strong className="text-sm text-[#7a1c24]">🎨 تخصيص شكل الشهادة والخطوط</strong>
                  <button type="button" onClick={resetDesign} className="text-[11px] text-gray-500 hover:text-red-700 underline cursor-pointer">
                    إرجاع الشكل الافتراضي
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 font-bold">
                  <div>
                    <label className="block text-[11px] text-gray-600 mb-1">حجم الخط:</label>
                    <select className="w-full p-2 border rounded-xl bg-white" value={design.fontSize} onChange={e => updateDesign({ fontSize: e.target.value })}>
                      <option value="medium">متوسط</option>
                      <option value="large">كبير (موصى به)</option>
                      <option value="xlarge">كبير جداً</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-gray-600 mb-1">نوع الخط:</label>
                    <select className="w-full p-2 border rounded-xl bg-white" value={design.fontFamily} onChange={e => updateDesign({ fontFamily: e.target.value })}>
                      <option value="cairo">خط Cairo (واضح وحديث)</option>
                      <option value="amiri">خط Amiri (نسخ كنيسي رسمي)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-gray-600 mb-1">لون الإطار والعناوين:</label>
                    <select className="w-full p-2 border rounded-xl bg-white" value={design.themeColor} onChange={e => updateDesign({ themeColor: e.target.value })}>
                      <option value="#7a1c24">عنابي كنيسي (افتراضي)</option>
                      <option value="#9a6b16">ذهبي ملكي</option>
                      <option value="#1e3a5f">أزرق كحلي</option>
                      <option value="#1f4d3a">أخضر زيتي</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-gray-600 mb-1">شكل البرواز:</label>
                    <select className="w-full p-2 border rounded-xl bg-white" value={design.borderStyle} onChange={e => updateDesign({ borderStyle: e.target.value })}>
                      <option value="double">مزدوج (Double)</option>
                      <option value="solid">إطار واحد عريض</option>
                      <option value="ridge">بارز (Ridge)</option>
                    </select>
                  </div>
                </div>

                <div className="border-t pt-3 space-y-2.5">
                  <strong className="text-sm text-[#7a1c24] block">📝 تعديل بيانات هذا القيد قبل الطباعة:</strong>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 font-bold">
                    <input className="w-full p-2 border rounded-xl bg-white" value={printBaptism.child_full_name} onChange={e => setPrintBaptism({ ...printBaptism, child_full_name: e.target.value })} />
                    <input className="w-full p-2 border rounded-xl bg-white" placeholder="اسم المعمودية" value={printBaptism.baptism_name || ''} onChange={e => setPrintBaptism({ ...printBaptism, baptism_name: e.target.value })} />
                    <input className="w-full p-2 border rounded-xl bg-white" value={printBaptism.church_name || settings.church_name} onChange={e => setPrintBaptism({ ...printBaptism, church_name: e.target.value })} />
                    <input className="w-full p-2 border rounded-xl bg-white" value={printBaptism.father_name} onChange={e => setPrintBaptism({ ...printBaptism, father_name: e.target.value })} />
                    <input className="w-full p-2 border rounded-xl bg-white" value={printBaptism.mother_name} onChange={e => setPrintBaptism({ ...printBaptism, mother_name: e.target.value })} />
                    <input className="w-full p-2 border rounded-xl bg-white" value={printBaptism.godparent_name} onChange={e => setPrintBaptism({ ...printBaptism, godparent_name: e.target.value })} />
                    <input className="w-full p-2 border rounded-xl bg-white" value={printBaptism.priest_name} onChange={e => setPrintBaptism({ ...printBaptism, priest_name: e.target.value })} />
                    <input type="date" className="w-full p-2 border rounded-xl bg-white" value={printBaptism.dob || ''} onChange={e => setPrintBaptism({ ...printBaptism, dob: e.target.value })} />
                    <input type="date" className="w-full p-2 border rounded-xl bg-white" value={printBaptism.baptism_date || ''} onChange={e => setPrintBaptism({ ...printBaptism, baptism_date: e.target.value, coptic_baptism_date: toCopticDate(e.target.value) })} />
                  </div>
                  <div className="flex justify-end">
                    <button type="button" disabled={savingEdit} onClick={handleSaveBaptismEdit} className="px-4 py-2 bg-green-700 hover:bg-green-800 text-white rounded-xl font-bold flex items-center gap-1.5 cursor-pointer">
                      <Save size={14} /> {savingEdit ? 'جاري الحفظ...' : 'حفظ التعديلات في السجل'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div
              id="printable-cert"
              style={{
                ...certFontStyle,
                borderColor: design.themeColor,
                borderStyle: design.borderStyle,
                borderWidth: '8px'
              }}
              className="p-6 sm:p-9 rounded-2xl bg-[#fffdf9] text-center flex flex-col justify-between gap-4"
            >
              <div className="flex justify-between items-center border-b-2 pb-3" style={{ borderColor: design.accentColor }}>
                <div className="text-right space-y-1">
                  <p className={`font-black ${fp.diocese}`} style={{ color: design.themeColor }}>{settings.diocese_name}</p>
                  <p className={`font-extrabold text-gray-800 ${fp.church}`}>{printBaptism.church_name || settings.church_name}</p>
                  <p className={`text-gray-500 font-bold ${fp.record}`}>رقم القيد بسجل المعمودية: <strong>#{printBaptism.record_number}</strong></p>
                </div>
                {settings.logo_url ? (
                  <img src={settings.logo_url} alt="لوجو الكنيسة" className="h-20 w-20 sm:h-24 sm:w-24 object-contain" />
                ) : (
                  <div className="w-20 h-20 rounded-full border-2 flex items-center justify-center text-4xl font-black" style={{ borderColor: design.accentColor, color: design.themeColor }}>✝</div>
                )}
              </div>

              <div className="space-y-4">
                <h1 className={`font-black tracking-wide ${fp.title}`} style={{ color: design.themeColor }}>
                  {design.baptismTitle}
                </h1>
                <p className={`text-gray-700 font-bold ${fp.intro}`}>
                  تشهد {printBaptism.church_name || settings.church_name} {design.baptismIntro} ({printBaptism.gender === 'أنثى' ? 'الابنة' : 'الابن'}):
                </p>

                <div className={`bg-white border-2 border-[#e6dfd3] rounded-2xl p-5 sm:p-6 max-w-4xl mx-auto text-right grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3.5 ${fp.fields}`}>
                  <p className="sm:col-span-2 text-center border-b border-gray-100 pb-3">
                    <strong className="text-gray-600 ml-2">الاسم بالكامل:</strong>
                    <span className={`font-black ${fp.mainName}`} style={{ color: design.themeColor }}>{printBaptism.child_full_name}</span>
                    {printBaptism.baptism_name && (
                      <span className="text-gray-600 mr-2 font-bold">(باسم معمودية: <strong className="text-gray-900">{printBaptism.baptism_name}</strong>)</span>
                    )}
                  </p>
                  <p><strong className="text-gray-600">اسم الأب:</strong> <span className="font-bold text-gray-900">{printBaptism.father_name}</span></p>
                  <p><strong className="text-gray-600">اسم الأم:</strong> <span className="font-bold text-gray-900">{printBaptism.mother_name}</span></p>
                  <p><strong className="text-gray-600">تاريخ الميلاد:</strong> <span className="font-bold text-gray-900">{printBaptism.dob || '—'}</span></p>
                  <p>
                    <strong className="text-gray-600">تاريخ المعمودية:</strong>{' '}
                    <span className="font-bold text-gray-900">{printBaptism.baptism_date}</span>{' '}
                    <span className="text-gray-500 font-semibold">({printBaptism.coptic_baptism_date})</span>
                  </p>
                  <p><strong className="text-gray-600">اسم الإشبين / الإشبينة:</strong> <span className="font-bold text-gray-900">{printBaptism.godparent_name}</span></p>
                  <p><strong className="text-gray-600">الأب الكاهن المعمد:</strong> <span className="font-bold text-gray-900">{printBaptism.priest_name}</span></p>
                </div>
              </div>

              <div className={`grid grid-cols-2 gap-12 pt-4 max-w-3xl mx-auto w-full font-extrabold text-gray-800 ${fp.sig}`}>
                <div><p className="mb-8">{design.baptismSigRight}</p><p>........................................</p></div>
                <div><p className="mb-8">{design.baptismSigLeft}</p><p>........................................</p></div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* معاينة وطباعة وتعديل شهادة الشماسية */}
      {printOrdination && (
        <div className="fixed inset-0 bg-black/65 flex items-start justify-center p-2 sm:p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-5xl w-full p-4 sm:p-6 space-y-4 my-auto">
            <div className="flex flex-wrap justify-between items-center gap-2 no-print">
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => window.print()} className="px-4 sm:px-5 py-2.5 bg-[#7a1c24] hover:bg-[#5c1319] text-white rounded-xl font-bold flex items-center gap-2 shadow cursor-pointer">
                  <Printer size={16} /> طباعة الشهادة (A4 بالعرض) / حفظ PDF
                </button>
                <button
                  type="button"
                  onClick={() => setShowDesignPanel(prev => !prev)}
                  className={`px-4 py-2.5 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer border transition ${
                    showDesignPanel ? 'bg-gray-900 text-white border-gray-900' : 'bg-amber-50 hover:bg-amber-100 text-amber-950 border-amber-300'
                  }`}
                >
                  <SlidersHorizontal size={15} /> {showDesignPanel ? 'إخفاء التعديل' : 'تعديل الشكل والخط والبيانات'}
                </button>
              </div>
              <button type="button" onClick={() => setPrintOrdination(null)} className="p-2 bg-gray-100 hover:bg-gray-200 rounded-xl cursor-pointer">
                <X size={18} />
              </button>
            </div>

            {showDesignPanel && (
              <div className="bg-[#fbfaf7] border border-amber-300 rounded-2xl p-4 space-y-4 no-print">
                <div className="flex flex-wrap justify-between items-center gap-2 border-b pb-2">
                  <strong className="text-sm text-[#7a1c24]">🎨 تخصيص شكل الشهادة والخطوط</strong>
                  <button type="button" onClick={resetDesign} className="text-[11px] text-gray-500 hover:text-red-700 underline cursor-pointer">
                    إرجاع الشكل الافتراضي
                  </button>
                </div>

                <div className="border-t pt-3 space-y-2.5">
                  <strong className="text-sm text-[#7a1c24] block">📝 تعديل بيانات شهادة الشماسية قبل الطباعة:</strong>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 font-bold">
                    <input className="w-full p-2 border rounded-xl bg-white" value={printOrdination.deacon_full_name} onChange={e => setPrintOrdination({ ...printOrdination, deacon_full_name: e.target.value })} />
                    <select className="w-full p-2 border rounded-xl bg-white" value={printOrdination.deacon_rank} onChange={e => setPrintOrdination({ ...printOrdination, deacon_rank: e.target.value })}>
                      {DEACON_RANKS.map((r, i) => <option key={i} value={r}>{r}</option>)}
                    </select>
                    <select className="w-full p-2 border rounded-xl bg-white" value={printOrdination.action_type} onChange={e => setPrintOrdination({ ...printOrdination, action_type: e.target.value })}>
                      <option value="رسامة جديدة">رسامة جديدة</option>
                      <option value="ترقية رتبة">ترقية رتبة</option>
                    </select>
                    <input className="w-full p-2 border rounded-xl bg-white" value={printOrdination.bishop_name} onChange={e => setPrintOrdination({ ...printOrdination, bishop_name: e.target.value })} />
                    <input className="w-full p-2 border rounded-xl bg-white" value={printOrdination.church_name || settings.church_name} onChange={e => setPrintOrdination({ ...printOrdination, church_name: e.target.value })} />
                    <input type="date" className="w-full p-2 border rounded-xl bg-white" value={printOrdination.ordination_date || ''} onChange={e => setPrintOrdination({ ...printOrdination, ordination_date: e.target.value, coptic_ordination_date: toCopticDate(e.target.value) })} />
                  </div>
                  <div className="flex justify-end">
                    <button type="button" disabled={savingEdit} onClick={handleSaveOrdinationEdit} className="px-4 py-2 bg-green-700 hover:bg-green-800 text-white rounded-xl font-bold flex items-center gap-1.5 cursor-pointer">
                      <Save size={14} /> {savingEdit ? 'جاري الحفظ...' : 'حفظ التعديلات في السجل'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div
              id="printable-cert"
              style={{
                ...certFontStyle,
                borderColor: design.accentColor,
                borderStyle: design.borderStyle,
                borderWidth: '8px'
              }}
              className="p-6 sm:p-9 rounded-2xl bg-[#fffdf9] text-center flex flex-col justify-between gap-4"
            >
              <div className="flex justify-between items-center border-b-2 pb-3" style={{ borderColor: design.themeColor }}>
                <div className="text-right space-y-1">
                  <p className={`font-black ${fp.diocese}`} style={{ color: design.themeColor }}>{settings.diocese_name}</p>
                  <p className={`font-extrabold text-gray-800 ${fp.church}`}>{printOrdination.church_name || settings.church_name}</p>
                  <p className={`text-gray-500 font-bold ${fp.record}`}>رقم القيد بسجل الشمامسة: <strong>#{printOrdination.record_number}</strong></p>
                </div>
                {settings.logo_url ? (
                  <img src={settings.logo_url} alt="لوجو الكنيسة" className="h-20 w-20 sm:h-24 sm:w-24 object-contain" />
                ) : (
                  <div className="w-20 h-20 rounded-full border-2 flex items-center justify-center text-4xl font-black" style={{ borderColor: design.themeColor, color: design.accentColor }}>✝</div>
                )}
              </div>

              <div className="space-y-4">
                <h1 className={`font-black ${fp.title}`} style={{ color: design.themeColor }}>
                  {design.deaconTitlePrefix} {printOrdination.action_type === 'ترقية رتبة' ? 'ترقية رتبة شماسية' : 'رسامة شماس'}
                </h1>
                <p className={`text-gray-700 font-bold ${fp.intro}`}>
                  بوضع اليد الرسولي ونعمة الروح القدس، تشهد {printOrdination.church_name || settings.church_name} بأنه قد تمت {printOrdination.action_type} الابن المبارك:
                </p>

                <div className={`bg-white border-2 border-[#e6dfd3] rounded-2xl p-6 max-w-4xl mx-auto space-y-4 ${fp.fields}`}>
                  <p className={`font-black ${fp.mainName}`} style={{ color: design.themeColor }}>{printOrdination.deacon_full_name}</p>
                  <p className="font-bold text-gray-800">
                    إلى رتبة: <span className="px-5 py-1.5 bg-amber-100 text-amber-950 rounded-xl font-black">{printOrdination.deacon_rank}</span>
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-gray-100 text-gray-700">
                    <p><strong className="text-gray-600">التاريخ:</strong> <span className="font-bold text-gray-900">{printOrdination.ordination_date}</span> ({printOrdination.coptic_ordination_date})</p>
                    <p><strong className="text-gray-600">بيد صاحب النيافة:</strong> <span className="font-bold text-gray-900">{printOrdination.bishop_name}</span></p>
                  </div>
                </div>
              </div>

              <div className={`grid grid-cols-2 gap-12 pt-4 max-w-3xl mx-auto w-full font-extrabold text-gray-800 ${fp.sig}`}>
                <div><p className="mb-8">{design.deaconSigRight}</p><p>........................................</p></div>
                <div><p className="mb-8">{design.deaconSigLeft}</p><p>........................................</p></div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* معاينة وطباعة وتعديل شهادة خلو الموانع */}
      {printClearance && (
        <div className="fixed inset-0 bg-black/65 flex items-start justify-center p-2 sm:p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-5xl w-full p-4 sm:p-6 space-y-4 my-auto">
            <div className="flex flex-wrap justify-between items-center gap-2 no-print">
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => window.print()} className="px-4 sm:px-5 py-2.5 bg-[#7a1c24] hover:bg-[#5c1319] text-white rounded-xl font-bold flex items-center gap-2 shadow cursor-pointer">
                  <Printer size={16} /> طباعة شهادة خلو الموانع (A4 بالعرض)
                </button>
                <button
                  type="button"
                  onClick={() => setShowDesignPanel(prev => !prev)}
                  className={`px-4 py-2.5 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer border transition ${
                    showDesignPanel ? 'bg-gray-900 text-white border-gray-900' : 'bg-amber-50 hover:bg-amber-100 text-amber-950 border-amber-300'
                  }`}
                >
                  <SlidersHorizontal size={15} /> {showDesignPanel ? 'إخفاء التعديل' : 'تعديل البيانات (البطاقة مقفلة)'}
                </button>
              </div>
              <button type="button" onClick={() => setPrintClearance(null)} className="p-2 bg-gray-100 hover:bg-gray-200 rounded-xl cursor-pointer">
                <X size={18} />
              </button>
            </div>

            {showDesignPanel && (
              <div className="bg-[#fbfaf7] border border-amber-300 rounded-2xl p-4 space-y-3 no-print">
                <strong className="text-sm text-[#7a1c24] block">📝 تعديل بيانات شهادة خلو الموانع (الرقم القومي مفتاح أساسي لا يتغير):</strong>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 font-bold">
                  <div>
                    <label className="text-[10px] text-gray-500 flex items-center gap-1"><Lock size={10} /> الرقم القومي (مفتاح أساسي)</label>
                    <input readOnly disabled className="w-full p-2 border rounded-xl bg-gray-100 text-gray-600 cursor-not-allowed" value={printClearance.national_id} />
                  </div>
                  <div>
                    <label className="text-[10px] text-gray-500 block">الاسم بالكامل</label>
                    <input className="w-full p-2 border rounded-xl bg-white" value={printClearance.full_name} onChange={e => setPrintClearance({ ...printClearance, full_name: e.target.value })} />
                  </div>
                  <div>
                    <label className="text-[10px] text-gray-500 block">الحالة الكنسية</label>
                    <select className="w-full p-2 border rounded-xl bg-white" value={printClearance.marital_status} onChange={e => setPrintClearance({ ...printClearance, marital_status: e.target.value })}>
                      {CLEARANCE_MARITAL_OPTIONS.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] text-gray-500 block">اسم الطرف الآخر</label>
                    <input className="w-full p-2 border rounded-xl bg-white" value={printClearance.fiance_name || ''} onChange={e => setPrintClearance({ ...printClearance, fiance_name: e.target.value })} />
                  </div>
                  <div>
                    <label className="text-[10px] text-gray-500 block">أب الاعتراف</label>
                    <input className="w-full p-2 border rounded-xl bg-white" value={printClearance.confession_father || ''} onChange={e => setPrintClearance({ ...printClearance, confession_father: e.target.value })} />
                  </div>
                  <div>
                    <label className="text-[10px] text-gray-500 block">الأب الكاهن المُصدر</label>
                    <input className="w-full p-2 border rounded-xl bg-white" value={printClearance.priest_name || ''} onChange={e => setPrintClearance({ ...printClearance, priest_name: e.target.value })} />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button type="button" disabled={savingEdit} onClick={handleSaveClearanceEdit} className="px-4 py-2 bg-green-700 hover:bg-green-800 text-white rounded-xl font-bold flex items-center gap-1.5 cursor-pointer">
                    <Save size={14} /> {savingEdit ? 'جاري الحفظ...' : 'حفظ التعديلات في السجل'}
                  </button>
                </div>
              </div>
            )}

            <div
              id="printable-cert"
              style={{
                ...certFontStyle,
                borderColor: design.themeColor,
                borderStyle: design.borderStyle,
                borderWidth: '8px'
              }}
              className="p-6 sm:p-9 rounded-2xl bg-[#fffdf9] text-center flex flex-col justify-between gap-4"
            >
              <div className="flex justify-between items-center border-b-2 pb-3" style={{ borderColor: design.accentColor }}>
                <div className="text-right space-y-1">
                  <p className={`font-black ${fp.diocese}`} style={{ color: design.themeColor }}>{settings.diocese_name}</p>
                  <p className={`font-extrabold text-gray-800 ${fp.church}`}>{printClearance.church_name || settings.church_name}</p>
                  <p className={`text-gray-600 font-bold ${fp.record}`}>
                    التسلسل الرقمي بسجل خلو الموانع: <strong>#{printClearance.record_number}</strong> • الرقم القومي: <strong>{printClearance.national_id}</strong>
                  </p>
                </div>
                {settings.logo_url ? (
                  <img src={settings.logo_url} alt="لوجو الكنيسة" className="h-20 w-20 sm:h-24 sm:w-24 object-contain" />
                ) : (
                  <div className="w-20 h-20 rounded-full border-2 flex items-center justify-center text-4xl font-black" style={{ borderColor: design.accentColor, color: design.themeColor }}>✝</div>
                )}
              </div>

              <div className="space-y-4">
                <h1 className={`font-black ${fp.title}`} style={{ color: design.themeColor }}>
                  {design.clearanceTitle}
                </h1>
                <p className={`text-gray-700 font-bold ${fp.intro}`}>
                  {design.clearanceIntro}:
                </p>

                <div className={`bg-white border-2 border-[#e6dfd3] rounded-2xl p-5 sm:p-6 max-w-4xl mx-auto text-right grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 ${fp.fields}`}>
                  <p className="sm:col-span-2 text-center border-b border-gray-100 pb-2.5">
                    <strong className="text-gray-600 ml-2">الاسم بالكامل:</strong>
                    <span className={`font-black ${fp.mainName}`} style={{ color: design.themeColor }}>{printClearance.full_name}</span>
                  </p>
                  <p><strong className="text-gray-600">الرقم القومي (المفتاح الأساسي):</strong> <span className="font-black text-gray-900 tracking-wider">{printClearance.national_id}</span></p>
                  <p><strong className="text-gray-600">الحالة الكنسية:</strong> <span className="font-bold text-gray-900">{printClearance.marital_status}</span></p>
                  <p><strong className="text-gray-600">تاريخ الميلاد:</strong> <span className="font-bold text-gray-900">{printClearance.dob || '—'}</span></p>
                  <p><strong className="text-gray-600">العنوان:</strong> <span className="font-bold text-gray-900">{printClearance.address || '—'}</span></p>
                  {printClearance.baptism_church && <p><strong className="text-gray-600">كنيسة المعمودية:</strong> <span className="font-bold text-gray-900">{printClearance.baptism_church}</span></p>}
                  {printClearance.confession_father && <p><strong className="text-gray-600">أب الاعتراف:</strong> <span className="font-bold text-gray-900">{printClearance.confession_father}</span></p>}
                  {printClearance.fiance_name && (
                    <p className="sm:col-span-2">
                      <strong className="text-gray-600">لإتمام الإكليل المبارك مع:</strong>{' '}
                      <span className="font-black text-gray-900">{printClearance.fiance_name}</span>
                      {printClearance.fiance_national_id && <span className="text-gray-600 mr-2">(قومي: {printClearance.fiance_national_id})</span>}
                    </p>
                  )}
                  <p className="sm:col-span-2">
                    <strong className="text-gray-600">تاريخ التحرير:</strong>{' '}
                    <span className="font-bold text-gray-900">{printClearance.issue_date}</span>{' '}
                    <span className="text-gray-500">({printClearance.coptic_issue_date})</span>
                    {printClearance.priest_name && <span className="mr-4"><strong className="text-gray-600">الأب الكاهن:</strong> {printClearance.priest_name}</span>}
                  </p>
                </div>
              </div>

              <div className={`grid grid-cols-2 gap-12 pt-4 max-w-3xl mx-auto w-full font-extrabold text-gray-800 ${fp.sig}`}>
                <div><p className="mb-8">{design.clearanceSigRight}</p><p>........................................</p></div>
                <div><p className="mb-8">{design.clearanceSigLeft}</p><p>........................................</p></div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}