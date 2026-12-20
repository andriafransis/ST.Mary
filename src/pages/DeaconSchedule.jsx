import SmartIcon from '../components/ui/SmartIcon';
import { todayISO as getTodayISO } from '../lib/dateHelpers';
import { useState, useEffect, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import { logActivity } from '../lib/activityLogger';
import { toCopticDate, getCopticMonthAndDay, COPTIC_MONTHS } from '../utils/copticDate';
import {
  loadAdminCardsConfig,
  isCardAllowedForRole,
  CARDS_UPDATED_EVENT
} from '../components/NestedCardsBuilder';
import CardsBoard from '../components/CardsBoard';
import { liturgyStore, katamerosStore } from '../lib/agpeyaCards';
import AgpeyaPanel, { splitCards } from '../components/AgpeyaPanel';
import RichTextEditor from '../components/RichTextEditor';
import RichText from '../components/RichText';
import { isEmptyRich } from '../lib/richText';
import {
  Calendar, Plus, Trash2, Edit3, BookOpen, HeartHandshake, Save,
  ArrowRight, Church, ScrollText, Upload, BookMarked, X
} from 'lucide-react';

const PRAYER_HOURS = [
  'رفع بخور عشية', 'صلاة عشية', 'صلاة باكر', 'رفع بخور باكر',
  'الساعة الثالثة', 'الساعة السادسة', 'الساعة التاسعة',
  'سواعي الصوم (٣ + ٦ + ٩)',
  'صلاة الغروب', 'صلاة النوم', 'صلاة الستار', 'صلاة منتصف الليل',
  'القداس الإلهي',
  'بصخة نهارية (أسبوع الآلام)', 'بصخة مسائية (أسبوع الآلام)', 'الجمعة العظيمة', 'ليلة أبوغالمسيس'
];

// أدوار الخدمة مجمّعة حسب الصلاة (الصلاة المختارة بتظهر مجموعتها الأول)
const ROLE_GROUPS = [
  { label: 'أدوار عامة', hours: [], roles: ['خادم مذبح ⛪', 'شماس مرتل 🎶', 'مساعدة المعلم (ألحان ومردات) 🎶', 'حامل الصليب / الشموع 🕯️', 'خدمة البخور 🔔'] },
  { label: 'العشية', hours: ['رفع بخور عشية', 'صلاة عشية'], roles: ['قراءة قطع ومزامير عشية 📖', 'قراءة إنجيل عشية ✝'] },
  { label: 'باكر', hours: ['صلاة باكر', 'رفع بخور باكر'], roles: ['قراءة قطع ومزامير باكر 📖', 'قراءة إنجيل باكر ✝'] },
  { label: 'الساعة الثالثة', hours: ['الساعة الثالثة', 'سواعي الصوم (٣ + ٦ + ٩)'], roles: ['قراءة مزامير الساعة الثالثة 📖', 'قراءة إنجيل الساعة الثالثة ✝'] },
  { label: 'الساعة السادسة', hours: ['الساعة السادسة', 'سواعي الصوم (٣ + ٦ + ٩)'], roles: ['قراءة مزامير الساعة السادسة 📖', 'قراءة إنجيل الساعة السادسة ✝'] },
  { label: 'الساعة التاسعة', hours: ['الساعة التاسعة', 'سواعي الصوم (٣ + ٦ + ٩)'], roles: ['قراءة مزامير الساعة التاسعة 📖', 'قراءة إنجيل الساعة التاسعة ✝'] },
  { label: 'الغروب والنوم والستار', hours: ['صلاة الغروب', 'صلاة النوم', 'صلاة الستار', 'صلاة منتصف الليل'], roles: ['قراءة مزامير الغروب 📖', 'قراءة إنجيل الغروب ✝', 'قراءة مزامير النوم 📖', 'قراءة إنجيل النوم ✝', 'قراءة مزامير منتصف الليل 📖'] },
  { label: 'القداس الإلهي', hours: ['القداس الإلهي'], roles: ['قراءة البولس 📜', 'قراءة الكاثوليكون 📜', 'قراءة الإبركسيس 📜', 'قراءة السنكسار 📖', 'قراءة مزمور القداس 📖', 'قراءة إنجيل القداس ✝'] },
  { label: 'أسبوع الآلام', hours: ['بصخة نهارية (أسبوع الآلام)', 'بصخة مسائية (أسبوع الآلام)', 'الجمعة العظيمة', 'ليلة أبوغالمسيس'], roles: ['قراءة نبوات / أناجيل البصخة (أسبوع الآلام) 🕯️'] }
];
const LITURGICAL_ROLES = ROLE_GROUPS.flatMap(g => g.roles);

const KAT_KINDS = [
  { key: 'daily', label: 'يومي (بالتاريخ القبطي)', icon: '📅' },
  { key: 'sunday', label: 'قطمارس الآحاد', icon: '☀️' },
  { key: 'feast', label: 'الأعياد والمواسم', icon: '🎉' },
  { key: 'lent', label: 'الصوم الكبير', icon: '🌿' },
  { key: 'holyweek', label: 'أسبوع الآلام (بالساعات)', icon: '✝' },
  { key: 'kiahk', label: 'سهرات كيهك', icon: '🌙' },
  { key: 'other', label: 'أخرى', icon: '📜' }
];
// عيد القيامة (التقويم القبطي = الجوليان) ثم تحديد نوع قطمارس اليوم تلقائيًا
const copticEaster = (year) => {
  const a = year % 4, b = year % 7, c = year % 19;
  const d = (19 * c + 15) % 30, e = (2 * a + 4 * b - d + 34) % 7;
  const m = Math.floor((d + e + 114) / 31), dd = ((d + e + 114) % 31) + 1;
  return new Date(year, m - 1, dd + 13); // تحويل جوليان → ميلادي (1900-2099)
};
const detectKatKind = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  const day = new Date(y, m - 1, d);
  const easter = copticEaster(y);
  const diff = Math.round((day - easter) / 86400000);
  if (diff >= -7 && diff <= -1) return 'holyweek';
  if (diff >= -55 && diff <= -8) return 'lent';
  if (day.getDay() === 0) return 'sunday';
  return 'daily';
};
// مسودة عناوين فقط (بدون نصوص الفصول) — الأدمن يراجعها ويملى النصوص من القطمارس المطبوع
const KAT_DRAFT_TITLES = {
  sunday: ['أحد توما', 'أحد التناصير', 'آحاد الخمسين المقدسة', 'آحاد شهر كيهك', 'آحاد السنة (عامة)'],
  feast: ['عيد البشارة', 'عيد الميلاد المجيد', 'عيد الغطاس', 'عيد العرس الإلهي (قانا الجليل)', 'دخول المسيح الهيكل', 'دخول المسيح أرض مصر', 'عيد التجلي', 'عيد الصليب (17 توت)', 'عيد الصليب (10 برمهات)', 'عيد الصعود', 'عيد العنصرة', 'عيد الرسل', 'صوم العذراء وعيد انتقالها'],
  lent: ['أسبوع الاستعداد', 'أحد الكنوز', 'أحد الابن الضال', 'أحد السامرية', 'أحد المخلع', 'أحد المولود أعمى'],
  holyweek: ['سبت لعازر', 'أحد الشعانين', 'الإثنين (البصخة)', 'الثلاثاء (البصخة)', 'الأربعاء (البصخة)', 'خميس العهد', 'الجمعة العظيمة', 'سبت النور', 'أحد القيامة'],
  kiahk: ['سهرة الأسبوع الأول من كيهك', 'سهرة الأسبوع الثاني من كيهك', 'سهرة الأسبوع الثالث من كيهك', 'سهرة الأسبوع الرابع من كيهك', 'سهرة ليلة الميلاد'],
  other: []
};
// مسودة الساعات/المواقيت داخل كل عنصر: [العنوان, الفترة]
const HW_WEEKDAY = [['باكر', 'صباحًا'], ['الساعة الثالثة', 'نهارًا'], ['الساعة السادسة', 'نهارًا'], ['الساعة التاسعة', 'نهارًا'], ['الساعة الحادية عشرة', 'مساءً'], ['النوم', 'ليلًا'], ['البصخة الصباحية', 'صباحًا'], ['البصخة المسائية', 'مساءً']];
const KAT_SECTION_DRAFTS = {
  'سبت لعازر': [['عشية', 'مساءً'], ['باكر', 'صباحًا'], ['الساعة الثالثة', 'نهارًا'], ['الساعة السادسة', 'نهارًا'], ['الساعة التاسعة', 'نهارًا'], ['الساعة الحادية عشرة', 'مساءً']],
  'أحد الشعانين': [['عشية', 'مساءً'], ['باكر', 'صباحًا'], ['الساعة الثالثة', 'نهارًا'], ['الساعة السادسة', 'نهارًا'], ['الساعة التاسعة', 'نهارًا'], ['الساعة الحادية عشرة', 'مساءً']],
  'الإثنين (البصخة)': HW_WEEKDAY, 'الثلاثاء (البصخة)': HW_WEEKDAY, 'الأربعاء (البصخة)': HW_WEEKDAY,
  'خميس العهد': [['باكر', 'صباحًا'], ['الساعة الثالثة', 'نهارًا'], ['الساعة السادسة', 'نهارًا'], ['الساعة التاسعة', 'نهارًا'], ['الساعة الحادية عشرة', 'مساءً'], ['غسل الأرجل', 'مساءً'], ['اللقان', 'نهارًا'], ['نصف الليل', 'ليلًا']],
  'الجمعة العظيمة': [['الساعة الأولى (باكر)', 'صباحًا'], ['الساعة الثالثة', 'نهارًا'], ['الساعة السادسة', 'نهارًا'], ['الساعة التاسعة', 'نهارًا'], ['الساعة الحادية عشرة', 'مساءً'], ['الساعة الثانية عشرة', 'مساءً'], ['مراحل الدفن', 'مساءً']],
  'سبت النور': [['عشية', 'مساءً'], ['باكر', 'صباحًا'], ['الساعة الثالثة', 'نهارًا'], ['الساعة السادسة', 'نهارًا'], ['الساعة التاسعة', 'نهارًا'], ['ليلة القيامة (نصف الليل)', 'ليلًا']],
  'أحد القيامة': [['نصف ليل القيامة', 'ليلًا'], ['باكر', 'صباحًا'], ['القداس', 'صباحًا']]
};
const KIAHK_SECTIONS = [['الهوس الأول', 'ليلًا'], ['الهوس الثاني', 'ليلًا'], ['الهوس الثالث', 'ليلًا'], ['الهوس الرابع', 'ليلًا'], ['الذكصولوجيات', 'ليلًا'], ['قراءات السهرة', 'ليلًا']];
const sectionsFor = (kind, title) => ((kind === 'kiahk' ? KIAHK_SECTIONS : KAT_SECTION_DRAFTS[title]) || []).map(([t, period], i) => ({ id: `sec_${Date.now().toString(36)}_${i}_${Math.random().toString(36).slice(2, 5)}`, title: t, period, body: '' }));
const PERIODS = ['صباحًا', 'نهارًا', 'مساءً', 'ليلًا'];
const holyWeekTodayToken = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  const diff = Math.round((new Date(y, m - 1, d) - copticEaster(y)) / 86400000);
  return ({ '-7': 'الشعانين', '-6': 'الإثنين', '-5': 'الثلاثاء', '-4': 'الأربعاء', '-3': 'العهد', '-2': 'الجمعة', '-1': 'النور', '0': 'القيامة' })[String(diff)] || null;
};
const KAT_FIELDS = [
  { key: 'vespers_gospel', icon: '🕯️', label: 'إنجيل عشية' },
  { key: 'matins_gospel', icon: '🌅', label: 'إنجيل باكر' },
  { key: 'pauline', icon: '📜', label: 'البولس' },
  { key: 'catholic', icon: '📜', label: 'الكاثوليكون' },
  { key: 'praxis', icon: '📜', label: 'الإبركسيس' },
  { key: 'synaxarium', icon: '📖', label: 'السنكسار' },
  { key: 'liturgy_psalm_gospel', icon: '✝', label: 'المزمور وإنجيل القداس' }
];
// الصلوات المشتركة: الأصل في كتاب «الصلوات المشتركة» (common_prayers) والباقي بيرجع له بالضغط
const COMMON_PRAYERS = [['🙏', 'الصلاة الربانية'], ['📜', 'قانون الإيمان'], ['👑', 'قدوس الله'], ['🤲', 'صلاة الشكر']];
// العنصر الثالث (اختياري) = رقم الصلاة المشتركة المربوطة
const MASS_PARTS = [['🌅','رفع بخور باكر'],['🤲','صلاة الشكر',3],['🙏','الأواشي'],['📜','المجمع (السنكسار)'],['📖','القراءات'],['✝','الإنجيل والمزمور'],['📜','قانون الإيمان',1],['🤝','صلوات الصلح'],['⛪','الأنافورا (التقديس)'],['🕊️','القسمة'],['🙏','الصلاة الربانية',0],['👑','التوزيع والبركة']];
const SKELETON_CARDS = {
  mass_basil: MASS_PARTS, mass_gregory: MASS_PARTS, mass_cyril: MASS_PARTS,
  euchologion_basil: MASS_PARTS, euchologion_gregory: MASS_PARTS, euchologion_cyril: MASS_PARTS,
  ritual_funeral: [['🕯️','صلاة الجناز'],['📖','القراءات'],['🙏','الأواشي'],['🕊️','التحليل والختام']],
  ritual_third_day: [['🕯️','صلاة الثالث'],['📖','القراءات'],['🙏','الأواشي']],
  ritual_laqqan: [['💧','صلوات اللقان'],['📖','القراءات'],['🙏','الطلبات']],
  ritual_baptism: [['💧','تقديس الماء'],['🕯️','صلوات المعمودية'],['🕊️','الميرون']]
};
const SKELETON_ALL = { ...SKELETON_CARDS, common_prayers: COMMON_PRAYERS };
const skeletonFor = (key) => (SKELETON_ALL[key] || []).map(([icon, title, refIdx]) => ({
  title, icon, html: '',
  ...(refIdx !== undefined ? { ref: { group: 'common_prayers', card: `common_prayers:${refIdx}` } } : {})
}));

const DEFAULT_LITURGY_BOOKS = [
  { key: 'common_prayers', title: '🤝 الصلوات المشتركة', category: 'كتاب الخولاجي' },
  { key: 'mass_basil', title: '⛪ القداس الباسيلي', category: 'القداس الإلهي' },
  { key: 'mass_gregory', title: '⛪ القداس الغريغوري', category: 'القداس الإلهي' },
  { key: 'mass_cyril', title: '⛪ القداس الكيرلسي', category: 'القداس الإلهي' },
  { key: 'euchologion_vespers_matins', title: '🕯️ رفع بخور عشية وباكر', category: 'كتاب الخولاجي' },
  { key: 'euchologion_absolutions', title: '✝ تحاليل الخولاجي', category: 'كتاب الخولاجي' },
  { key: 'euchologion_litanies', title: '🙏 الأواشي الكبار والصغار', category: 'كتاب الخولاجي' },
  { key: 'euchologion_basil', title: '⛪ القداس الباسيلي', category: 'كتاب الخولاجي' },
  { key: 'euchologion_gregory', title: '⛪ القداس الغريغوري', category: 'كتاب الخولاجي' },
  { key: 'euchologion_cyril', title: '⛪ القداس الكيرلسي', category: 'كتاب الخولاجي' },
  { key: 'euchologion_reconciliation', title: '🤝 صلوات الصلح', category: 'كتاب الخولاجي' },
  { key: 'euchologion_anaphora_fraction', title: '🍞 التقديس والقسمة', category: 'كتاب الخولاجي' },
  { key: 'euchologion_commemorations', title: '📜 المجمع والتراحيم', category: 'كتاب الخولاجي' },
  { key: 'euchologion_blessings', title: '🕊️ البركات والختام', category: 'كتاب الخولاجي' },
  { key: 'ritual_funeral', title: '🕯️ الطقس الحزايني (التجنيز)', category: 'الطقوس الكنسية' },
  { key: 'ritual_third_day', title: '🕊️ طقس صلاة الثالث', category: 'الطقوس الكنسية' },
  { key: 'ritual_laqqan', title: '💧 طقس صلوات اللقان', category: 'الطقوس الكنسية' },
  { key: 'ritual_baptism', title: '✝ طقس سر المعمودية والميرون', category: 'الطقوس الكنسية' }
];

export const normalizeDeaconRank = (rank) => {
  if (!rank) return 'شماس';
  const clean = String(rank).trim();
  if (clean.includes('أبصالت') || clean.includes('ابصالت') || clean.includes('مرتل')) return 'أبصالتس (مرتل)';
  if (clean.includes('اغنسط') || clean.includes('أغنسط') || clean.includes('قارئ')) return 'اغنسطس (قارئ)';
  if (clean.includes('إبصاد') || clean.includes('ابصاد') || clean.includes('مبدأ')) return 'إبصاديا (مبدأ)';
  if (clean.includes('أرشي') || clean.includes('ارشي') || clean.includes('رئيس')) return 'أرشيدياكون (رئيس شمامسة)';
  if (clean.includes('دياكون') || clean.includes('كامل')) return 'دياكون (شماس كامل)';
  return clean;
};

const parseDynamicEntry = (row) => {
  try {
    const parsed = JSON.parse(row.details || '{}');
    if (parsed && typeof parsed === 'object' && ('text' in parsed || 'field_label' in parsed)) {
      return {
        text: parsed.text || '',
        field_label: parsed.field_label || '',
        field_value: parsed.field_value || ''
      };
    }
  } catch {
    // نص عادي
  }
  return { text: row.details || '', field_label: '', field_value: '' };
};

// يحوّل ناتج toCopticDate (object أو string) لنص آمن للعرض والحفظ
const copticText = (value) => {
  const c = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)
    ? toCopticDate(value)
    : value;
  if (!c) return '';
  if (typeof c === 'object') return c.formatted || `${c.day} ${c.monthName} ${c.year}`;
  return String(c);
};

export default function DeaconSchedule({ deacons = [], currentUser, canEdit = false }) {
  const [activeCard, setActiveCard] = useState('hub');
  const [schedules, setSchedules] = useState([]);
  const [visitations, setVisitations] = useState([]);
  const [liturgyBooks, setLiturgyBooks] = useState([]);
  const [katOpen, setKatOpen] = useState(null);
  const [secOpen, setSecOpen] = useState(null);
  const [secEdit, setSecEdit] = useState(null);

  const [cardsConfig, setCardsConfig] = useState({
    rowId: null,
    overrides: {},
    customScreenCards: [],
    cardMeta: {}
  });
  const [nestedCardsRows, setNestedCardsRows] = useState([]);
  const [selectedNestedParentKey, setSelectedNestedParentKey] = useState(null);
  const [customEntries, setCustomEntries] = useState([]);
  const [activeDynamicCard, setActiveDynamicCard] = useState(null);
  const [dynamicEntryForm, setDynamicEntryForm] = useState({
    id: null,
    title: '',
    entry_date: '',
    details: '',
    field_label: '',
    field_value: ''
  });

  const [selectedBookKey, setSelectedBookKey] = useState('mass_basil');
  const [openCardHint, setOpenCardHint] = useState(null);
  const [addingBook, setAddingBook] = useState(false);
  const [newBookTitle, setNewBookTitle] = useState('');
  const [bookText, setBookText] = useState('');
  const [savingBook, setSavingBook] = useState(false);

  const todayISO = getTodayISO();
  const todayCoptic = getCopticMonthAndDay(todayISO);

  const [selectedCopticMonth, setSelectedCopticMonth] = useState(todayCoptic.monthName);
  const [selectedCopticDay, setSelectedCopticDay] = useState(todayCoptic.day);
  const [katamerosAll, setKatamerosAll] = useState([]);
  const [katForm, setKatForm] = useState({
    day_title: '', vespers_gospel: '', matins_gospel: '', pauline: '',
    catholic: '', praxis: '', synaxarium: '', liturgy_psalm_gospel: ''
  });
  const [savingKat, setSavingKat] = useState(false);
  const [katKind, setKatKind] = useState(() => (todayCoptic.monthName === 'كيهك' && detectKatKind(todayISO) === 'daily' ? 'kiahk' : detectKatKind(todayISO)));
  const [specialRows, setSpecialRows] = useState([]);
  const [selSpecialId, setSelSpecialId] = useState(null);

  const emptyForm = {
    deacon_id: '', event_title: '', service_date: todayISO, coptic_date: copticText(todayISO),
    service_time: '07:00 ص', prayer_hour: 'القداس الإلهي', service_role: 'خادم مذبح ⛪',
    reading_reference: '', reading_text: '', notes: ''
  };
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [schedSearch, setSchedSearch] = useState('');
  const [schedFilter, setSchedFilter] = useState('upcoming');
  const [schedDeacon, setSchedDeacon] = useState('');
  const [visitSearch, setVisitSearch] = useState('');

  const [visitForm, setVisitForm] = useState({
    target_user_id: '', target_name: '', visit_date: todayISO,
    visit_method: 'زيارة منزلية', visit_status: 'تمت الزيارة', notes: ''
  });

  // زر الرجوع في الموبايل: من داخل كارت يرجع لقائمة الكروت
  useEffect(() => {
    const onBack = (e) => {
      if (activeCard !== 'hub') { e.preventDefault(); setSelectedNestedParentKey(null); setActiveCard('hub'); }
    };
    window.addEventListener('app-back', onBack);
    return () => window.removeEventListener('app-back', onBack);
  }, [activeCard]);

  const loadDeaconData = async () => {
    const [ds, vs, kt, lb, nCardsRes, cfgData, ceRes] = await Promise.all([
      supabase.from('deacon_schedules').select('*').order('service_date', { ascending: true }),
      supabase.from('church_visitations').select('*').eq('category', 'افتقاد شمامسة').order('visit_date', { ascending: false }),
      supabase.from('katameros_readings').select('*'),
      supabase.from('liturgy_books').select('*'),
      supabase.from('nested_cards').select('*').order('sort_order', { ascending: true }).order('created_at', { ascending: true }),
      loadAdminCardsConfig(),
      supabase.from('priest_custom_entries').select('*').order('created_at', { ascending: false })
    ]);
    supabase.from('katameros_special').select('*').order('sort_order', { ascending: true }).order('created_at', { ascending: true }).then(r => { if (!r.error && r.data) setSpecialRows(r.data); });
    if (ds.data) setSchedules(ds.data);
    if (vs.data) setVisitations(vs.data);
    if (kt.data) setKatamerosAll(kt.data);
    if (lb.data) setLiturgyBooks(lb.data);
    if (!nCardsRes.error && nCardsRes.data) setNestedCardsRows(nCardsRes.data);
    if (cfgData) setCardsConfig(cfgData);
    if (ceRes?.data) setCustomEntries(ceRes.data);
  };

  useEffect(() => {
    loadDeaconData();
  }, []);

  // مزامنة فورية عند أي تعديل/إضافة/نقل/إيقاف/حذف من الكروت المتداخلة
  useEffect(() => {
    const syncCardsNow = () => {
      loadDeaconData();
    };
    window.addEventListener(CARDS_UPDATED_EVENT, syncCardsNow);
    window.addEventListener('storage', syncCardsNow);
    return () => {
      window.removeEventListener(CARDS_UPDATED_EVENT, syncCardsNow);
      window.removeEventListener('storage', syncCardsNow);
    };
  }, []);

  const applyCardOverride = (baseCard, defaultScreen = 'deacon_hub') => {
    const ov = (cardsConfig.overrides || {})[baseCard.id] || {};
    return {
      ...baseCard,
      title: ov.title || baseCard.title,
      desc: ov.desc !== undefined ? ov.desc : baseCard.desc,
      icon: ov.icon || baseCard.icon,
      isActive: ov.is_active !== undefined ? ov.is_active : true,
      placementScreen: ov.placement_screen || defaultScreen,
      parentKey: ov.parent_key || null,
      allowedRoles: Array.isArray(ov.allowed_roles) && ov.allowed_roles.length > 0 ? ov.allowed_roles : ['all']
    };
  };

  const allowedNestedCards = useMemo(() => {
    const metaMap = cardsConfig.cardMeta || {};
    return (nestedCardsRows || [])
      .filter(row => row.is_active !== false)
      .map(row => {
        const meta = metaMap[row.id] || {};
        const parentKey = row.parent_id ? `nested:${row.parent_id}` : (meta.parent_key || null);
        const placementScreen = meta.placement_screen || 'admin_hub';
        const allowedRoles = Array.isArray(meta.allowed_roles) && meta.allowed_roles.length > 0 ? meta.allowed_roles : ['all'];
        const targetAction = meta.target_screen && row.target_action === 'info' && !row.description
          ? 'screen'
          : (meta.target_action || row.target_action || 'children');

        return {
          ...row,
          key: `nested:${row.id}`,
          parent_key: parentKey,
          placement_screen: placementScreen,
          allowed_roles: allowedRoles,
          target_action: targetAction,
          target_screen: meta.target_screen || 'schedule'
        };
      })
      .filter(nc => isCardAllowedForRole(nc.allowed_roles, currentUser?.role || 'deacon', currentUser?.role === 'admin'));
  }, [nestedCardsRows, cardsConfig, currentUser?.role]);

  const navigateByTargetScreen = (targetScreen) => {
    if (!targetScreen) return;
    if (['hub', 'schedule', 'agpeya', 'katameros', 'liturgy', 'euchologion', 'rituals', 'visitations'].includes(targetScreen)) {
      setSelectedNestedParentKey(null);
      if (targetScreen === 'liturgy') setSelectedBookKey('mass_basil');
      if (targetScreen === 'euchologion') setSelectedBookKey('euchologion_vespers_matins');
      if (targetScreen === 'rituals') setSelectedBookKey('ritual_funeral');
      setActiveCard(targetScreen);
    }
  };

  const handleOpenNestedCard = (nc) => {
    if (nc.target_action === 'link' && nc.target_url) {
      window.open(nc.target_url, '_blank', 'noopener,noreferrer');
      return;
    }
    if (nc.target_action === 'screen' && nc.target_screen) {
      navigateByTargetScreen(nc.target_screen);
      return;
    }
    if (nc.target_action === 'info') {
      setDynamicEntryForm({ id: null, title: '', entry_date: '', details: '', field_label: '', field_value: '' });
      setActiveDynamicCard(nc);
      return;
    }
    setSelectedNestedParentKey(nc.key);
  };

  const handleSaveDynamicCardEntry = async (e) => {
    e.preventDefault();
    if (!activeDynamicCard || !dynamicEntryForm.title.trim()) return;
    const encodedDetails = JSON.stringify({
      text: (dynamicEntryForm.details || '').trim(),
      field_label: (dynamicEntryForm.field_label || '').trim(),
      field_value: (dynamicEntryForm.field_value || '').trim()
    });

    if (dynamicEntryForm.id) {
      const { data, error } = await supabase
        .from('priest_custom_entries')
        .update({
          title: dynamicEntryForm.title.trim(),
          entry_date: dynamicEntryForm.entry_date || null,
          details: encodedDetails
        })
        .eq('id', dynamicEntryForm.id)
        .select()
        .single();
      if (!error && data) {
        setCustomEntries(prev => prev.map(x => (x.id === data.id ? data : x)));
      }
    } else {
      const { data, error } = await supabase
        .from('priest_custom_entries')
        .insert([{
          card_id: activeDynamicCard.id,
          priest_id: currentUser?.id || null,
          title: dynamicEntryForm.title.trim(),
          entry_date: dynamicEntryForm.entry_date || null,
          details: encodedDetails
        }])
        .select()
        .single();
      if (!error && data) {
        setCustomEntries(prev => [data, ...prev]);
      }
    }
    setDynamicEntryForm({ id: null, title: '', entry_date: '', details: '', field_label: '', field_value: '' });
  };

  const handleDeleteDynamicCardEntry = async (entryId) => {
    if (!confirm('حذف هذا العنصر؟')) return;
    const { error } = await supabase.from('priest_custom_entries').delete().eq('id', entryId);
    if (!error) {
      setCustomEntries(prev => prev.filter(x => x.id !== entryId));
    }
  };

  const renderNestedCardsSection = (screenKey, parentKey = null) => {
    const matching = allowedNestedCards.filter(nc => {
      if (parentKey) return nc.parent_key === parentKey;
      return !nc.parent_key && nc.placement_screen === screenKey;
    });

    if (matching.length === 0) return null;

    return (
      <div className="bg-white/85 p-4 rounded-3xl border border-amber-200 space-y-2.5">
        <div className="flex items-center justify-between">
          <strong className="text-xs md:text-sm font-black text-[#7a1c24]">
            {parentKey ? '🗂️ كروت فرعية متداخلة داخل هذا الكارت' : '✨ كروت إضافية / متداخلة مخصصة لهذه الشاشة'}
          </strong>
          {parentKey && (
            <button
              type="button"
              onClick={() => setSelectedNestedParentKey(null)}
              className="px-3 py-1 bg-gray-100 hover:bg-gray-200 rounded-xl text-xs font-bold cursor-pointer"
            >
              ← رجوع
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {matching.map(nc => {
            const subCount = allowedNestedCards.filter(x => x.parent_key === nc.key).length;
            const entriesCount = customEntries.filter(en => String(en.card_id) === String(nc.id)).length;
            return (
              <button
                key={nc.key}
                type="button"
                onClick={() => handleOpenNestedCard(nc)}
                className="bg-white border-2 border-amber-200 hover:border-[#7a1c24] p-4 rounded-2xl text-right shadow-2xs hover:shadow-md transition flex flex-col justify-between gap-2 cursor-pointer"
              >
                <div className="flex justify-between items-start w-full">
                  <span className="text-2xl">{nc.icon || '🗂️'}</span>
                  <div className="flex gap-1">
                    {nc.badge_text && (
                      <span className="px-2 py-0.5 bg-amber-100 text-amber-950 rounded-full text-[10px] font-black">{nc.badge_text}</span>
                    )}
                    {subCount > 0 && (
                      <span className="px-2 py-0.5 bg-[#f9ecee] text-[#7a1c24] rounded-full text-[10px] font-black">{subCount} فرعي</span>
                    )}
                    {nc.target_action === 'info' && (
                      <span className="px-2 py-0.5 bg-indigo-100 text-indigo-900 rounded-full text-[10px] font-black">{entriesCount} عنصر</span>
                    )}
                  </div>
                </div>
                <div>
                  <strong className="text-sm font-black text-gray-900 block">{nc.title}</strong>
                  {nc.subtitle && <span className="text-[11px] font-bold text-[#7a1c24] block mt-0.5">{nc.subtitle}</span>}
                  {nc.description && <p className="text-xs text-gray-600 mt-1 line-clamp-2">{nc.description}</p>}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const renderDynamicCardModal = () => {
    if (!activeDynamicCard) return null;
    return (
      <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 z-50" dir="rtl">
        <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-2xl p-4 md:p-6 space-y-4 text-xs font-bold max-h-[90dvh] overflow-y-auto">
          <div className="flex items-center justify-between border-b pb-3">
            <div>
              <h3 className="text-sm md:text-base font-black text-[#7a1c24]">
                {activeDynamicCard.icon || '📄'} {activeDynamicCard.title}
              </h3>
              {activeDynamicCard.subtitle && (
                <p className="text-[11px] text-gray-500 mt-0.5">{activeDynamicCard.subtitle}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setActiveDynamicCard(null)}
              className="p-1.5 bg-gray-100 rounded-xl text-gray-600 cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>

          {activeDynamicCard.description && (
            <div className="p-3 bg-[#fbfaf7] border rounded-2xl text-gray-700 whitespace-pre-line">
              {activeDynamicCard.description}
            </div>
          )}

          {canEdit && (
            <form onSubmit={handleSaveDynamicCardEntry} className="bg-amber-50/50 border border-amber-200 p-4 rounded-2xl space-y-2.5">
              <div className="font-black text-[#7a1c24] flex items-center gap-1">
                <Plus size={14} /> {dynamicEntryForm.id ? 'تعديل سجل داخل الشاشة' : 'إضافة سجل / متابعة داخل الشاشة'}
              </div>
              <div className="grid sm:grid-cols-2 gap-2">
                <input
                  required
                  placeholder="العنوان *"
                  className="p-2.5 border rounded-xl bg-white"
                  value={dynamicEntryForm.title}
                  onChange={e => setDynamicEntryForm({ ...dynamicEntryForm, title: e.target.value })}
                />
                <input
                  type="date"
                  className="p-2.5 border rounded-xl bg-white"
                  value={dynamicEntryForm.entry_date}
                  onChange={e => setDynamicEntryForm({ ...dynamicEntryForm, entry_date: e.target.value })}
                />
              </div>
              <div className="grid sm:grid-cols-2 gap-2">
                <input
                  placeholder="اسم حقل إضافي"
                  className="p-2.5 border rounded-xl bg-white"
                  value={dynamicEntryForm.field_label}
                  onChange={e => setDynamicEntryForm({ ...dynamicEntryForm, field_label: e.target.value })}
                />
                <input
                  placeholder="القيمة"
                  className="p-2.5 border rounded-xl bg-white"
                  value={dynamicEntryForm.field_value}
                  onChange={e => setDynamicEntryForm({ ...dynamicEntryForm, field_value: e.target.value })}
                />
              </div>
              <textarea
                rows={2}
                placeholder="التفاصيل..."
                className="w-full p-2.5 border rounded-xl bg-white"
                value={dynamicEntryForm.details}
                onChange={e => setDynamicEntryForm({ ...dynamicEntryForm, details: e.target.value })}
              />
              <div className="flex justify-end gap-2">
                {dynamicEntryForm.id && (
                  <button
                    type="button"
                    onClick={() => setDynamicEntryForm({ id: null, title: '', entry_date: '', details: '', field_label: '', field_value: '' })}
                    className="px-3 py-1.5 border rounded-xl bg-white cursor-pointer"
                  >
                    إلغاء
                  </button>
                )}
                <button type="submit" className="px-4 py-1.5 bg-[#7a1c24] text-white rounded-xl cursor-pointer">
                  {dynamicEntryForm.id ? 'حفظ التعديل' : '+ إضافة'}
                </button>
              </div>
            </form>
          )}

          <div className="space-y-2">
            {customEntries.filter(en => String(en.card_id) === String(activeDynamicCard.id)).map(en => {
              const parsed = parseDynamicEntry(en);
              return (
                <div key={en.id} className="p-3 bg-[#fbfaf7] border rounded-2xl flex justify-between items-start gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <strong className="text-gray-900">{en.title}</strong>
                      {en.entry_date && <span className="text-[11px] text-gray-500">({en.entry_date})</span>}
                      {parsed.field_label && parsed.field_value && (
                        <span className="px-2 py-0.5 bg-indigo-100 text-indigo-900 rounded-lg text-[10px]">
                          {parsed.field_label}: {parsed.field_value}
                        </span>
                      )}
                    </div>
                    {parsed.text && <p className="text-gray-700 whitespace-pre-line font-normal">{parsed.text}</p>}
                  </div>
                  {canEdit && (
                    <div className="flex gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setDynamicEntryForm({
                          id: en.id,
                          title: en.title || '',
                          entry_date: en.entry_date || '',
                          details: parsed.text || '',
                          field_label: parsed.field_label || '',
                          field_value: parsed.field_value || ''
                        })}
                        className="p-1.5 bg-gray-100 rounded-lg text-gray-800 cursor-pointer"
                      >
                        <Edit3 size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteDynamicCardEntry(en.id)}
                        className="p-1.5 bg-red-50 rounded-lg text-red-700 cursor-pointer"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  const openCard = (cardId, label) => {
    setSelectedNestedParentKey(null);
    setActiveCard(cardId);
    if (cardId === 'liturgy') setSelectedBookKey('mass_basil');
    if (cardId === 'euchologion') setSelectedBookKey('euchologion_vespers_matins');
    if (cardId === 'rituals') setSelectedBookKey('ritual_funeral');
    if (currentUser) {
      logActivity({
        user: currentUser,
        actionType: 'تصفح_شاشة_الشمامسة',
        targetTable: 'deacon_schedules',
        description: `فتح ${currentUser.full_name} قسم (${label})`
      });
    }
  };

  useEffect(() => {
    const found = katKind === 'daily'
      ? katamerosAll.find(k => k.coptic_month === selectedCopticMonth && Number(k.coptic_day) === Number(selectedCopticDay))
      : specialRows.find(r => r.id === selSpecialId);
    if (found) {
      setKatForm({
        day_title: found.day_title || '', vespers_gospel: found.vespers_gospel || '',
        matins_gospel: found.matins_gospel || '', pauline: found.pauline || '',
        catholic: found.catholic || '', praxis: found.praxis || '',
        synaxarium: found.synaxarium || '', liturgy_psalm_gospel: found.liturgy_psalm_gospel || ''
      });
    } else {
      setKatForm({
        day_title: '', vespers_gospel: '', matins_gospel: '', pauline: '',
        catholic: '', praxis: '', synaxarium: '', liturgy_psalm_gospel: ''
      });
    }
  }, [selectedCopticMonth, selectedCopticDay, katamerosAll, katKind, selSpecialId, specialRows]);

  useEffect(() => {
    const found = liturgyBooks.find(b => b.book_key === selectedBookKey);
    setBookText(found?.sections_text || '');
  }, [selectedBookKey, liturgyBooks]);

  const effectiveBooks = useMemo(() => {
    const map = new Map();
    DEFAULT_LITURGY_BOOKS.forEach(b => map.set(b.key, { key: b.key, title: b.title, category: b.category, isDefault: true }));
    liturgyBooks.forEach(r => {
      if (r.category === '__hidden__') { map.delete(r.book_key); return; }
      const prev = map.get(r.book_key);
      map.set(r.book_key, {
        key: r.book_key,
        title: r.book_title || prev?.title || r.book_key,
        category: prev?.category || r.category,
        isDefault: Boolean(prev)
      });
    });
    return Array.from(map.values());
  }, [liturgyBooks]);

  useEffect(() => {
    const cat = activeCard === 'liturgy' ? 'القداس الإلهي' : activeCard === 'euchologion' ? 'كتاب الخولاجي' : activeCard === 'rituals' ? 'الطقوس الكنسية' : null;
    if (!cat) return;
    const inCat = effectiveBooks.filter(b => b.category === cat);
    if (inCat.length > 0 && !inCat.some(b => b.key === selectedBookKey)) setSelectedBookKey(inCat[0].key);
  }, [activeCard, effectiveBooks, selectedBookKey]);

  const upsertBookRow = async (row) => {
    const { data, error } = await supabase.from('liturgy_books').upsert({ ...row, updated_at: new Date().toISOString() }, { onConflict: 'book_key' }).select().single();
    if (error) { alert('خطأ: ' + error.message); return null; }
    setLiturgyBooks(prev => [...prev.filter(b => b.book_key !== row.book_key), data]);
    return data;
  };

  const handleAddBook = async (category) => {
    const title = newBookTitle.trim();
    if (!title || !canEdit) return;
    const key = `custom_${Date.now()}`;
    const saved = await upsertBookRow({ book_key: key, book_title: title, category, sections_text: '' });
    if (saved) {
      setSelectedBookKey(key);
      setNewBookTitle('');
      setAddingBook(false);
      logActivity({ user: currentUser, actionType: 'إضافة_كتاب_طقسي', targetTable: 'liturgy_books', description: `أضاف (${title}) في ${category}` });
    }
  };

  const handleRenameBook = async (meta) => {
    if (!canEdit || !meta) return;
    const title = window.prompt('الاسم الجديد:', meta.title);
    if (!title || !title.trim() || title.trim() === meta.title) return;
    const existing = liturgyBooks.find(b => b.book_key === meta.key);
    await upsertBookRow({ book_key: meta.key, book_title: title.trim(), category: existing?.category || meta.category, sections_text: existing?.sections_text || '' });
  };

  const handleDeleteBook = async (meta, siblings) => {
    if (!canEdit || !meta) return;
    if (!window.confirm(`مسح "${meta.title}" بكل نصوصه؟`)) return;
    if (meta.isDefault) {
      // كتاب أساسي: بنخفيه (مع الاحتفاظ بنصه في الداتابيز)
      const existing = liturgyBooks.find(b => b.book_key === meta.key);
      const ok = await upsertBookRow({ book_key: meta.key, book_title: meta.title, category: '__hidden__', sections_text: existing?.sections_text || '' });
      if (!ok) return;
    } else {
      const { data: gone, error } = await supabase.from('liturgy_books').delete().eq('book_key', meta.key).select('book_key');
      if (error) return alert('تعذر المسح: ' + error.message);
      if (!gone || gone.length === 0) return alert('ماتمسحش: مفيش صلاحية حذف على جدول liturgy_books.');
      setLiturgyBooks(prev => prev.filter(b => b.book_key !== meta.key));
    }
    const next = siblings.find(b => b.key !== meta.key);
    setSelectedBookKey(next?.key || '');
    logActivity({ user: currentUser, actionType: 'مسح_كتاب_طقسي', targetTable: 'liturgy_books', description: `مسح (${meta.title})` });
  };

  const handleSaveBook = async (e) => {
    e.preventDefault();
    if (!canEdit) return;
    setSavingBook(true);
    try {
      const meta = effectiveBooks.find(b => b.key === selectedBookKey);
      const payload = {
        book_key: selectedBookKey,
        book_title: meta?.title || selectedBookKey,
        category: meta?.category || 'طقوس',
        sections_text: bookText,
        updated_at: new Date().toISOString()
      };
      const { data, error } = await supabase
        .from('liturgy_books')
        .upsert(payload, { onConflict: 'book_key' })
        .select().single();
      if (error) return alert('خطأ: ' + error.message);
      setLiturgyBooks(prev => [...prev.filter(b => b.book_key !== selectedBookKey), data]);
      logActivity({
        user: currentUser,
        actionType: 'تحديث_كتاب_طقسي',
        targetTable: 'liturgy_books',
        description: `حدّث نصوص (${meta?.title})`
      });
      alert('تم الحفظ في الداتابيز بنجاح ✅');
    } finally {
      setSavingBook(false);
    }
  };

  const handleSaveKatameros = async (e) => {
    e.preventDefault();
    if (!canEdit) return;
    setSavingKat(true);
    try {
      if (katKind !== 'daily') {
        if (!selSpecialId) return alert('اختر أو أضف عنصرًا أولًا.');
        const { data, error } = await supabase.from('katameros_special').update({ ...katForm, updated_at: new Date().toISOString() }).eq('id', selSpecialId).select().single();
        if (error) return alert('خطأ: ' + error.message);
        setSpecialRows(prev => prev.map(r => (r.id === selSpecialId ? data : r)));
        return alert('تم الحفظ ✅');
      }
      const payload = {
        coptic_month: selectedCopticMonth,
        coptic_day: Number(selectedCopticDay),
        ...katForm,
        updated_at: new Date().toISOString()
      };
      const { data, error } = await supabase
        .from('katameros_readings')
        .upsert(payload, { onConflict: 'coptic_month,coptic_day' })
        .select().single();
      if (error) return alert('خطأ: ' + error.message);
      setKatamerosAll(prev => [...prev.filter(x => !(x.coptic_month === selectedCopticMonth && Number(x.coptic_day) === Number(selectedCopticDay))), data]);
      logActivity({
        user: currentUser,
        actionType: 'تحديث_قطمارس',
        targetTable: 'katameros_readings',
        description: `حدّث قراءات القطمارس ليوم (${selectedCopticDay} ${selectedCopticMonth})`
      });
      alert(`تم حفظ قراءات (${selectedCopticDay} ${selectedCopticMonth}) بنجاح ✅`);
    } finally {
      setSavingKat(false);
    }
  };

  const kindRows = specialRows.filter(r => r.kind === katKind);
  useEffect(() => {
    if (katKind !== 'daily' && !selSpecialId && kindRows.length > 0) setSelSpecialId(kindRows[0].id);
  }, [katKind, selSpecialId, specialRows]);
  const addSpecial = async () => {
    if (!canEdit) return;
    const title = window.prompt('اسم العنصر (مثال: أحد التناصير / عيد الغطاس / الجمعة العظيمة):');
    if (!title || !title.trim()) return;
    const { data, error } = await supabase.from('katameros_special').insert([{ kind: katKind, title: title.trim(), sort_order: kindRows.length }]).select().single();
    if (error) return alert('خطأ: ' + error.message + '\n(شغّل katameros_special.sql في Supabase)');
    setSpecialRows(prev => [...prev, data]);
    setSelSpecialId(data.id);
  };
  const seedDraft = async () => {
    if (!canEdit) return;
    const titles = (KAT_DRAFT_TITLES[katKind] || []).filter(t => !kindRows.some(r => r.title === t));
    if (titles.length === 0) return alert('المسودة كلها موجودة بالفعل.');
    const rows = titles.map((title, i) => ({ kind: katKind, title, sort_order: kindRows.length + i, sections: sectionsFor(katKind, title) }));
    let { data, error } = await supabase.from('katameros_special').insert(rows).select();
    if (error && /sections/.test(error.message || '')) {
      alert('عمود الساعات مش موجود في الداتابيز — شغّل katameros_sections.sql في Supabase. هتتحمّل العناوين من غير الساعات دلوقتي.');
      ({ data, error } = await supabase.from('katameros_special').insert(rows.map(({ sections, ...r }) => r)).select());
    }
    if (error) return alert('خطأ: ' + error.message + '\n(شغّل katameros_special.sql في Supabase)');
    setSpecialRows(prev => [...prev, ...(data || [])]);
  };
  const curRow = specialRows.find(r => r.id === selSpecialId) || null;
  const curSections = Array.isArray(curRow?.sections) ? curRow.sections : [];
  const persistSections = async (next) => {
    if (!canEdit || !curRow) return false;
    const { data, error } = await supabase.from('katameros_special').update({ sections: next, updated_at: new Date().toISOString() }).eq('id', curRow.id).select().single();
    if (error) { alert('خطأ: ' + error.message + '\n(شغّل katameros_sections.sql في Supabase)'); return false; }
    setSpecialRows(prev => prev.map(r => (r.id === curRow.id ? data : r)));
    return true;
  };
  const moveSection = async (i, d) => { const a = [...curSections]; const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; await persistSections(a); };
  const removeSection = async (id) => { if (window.confirm('مسح الساعة/الموعد ده؟')) await persistSections(curSections.filter(x => x.id !== id)); };
  const saveSecEdit = async () => {
    if (!secEdit.title.trim()) return alert('اكتب العنوان.');
    const next = curSections.some(x => x.id === secEdit.id) ? curSections.map(x => (x.id === secEdit.id ? secEdit : x)) : [...curSections, secEdit];
    if (await persistSections(next)) setSecEdit(null);
  };
  const isDraftRow = (r) => KAT_FIELDS.every(f => isEmptyRich(r[f.key])) && (Array.isArray(r.sections) ? r.sections : []).every(x => isEmptyRich(x.body));
  const todayToken = katKind === 'holyweek' ? holyWeekTodayToken(todayISO) : null;
  const renameSpecial = async (r) => {
    const title = window.prompt('الاسم الجديد:', r.title);
    if (!title || !title.trim()) return;
    const { data, error } = await supabase.from('katameros_special').update({ title: title.trim() }).eq('id', r.id).select().single();
    if (error) return alert('خطأ: ' + error.message);
    setSpecialRows(prev => prev.map(x => (x.id === r.id ? data : x)));
  };
  const deleteSpecial = async (r) => {
    if (!window.confirm(`مسح "${r.title}" بقراءاته؟`)) return;
    const { error } = await supabase.from('katameros_special').delete().eq('id', r.id);
    if (error) return alert('خطأ: ' + error.message);
    setSpecialRows(prev => prev.filter(x => x.id !== r.id));
    if (selSpecialId === r.id) setSelSpecialId(null);
  };

  const handleDateChange = (iso) => {
    setForm({ ...form, service_date: iso, coptic_date: copticText(iso) });
  };

  const handleSaveSchedule = async (e) => {
    e.preventDefault();
    if (!canEdit) return;
    const payload = { ...form, coptic_date: copticText(form.coptic_date) || copticText(form.service_date) };
    if (editingId) {
      const { id, created_at, ...clean } = payload;
      const { data, error } = await supabase.from('deacon_schedules').update(clean).eq('id', editingId).select().single();
      if (!error && data) {
        setSchedules(schedules.map(s => (s.id === editingId ? data : s)));
        logActivity({ user: currentUser, actionType: 'تعديل_توزيع_شماس', targetTable: 'deacon_schedules', targetId: data.id, description: `عدل توزيع شماس ليوم ${data.service_date}` });
        setEditingId(null); setForm(emptyForm);
      }
    } else {
      const { data, error } = await supabase.from('deacon_schedules').insert([payload]).select().single();
      if (!error && data) {
        setSchedules([...schedules, data]);
        logActivity({ user: currentUser, actionType: 'إضافة_توزيع_شماس', targetTable: 'deacon_schedules', targetId: data.id, description: `أضاف توزيع شماس (${data.event_title}) ليوم ${data.service_date}` });
        setForm(emptyForm);
      }
    }
  };

  const handleDeleteSchedule = async (id) => {
    if (!canEdit) return;
    const { error } = await supabase.from('deacon_schedules').delete().eq('id', id);
    if (!error) {
      setSchedules(schedules.filter(s => s.id !== id));
      logActivity({ user: currentUser, actionType: 'حذف_توزيع_شماس', targetTable: 'deacon_schedules', targetId: id, description: 'حذف توزيع شماس' });
    }
  };

  const handleAddVisitation = async (e) => {
    e.preventDefault();
    if (!canEdit) return;
    const { data, error } = await supabase
      .from('church_visitations')
      .insert([{ category: 'افتقاد شمامسة', ...visitForm, visitor_id: currentUser?.id }])
      .select().single();
    if (!error && data) {
      setVisitations([data, ...visitations]);
      setVisitForm({ target_user_id: '', target_name: '', visit_date: todayISO, visit_method: 'زيارة منزلية', visit_status: 'تمت الزيارة', notes: '' });
    }
  };

  const handleDeleteVisitation = async (id) => {
    if (!canEdit) return;
    const { error } = await supabase.from('church_visitations').delete().eq('id', id);
    if (!error) setVisitations(visitations.filter(v => v.id !== id));
  };

  const displayedSchedules = canEdit ? schedules : schedules.filter(s => s.deacon_id === currentUser?.id);
  const schedStats = {
    today: displayedSchedules.filter(x => x.service_date === todayISO).length,
    upcoming: displayedSchedules.filter(x => x.service_date >= todayISO).length,
    past: displayedSchedules.filter(x => x.service_date < todayISO).length
  };
  const filteredSchedules = displayedSchedules
    .filter(x => {
      if (schedFilter === 'upcoming' && !(x.service_date >= todayISO)) return false;
      if (schedFilter === 'past' && !(x.service_date < todayISO)) return false;
      if (schedFilter === 'today' && x.service_date !== todayISO) return false;
      if (schedDeacon && x.deacon_id !== schedDeacon) return false;
      const q = schedSearch.trim();
      if (q) {
        const name = deacons.find(d => d.id === x.deacon_id)?.full_name || '';
        const hay = [name, x.event_title, x.service_role, x.prayer_hour, x.reading_reference].join(' ');
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => (schedFilter === 'past' ? String(b.service_date).localeCompare(String(a.service_date)) : String(a.service_date).localeCompare(String(b.service_date))));
  const filteredVisitations = visitations.filter(v => !visitSearch.trim() || [v.target_name, v.notes, v.visit_method].join(' ').includes(visitSearch.trim()));
  const maxDaysInMonth = selectedCopticMonth === 'النسيء' ? 6 : 30;
  const savedDaysInSelectedMonth = new Set(
    katamerosAll.filter(k => k.coptic_month === selectedCopticMonth).map(k => Number(k.coptic_day))
  );

  const renderTopBar = (title) => (
    <div className="app-hero bg-linear-to-r from-[#5c1319] to-[#7a1c24] text-white p-3.5 md:p-4 rounded-2xl shadow flex flex-wrap justify-between items-center gap-2">
      <div className="flex items-center gap-2.5 flex-wrap">
        <button
          type="button"
          onClick={() => { setSelectedNestedParentKey(null); setActiveCard('hub'); }}
          className="px-3.5 py-2 bg-white/15 hover:bg-white/25 text-white rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowRight size={15} /> رجوع
        </button>
        <h2 className="text-sm md:text-lg font-black text-amber-200">{title}</h2>
      </div>
      {!canEdit && (
        <span className="px-3 py-1 bg-white/15 text-white rounded-full text-[11px] font-bold">
          👁️ عرض وقراءة فقط
        </span>
      )}
    </div>
  );

  if (activeCard === 'hub') {
    const rawCards = [
      { id: 'schedule', icon: '📅', title: 'جدول التوزيع والخدمات', desc: canEdit ? 'توزيع الشمامسة على المذبح والقراءات' : 'عرض مواعيد خدمتك وتوزيعك (قراءة فقط)', count: `${displayedSchedules.length} ميعاد`, color: 'border-red-200 bg-white' },
      { id: 'agpeya', icon: '🙏', title: 'الأجبية المقدسة', desc: 'صلوات السواعي السبع وصلاة الستار والمقدمة', count: 'قراءة', color: 'border-blue-200 bg-white' },
      { id: 'katameros', icon: '📖', title: 'القطمارس السنوي', desc: 'قراءات الـ 13 شهر قبطي والسنكسار والإنجيل', count: copticText(todayISO), color: 'border-amber-300 bg-white' },
      { id: 'liturgy', icon: '⛪', title: 'القداس الإلهي', desc: 'محتوى القداس الباسيلي والغريغوري والكيرلسي والقراءات', count: 'القداس', color: 'border-emerald-200 bg-white' },
      { id: 'euchologion', icon: '📘', title: 'كتاب الخولاجي', desc: 'رفع البخور والتحاليل والأواشي والقداسات والصلح والمجمع والطراحيم والبركات', count: 'الخولاجي', color: 'border-sky-200 bg-white' },
      { id: 'rituals', icon: '🕯️', title: 'الطقوس الكنسية الخاصة', desc: 'الطقس الحزايني، طقس صلوات اللقان، صلاة الثالث، والمعمودية', count: 'الطقوس', color: 'border-purple-200 bg-white' }
    ];
    if (canEdit) {
      rawCards.push({ id: 'visitations', icon: '🕊️', title: 'افتقاد الشمامسة', desc: 'متابعة وافتقاد الشمامسة', count: `${visitations.length}`, color: 'border-amber-200 bg-white' });
    }

    const effectiveCards = rawCards
      .map(c => applyCardOverride(c, 'deacon_hub'))
      .filter(c => {
        if (!c.isActive) return false;
        if (c.parentKey) return false;
        if (c.placementScreen && c.placementScreen !== 'deacon_hub') return false;
        return isCardAllowedForRole(c.allowedRoles, currentUser?.role || 'deacon', currentUser?.role === 'admin');
      });

    return (
      <div className="space-y-4 text-xs md:text-sm" dir="rtl">
        <div className="app-hero bg-linear-to-r from-[#5c1319] to-[#7a1c24] text-white p-4 md:p-6 rounded-3xl shadow flex flex-wrap justify-between items-center gap-3">
          <div>
            <h2 className="text-xl font-black text-amber-200">🕯️ خورس الشمامسة والكتب الطقسية</h2>
            <p className="text-xs md:text-sm text-white/85 mt-1">
              اليوم القبطي: <strong>{copticText(todayISO)}</strong> {!canEdit && '• وضع القراءة والمتابعة فقط'}
            </p>
          </div>
        </div>

        {(() => {
          const kat = katamerosAll.find(k => k.coptic_month === todayCoptic.monthName && Number(k.coptic_day) === Number(todayCoptic.day));
          const todays = displayedSchedules.filter(x => x.service_date === todayISO);
          const nextOnes = displayedSchedules.filter(x => x.service_date > todayISO).sort((a, b) => String(a.service_date).localeCompare(String(b.service_date))).slice(0, 2);
          const rows = kat ? [
            ['🕯️ إنجيل عشية', kat.vespers_gospel], ['🌅 إنجيل باكر', kat.matins_gospel], ['📜 البولس', kat.pauline],
            ['📜 الكاثوليكون', kat.catholic], ['📜 الإبركسيس', kat.praxis], ['✝ المزمور وإنجيل القداس', kat.liturgy_psalm_gospel]
          ].filter(r => r[1]) : [];
          return (
            <div className="grid md:grid-cols-2 gap-3">
              <div className="bg-white border-2 border-amber-200 rounded-3xl p-3.5 md:p-4 space-y-2 shadow-sm">
                <div className="flex justify-between items-center gap-2">
                  <h3 className="text-sm font-black text-[#7a1c24]">📖 قراءات النهارده</h3>
                  <button type="button" onClick={() => { setSelectedCopticMonth(todayCoptic.monthName); setSelectedCopticDay(todayCoptic.day); openCard('katameros', 'القطمارس السنوي'); }} className="px-3 py-1.5 bg-amber-50 border border-amber-200 rounded-full text-[11px] font-black text-amber-900 cursor-pointer">فتح القطمارس</button>
                </div>
                <div className="text-[11px] text-gray-500 font-bold">{todayCoptic.day} {todayCoptic.monthName}{kat?.day_title ? ` • ${kat.day_title}` : ''}</div>
                {rows.length === 0 ? (
                  <p className="text-gray-500 text-xs font-bold">لسه قراءات اليوم ده مش متسجلة في القطمارس{canEdit ? ' — ضيفها من كارت القطمارس.' : '.'}</p>
                ) : rows.map(([t, v]) => (
                  <div key={t} className="flex justify-between gap-3 text-xs border-b border-dashed border-gray-200 pb-1">
                    <span className="font-black text-gray-700 shrink-0">{t}</span>
                    <span className="text-gray-600 text-left line-clamp-2">{v}</span>
                  </div>
                ))}
              </div>
              <div className="bg-white border-2 border-red-100 rounded-3xl p-3.5 md:p-4 space-y-2 shadow-sm">
                <div className="flex justify-between items-center gap-2">
                  <h3 className="text-sm font-black text-[#7a1c24]">{canEdit ? '📅 توزيع النهارده' : '📅 خدمتك النهارده'}</h3>
                  <button type="button" onClick={() => openCard('schedule', 'جدول التوزيع والخدمات')} className="px-3 py-1.5 bg-red-50 border border-red-100 rounded-full text-[11px] font-black text-[#7a1c24] cursor-pointer">الجدول كله</button>
                </div>
                {todays.length === 0 ? <p className="text-gray-500 text-xs font-bold">مفيش توزيع النهارده.</p> : todays.map(t => (
                  <div key={t.id} className="text-xs bg-[#f9ecee] rounded-xl p-2.5 space-y-0.5">
                    <div className="font-black text-gray-900">{deacons.find(d => d.id === t.deacon_id)?.full_name || 'شماس'} <span className="text-[#7a1c24]">• {t.service_role}</span></div>
                    <div className="text-gray-600">⛪ {t.event_title} • ⏰ {t.service_time} • {t.prayer_hour}</div>
                    {t.reading_reference && <div className="text-amber-900 font-bold">📖 {t.reading_reference}</div>}
                  </div>
                ))}
                {nextOnes.length > 0 && (
                  <div className="pt-1 space-y-1">
                    <div className="text-[11px] font-black text-gray-500">الجاي:</div>
                    {nextOnes.map(t => <div key={t.id} className="text-[11px] text-gray-600">📅 {t.service_date} • {t.event_title}{canEdit ? ` • ${deacons.find(d => d.id === t.deacon_id)?.full_name || ''}` : ''}</div>)}
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {effectiveCards.map(c => (
            <button
              key={c.id}
              type="button"
              onClick={() => openCard(c.id, c.title)}
              className={`bg-white border-2 border-[#e6dccb] p-3.5 md:p-5 rounded-3xl text-right shadow-sm hover:shadow-md hover:border-[#7a1c24] transition flex flex-col justify-between gap-3 cursor-pointer`}
            >
              <div className="flex justify-between items-start w-full">
                <span className="icon-tile w-14 h-14 rounded-2xl bg-[#f6efe4] text-[#7a1c24] border border-[#eadfcb] flex items-center justify-center text-3xl"><SmartIcon icon={c.icon} size={28} /></span>
                <span className="px-3 py-1 bg-[#f9ecee] text-[#7a1c24] rounded-full text-xs font-black">{c.count}</span>
              </div>
              <div>
                <h3 className="text-lg font-black text-gray-900">{c.title}</h3>
                <p className="text-xs text-gray-600 mt-1">{c.desc}</p>
              </div>
            </button>
          ))}
        </div>

        {renderNestedCardsSection('deacon_hub', selectedNestedParentKey)}
        {renderDynamicCardModal()}
      </div>
    );
  }

  if (activeCard === 'agpeya') {
    return (
      <div className="space-y-4 text-xs" dir="rtl">
        {renderTopBar('🙏 الأجبية المقدسة')}
        {renderNestedCardsSection('agpeya', selectedNestedParentKey)}
        <AgpeyaPanel canEdit={canEdit} />
        {renderDynamicCardModal()}
      </div>
    );
  }

  if (activeCard === 'liturgy' || activeCard === 'euchologion' || activeCard === 'rituals') {
    const targetCategory =
      activeCard === 'liturgy'
        ? 'القداس الإلهي'
        : activeCard === 'euchologion'
          ? 'كتاب الخولاجي'
          : 'الطقوس الكنسية';
    const goToBook = (bookKey, cardId) => {
      const meta = effectiveBooks.find(b => b.key === bookKey);
      if (!meta) return;
      setActiveCard(meta.category === 'القداس الإلهي' ? 'liturgy' : meta.category === 'كتاب الخولاجي' ? 'euchologion' : 'rituals');
      setSelectedBookKey(bookKey);
      setOpenCardHint({ book: bookKey, card: cardId });
    };
    const filteredBooks = effectiveBooks.filter(b => b.category === targetCategory);
    const activeBookMeta = filteredBooks.find(b => b.key === selectedBookKey) || filteredBooks[0];

    const topBarTitle =
      activeCard === 'liturgy'
        ? '⛪ القداس الإلهي بمحتواه وقراءاته'
        : activeCard === 'euchologion'
          ? '📘 كتاب الخولاجي (ترتيب الصلوات والأواشي والقداسات والصلح والمجمع والتراحيم والبركات)'
          : '🕯️ الطقوس الكنسية (الحزايني، اللقان، الثالث، المعمودية)';

    return (
      <div className="space-y-4 text-xs md:text-sm" dir="rtl">
        {renderTopBar(topBarTitle)}
        {renderNestedCardsSection(activeCard, selectedNestedParentKey)}

        <div className="bg-white p-4 rounded-3xl border shadow-sm space-y-3">
          <div className="flex flex-wrap justify-between items-center gap-2">
            <div className="flex flex-wrap gap-2">
              {filteredBooks.map(b => (
                <button
                  key={b.key}
                  type="button"
                  onClick={() => setSelectedBookKey(b.key)}
                  className={`px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer ${selectedBookKey === b.key ? 'bg-[#7a1c24] text-white border-[#7a1c24]' : 'bg-gray-50 hover:bg-gray-100 text-gray-800'}`}
                >
                  {b.title}
                </button>
              ))}
              {canEdit && !addingBook && (
                <button type="button" onClick={() => setAddingBook(true)} className="px-3.5 py-2 rounded-xl border border-dashed border-emerald-500 text-emerald-800 bg-emerald-50 text-xs font-black cursor-pointer">+ إضافة</button>
              )}
              {canEdit && addingBook && (
                <div className="flex items-center gap-1.5">
                  <input
                    autoFocus
                    value={newBookTitle}
                    onChange={e => setNewBookTitle(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAddBook(targetCategory); } if (e.key === 'Escape') { setAddingBook(false); setNewBookTitle(''); } }}
                    placeholder="اسم الجديد... مثال: صلاة الطشت"
                    className="p-2 border rounded-xl text-xs bg-white w-52"
                  />
                  <button type="button" onClick={() => handleAddBook(targetCategory)} className="px-3 py-2 bg-emerald-700 text-white rounded-xl text-xs font-black cursor-pointer">حفظ</button>
                  <button type="button" onClick={() => { setAddingBook(false); setNewBookTitle(''); }} className="px-3 py-2 bg-gray-100 rounded-xl text-xs font-bold cursor-pointer">إلغاء</button>
                </div>
              )}
            </div>

            {canEdit && (
              <label className="px-3 py-2 bg-indigo-50 text-indigo-900 border border-indigo-200 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer">
                <Upload size={14} /> استيراد JSON كتب
                <input
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const list = JSON.parse(await file.text());
                      if (!Array.isArray(list) || list.length === 0) return alert('ملف غير صالح');
                      const { error } = await supabase.from('liturgy_books').upsert(list, { onConflict: 'book_key' });
                      if (error) return alert('خطأ: ' + error.message);
                      await loadDeaconData();
                      alert(`تم استيراد ${list.length} كتاب طقسي بنجاح ✅`);
                    } catch {
                      alert('تأكد من صيغة JSON');
                    } finally {
                      e.target.value = '';
                    }
                  }}
                />
              </label>
            )}
          </div>
        </div>

        {activeBookMeta && (
          <>
            {canEdit && (
              <div className="flex flex-wrap items-center justify-end gap-2">
                <button type="button" onClick={() => handleRenameBook(activeBookMeta)} className="px-3 py-2 bg-amber-50 text-amber-950 border border-amber-200 rounded-xl text-xs font-black cursor-pointer">✏️ تغيير اسم "{activeBookMeta.title}"</button>
                <button type="button" onClick={() => handleDeleteBook(activeBookMeta, filteredBooks)} className="px-3 py-2 bg-red-50 text-red-700 border border-red-200 rounded-xl text-xs font-black cursor-pointer">🗑️ مسح</button>
              </div>
            )}
            <CardsBoard
              key={activeBookMeta.key}
              store={liturgyStore}
              groupKey={activeBookMeta.key}
              groupTitle={activeBookMeta.title}
              refGroups={effectiveBooks.map(b => ({ key: b.key, title: b.title }))}
              legacyFor={(k) => skeletonFor(k)}
              initialOpenCard={openCardHint?.book === activeBookMeta.key ? openCardHint.card : null}
              onGoGroup={goToBook}
              canEdit={canEdit}
              legacyCards={(() => { const l = splitCards(bookText, activeBookMeta.title, activeCard === 'liturgy' ? '⛪' : activeCard === 'euchologion' ? '📘' : '🕯️', 'b'); return l.length ? l : skeletonFor(activeBookMeta.key); })()}
            />
          </>
        )}

        {renderDynamicCardModal()}
      </div>
    );
  }

  if (activeCard === 'katameros') {
    return (
      <div className="space-y-4 text-xs" dir="rtl">
        {renderTopBar('📖 القطمارس السنوي (الـ 13 شهر قبطي)')}
        {renderNestedCardsSection('katameros', selectedNestedParentKey)}

        <div className="bg-white p-4 rounded-3xl border shadow-sm space-y-3">
          <div className="flex flex-wrap justify-between items-center gap-2">
            <strong className="text-sm text-[#7a1c24]">{katKind === 'daily' ? 'اختر الشهر القبطي واليوم لفتح القراءات:' : 'اختر من القائمة لفتح القراءات:'}</strong>
            <div className="flex flex-wrap gap-2">
              {canEdit && (
                <label className="px-3 py-1.5 bg-indigo-50 text-indigo-900 border border-indigo-200 rounded-xl font-bold cursor-pointer">
                  📥 استيراد JSON القطمارس
                  <input
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      try {
                        const list = JSON.parse(await file.text());
                        if (!Array.isArray(list) || list.length === 0) return alert('ملف غير صالح');
                        const { error } = await supabase.from('katameros_readings').upsert(list, { onConflict: 'coptic_month,coptic_day' });
                        if (error) return alert('خطأ: ' + error.message);
                        await loadDeaconData();
                        alert(`تم استيراد ${list.length} يوم قطمارس بنجاح ✅`);
                      } catch {
                        alert('تأكد من صيغة ملف JSON');
                      } finally {
                        e.target.value = '';
                      }
                    }}
                  />
                </label>
              )}
              <button
                type="button"
                onClick={() => { setSelectedCopticMonth(todayCoptic.monthName); setSelectedCopticDay(todayCoptic.day); }}
                className="px-3 py-1.5 bg-amber-100 text-amber-950 rounded-xl font-black cursor-pointer"
              >
                فتح قراءات اليوم ({todayCoptic.day} {todayCoptic.monthName})
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {KAT_KINDS.map(k => (
              <button key={k.key} type="button" onClick={() => { setKatKind(k.key); setSelSpecialId(specialRows.find(r => r.kind === k.key)?.id || null); }}
                className={`p-2.5 rounded-2xl border-2 text-right cursor-pointer transition ${katKind === k.key ? 'text-white border-[#7a1c24] shadow' : 'bg-white border-gray-200 hover:bg-[#f9ecee]'}`}
                style={katKind === k.key ? { background: 'var(--ui-sel-bg, linear-gradient(to left,#7a1c24,#a8404b))' } : undefined}>
                <span className="text-xl">{k.icon}</span>
                <span className="block text-[11px] font-black leading-tight mt-1">{k.label}</span>
              </button>
            ))}
          </div>
          {katKind !== detectKatKind(todayISO) && detectKatKind(todayISO) !== 'daily' && (
            <button type="button" onClick={() => { setKatKind(detectKatKind(todayISO)); setSelSpecialId(null); }} className="px-3 py-1.5 bg-amber-100 text-amber-950 rounded-xl font-black text-[11px] cursor-pointer">
              النهارده: {KAT_KINDS.find(k => k.key === detectKatKind(todayISO))?.label} — افتحه
            </button>
          )}

          {katKind !== 'daily' && (
            <div className="space-y-2">
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                {kindRows.map(r => {
                  const isToday = todayToken && r.title.includes(todayToken);
                  const draft = isDraftRow(r);
                  const sel = selSpecialId === r.id;
                  return (
                    <button key={r.id} type="button" onClick={() => setSelSpecialId(r.id)}
                      className={`relative text-right bg-white rounded-3xl border-2 shadow-sm hover:shadow-xl hover:-translate-y-1 transition overflow-hidden cursor-pointer ${sel ? 'border-[#7a1c24]' : 'border-gray-200'}`}>
                      <div className="h-2" style={{ background: isToday ? 'linear-gradient(to left,#a87b1f,#d4a63a)' : 'var(--ui-sel-bg, linear-gradient(to left,#7a1c24,#a8404b))' }} />
                      <div className="p-3.5 space-y-2">
                        <span style={{ background: 'var(--ui-icon-bg, linear-gradient(135deg,#f0cf7a,#c8962e))', color: 'var(--ui-icon-fg, #4a0e13)', borderRadius: 'var(--ui-icon-radius, 0.75rem)', border: 'var(--ui-icon-border, none)', boxShadow: 'var(--ui-icon-shadow, none)' }} className="w-11 h-11 rounded-2xl flex items-center justify-center text-xl shadow">{KAT_KINDS.find(k => k.key === katKind)?.icon}</span>
                        <strong className="block text-sm text-gray-900 leading-tight">{r.title}</strong>
                        <div className="flex flex-wrap gap-1">
                          {isToday && <span className="px-2 py-0.5 rounded-lg text-[10px] font-black bg-amber-300 text-[#4a0e13]">📖 يُقرأ اليوم</span>}
                          {draft ? <span className="px-2 py-0.5 rounded-lg text-[10px] font-black bg-orange-100 text-orange-800">مسودة للمراجعة</span> : <span className="px-2 py-0.5 rounded-lg text-[10px] font-black bg-emerald-100 text-emerald-800">فيه قراءات</span>}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
              {canEdit && (
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={addSpecial} className="px-3.5 py-2 rounded-xl border border-dashed border-emerald-500 text-emerald-800 bg-emerald-50 text-xs font-black cursor-pointer">+ إضافة عنصر</button>
                  {(KAT_DRAFT_TITLES[katKind] || []).length > 0 && <button type="button" onClick={seedDraft} className="px-3.5 py-2 rounded-xl border border-[#e8c9cd] text-[#7a1c24] bg-[#f9ecee] text-xs font-black cursor-pointer">📥 تحميل مسودة العناوين</button>}
                </div>
              )}
              {kindRows.length === 0 && <p className="text-gray-500 font-bold">{canEdit ? 'لا توجد عناصر بعد — اضغط "+ إضافة".' : 'لم يُضف محتوى لهذا النوع بعد.'}</p>}
              {canEdit && selSpecialId && (() => { const r = kindRows.find(x => x.id === selSpecialId); return r ? (
                <div className="flex gap-2"><button type="button" onClick={() => renameSpecial(r)} className="px-3 py-1.5 bg-amber-50 border border-amber-200 rounded-xl font-black cursor-pointer">✏️ تغيير الاسم</button><button type="button" onClick={() => deleteSpecial(r)} className="px-3 py-1.5 bg-red-50 text-red-700 border border-red-200 rounded-xl font-black cursor-pointer">🗑️ مسح</button></div>) : null; })()}
            </div>
          )}

          {katKind === 'daily' && <div className="flex flex-wrap gap-1.5">
            {COPTIC_MONTHS.map(m => (
              <button
                key={m}
                type="button"
                onClick={() => { setSelectedCopticMonth(m); if (m === 'النسيء' && selectedCopticDay > 6) setSelectedCopticDay(1); }}
                className={`px-3 py-1.5 rounded-xl border font-bold cursor-pointer ${selectedCopticMonth === m ? 'bg-[#7a1c24] text-white border-[#7a1c24]' : 'bg-gray-50 hover:bg-gray-100 text-gray-800'}`}
              >
                {m}
              </button>
            ))}
          </div>}

          {katKind === 'daily' && <div className="flex flex-wrap gap-1">
            {Array.from({ length: maxDaysInMonth }).map((_, idx) => {
              const d = idx + 1;
              const hasSaved = savedDaysInSelectedMonth.has(d);
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => setSelectedCopticDay(d)}
                  className={`w-9 h-9 rounded-xl border font-black cursor-pointer transition ${
                    selectedCopticDay === d
                      ? 'bg-[#7a1c24] text-white border-[#7a1c24]'
                      : hasSaved
                        ? 'bg-emerald-50 border-emerald-400 text-emerald-900'
                        : 'bg-white hover:bg-gray-100 text-gray-700'
                  }`}
                >
                  {d}
                </button>
              );
            })}
          </div>}
        </div>

        {(katKind === 'daily' || selSpecialId) && <form onSubmit={handleSaveKatameros} className="bg-white p-3.5 md:p-5 rounded-3xl border shadow-sm space-y-3 font-bold">
          <div className="flex flex-wrap justify-between items-center gap-2 border-b pb-2">
            <h3 className="text-base font-black text-[#7a1c24]">
              {katKind === 'daily' ? `✝ قراءات يوم (${selectedCopticDay} ${selectedCopticMonth})` : `✝ ${kindRows.find(r => r.id === selSpecialId)?.title || ''}`}
            </h3>
            {canEdit && (
              <button type="submit" disabled={savingKat} className="px-4 py-2 bg-[#7a1c24] text-white rounded-xl flex items-center gap-1.5 cursor-pointer">
                <Save size={14} /> {savingKat ? 'جاري الحفظ...' : 'حفظ قراءات هذا اليوم'}
              </button>
            )}
          </div>

          <div>
            <label className="block mb-1 text-gray-600">مناسبة اليوم / العيد / التذكار</label>
            <input disabled={!canEdit} className="w-full p-2.5 border rounded-xl bg-amber-50/40" value={katForm.day_title} onChange={e => setKatForm({ ...katForm, day_title: e.target.value })} />
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {KAT_FIELDS.map(f => {
              const filled = !isEmptyRich(katForm[f.key]);
              return (
                <button key={f.key} type="button" onClick={() => setKatOpen(f.key)} className="group text-right bg-white rounded-3xl border border-gray-200 shadow-sm hover:shadow-xl hover:-translate-y-1 transition overflow-hidden cursor-pointer">
                  <div className="h-2" style={{ background: 'var(--ui-sel-bg, linear-gradient(to left,#7a1c24,#a8404b))' }} />
                  <div className="p-3.5 space-y-2">
                    <span style={{ background: 'var(--ui-icon-bg, linear-gradient(135deg,#f0cf7a,#c8962e))', color: 'var(--ui-icon-fg, #4a0e13)', borderRadius: 'var(--ui-icon-radius, 0.75rem)', border: 'var(--ui-icon-border, none)', boxShadow: 'var(--ui-icon-shadow, none)' }} className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl shadow">{f.icon}</span>
                    <strong className="block text-sm text-gray-900 leading-tight">{f.label}</strong>
                    <span className={`inline-flex px-2 py-0.5 rounded-lg text-[10px] font-black ${filled ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-100 text-gray-500'}`}>{filled ? 'فيه نص' : 'فاضي'}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </form>}

        {katKind !== 'daily' && curRow && (
          <div className="bg-white p-3.5 md:p-5 rounded-3xl border shadow-sm space-y-3">
            <div className="flex flex-wrap justify-between items-center gap-2 border-b pb-2">
              <h3 className="text-base font-black text-[#7a1c24]">{katKind === 'kiahk' ? '🌙 أقسام السهرة' : '🕰️ الساعات والمواقيت'} — {curRow.title}</h3>
              {canEdit && <button type="button" onClick={() => setSecEdit({ id: `sec_${Date.now().toString(36)}`, title: '', period: 'نهارًا', body: '' })} className="px-3.5 py-2 rounded-xl border border-dashed border-emerald-500 text-emerald-800 bg-emerald-50 text-xs font-black cursor-pointer">+ إضافة ساعة / موعد</button>}
            </div>
            {curSections.length === 0 ? (
              <div className="text-center py-4 space-y-2"><p className="text-gray-500 font-bold">{canEdit ? 'لا توجد ساعات — اضغط "+ إضافة ساعة / موعد".' : 'لم تُضف ساعات بعد.'}</p>{canEdit && sectionsFor(katKind, curRow.title).length > 0 && <button type="button" onClick={() => persistSections(sectionsFor(katKind, curRow.title))} className="px-4 py-2 rounded-xl border border-[#e8c9cd] text-[#7a1c24] bg-[#f9ecee] text-xs font-black cursor-pointer">📥 تحميل مسودة الساعات</button>}</div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                {curSections.map((sc, i) => (
                  <div key={sc.id} className="bg-white rounded-3xl border border-gray-200 shadow-sm hover:shadow-xl transition overflow-hidden flex flex-col">
                    <button type="button" onClick={() => setSecOpen(sc.id)} className="text-right flex-1 cursor-pointer">
                      <div className="h-2" style={{ background: sc.period === 'ليلًا' ? 'linear-gradient(to left,#1e3a5f,#3a5f8a)' : sc.period === 'مساءً' ? 'linear-gradient(to left,#5a3a22,#8a5a3a)' : 'var(--ui-sel-bg, linear-gradient(to left,#7a1c24,#a8404b))' }} />
                      <div className="p-3.5 space-y-2">
                        <span style={{ background: 'var(--ui-icon-bg, linear-gradient(135deg,#f0cf7a,#c8962e))', color: 'var(--ui-icon-fg, #4a0e13)', borderRadius: 'var(--ui-icon-radius, 0.75rem)', border: 'var(--ui-icon-border, none)', boxShadow: 'var(--ui-icon-shadow, none)' }} className="w-11 h-11 rounded-2xl flex items-center justify-center text-xl shadow">{sc.period === 'ليلًا' ? '🌙' : sc.period === 'مساءً' ? '🌇' : sc.period === 'صباحًا' ? '🌅' : '☀️'}</span>
                        <strong className="block text-sm text-gray-900 leading-tight">{sc.title}</strong>
                        <div className="flex flex-wrap gap-1">
                          <span className="px-2 py-0.5 rounded-lg text-[10px] font-black bg-[#f9ecee] text-[#7a1c24]">{sc.period}</span>
                          {isEmptyRich(sc.body) ? <span className="px-2 py-0.5 rounded-lg text-[10px] font-black bg-orange-100 text-orange-800">مسودة للمراجعة</span> : <span className="px-2 py-0.5 rounded-lg text-[10px] font-black bg-emerald-100 text-emerald-800">فيه قراءات</span>}
                        </div>
                      </div>
                    </button>
                    {canEdit && (
                      <div className="flex items-center justify-between gap-1 p-2 border-t bg-gray-50">
                        <div className="flex gap-1">
                          <button type="button" onClick={() => moveSection(i, -1)} className="px-2 py-1 bg-white border rounded-lg cursor-pointer">↑</button>
                          <button type="button" onClick={() => moveSection(i, 1)} className="px-2 py-1 bg-white border rounded-lg cursor-pointer">↓</button>
                        </div>
                        <div className="flex gap-1">
                          <button type="button" onClick={() => setSecEdit(JSON.parse(JSON.stringify(sc)))} className="px-2.5 py-1 bg-[#f9ecee] text-[#7a1c24] rounded-lg font-black cursor-pointer">تعديل</button>
                          <button type="button" onClick={() => removeSection(sc.id)} className="px-2 py-1 bg-red-50 text-red-700 rounded-lg cursor-pointer">🗑️</button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {secOpen && !secEdit && (() => {
          const idx = curSections.findIndex(x => x.id === secOpen);
          const sc = curSections[idx];
          if (!sc) return null;
          return (
            <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-60 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={() => setSecOpen(null)}>
              <div className="bg-white w-full sm:max-w-3xl max-h-[92dvh] rounded-t-3xl sm:rounded-3xl overflow-hidden flex flex-col" onClick={e => e.stopPropagation()}>
                <div className="p-4 text-white flex items-center gap-3" style={{ background: 'var(--ui-sel-bg, linear-gradient(to left,#7a1c24,#a8404b))' }}>
                  <div className="flex-1"><h4 className="text-lg font-black">{sc.title}</h4><p className="text-xs text-white/80 font-bold">{curRow.title} • {sc.period} • {idx + 1} من {curSections.length}</p></div>
                  <button type="button" onClick={() => setSecOpen(null)} className="p-2 bg-white/20 rounded-xl cursor-pointer"><X size={18} /></button>
                </div>
                <div className="p-5 overflow-y-auto flex-1 text-base leading-loose">
                  {isEmptyRich(sc.body) ? <p className="text-center text-gray-400 font-bold">لم تُضف قراءات هذه الساعة بعد.</p> : <RichText value={sc.body} />}
                </div>
                <div className="p-3 border-t flex justify-between gap-2 bg-gray-50">
                  <button type="button" disabled={idx <= 0} onClick={() => setSecOpen(curSections[idx - 1].id)} className="px-4 py-2 bg-white border rounded-xl font-black disabled:opacity-30 cursor-pointer">السابق</button>
                  {canEdit && <button type="button" onClick={() => { setSecEdit(JSON.parse(JSON.stringify(sc))); }} className="px-5 py-2 bg-[#7a1c24] text-white rounded-xl font-black cursor-pointer">✏️ تعديل</button>}
                  <button type="button" disabled={idx >= curSections.length - 1} onClick={() => setSecOpen(curSections[idx + 1].id)} className="px-4 py-2 bg-white border rounded-xl font-black disabled:opacity-30 cursor-pointer">التالي</button>
                </div>
              </div>
            </div>
          );
        })()}

        {secEdit && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-60 flex items-center justify-center p-3">
            <div className="bg-white w-full max-w-3xl max-h-[94dvh] rounded-3xl overflow-y-auto p-5 space-y-3 font-bold">
              <div className="flex justify-between items-center border-b pb-2"><h4 className="text-base font-black text-[#7a1c24]">{curSections.some(x => x.id === secEdit.id) ? '✏️ تعديل' : '➕ ساعة / موعد جديد'}</h4><button type="button" onClick={() => setSecEdit(null)} className="p-1.5 bg-gray-100 rounded-xl cursor-pointer"><X size={16} /></button></div>
              <div className="grid md:grid-cols-2 gap-3">
                <label><span className="block text-[11px] text-gray-500 mb-1">العنوان *</span><input className="w-full p-2.5 border rounded-xl" placeholder="مثال: الساعة الثالثة" value={secEdit.title} onChange={e => setSecEdit({ ...secEdit, title: e.target.value })} /></label>
                <div><span className="block text-[11px] text-gray-500 mb-1">الفترة</span><div className="flex flex-wrap gap-1.5">{PERIODS.map(pr => <button key={pr} type="button" onClick={() => setSecEdit({ ...secEdit, period: pr })} className={`px-3 py-2 rounded-xl border text-xs font-black cursor-pointer ${secEdit.period === pr ? 'bg-[#7a1c24] text-white border-[#7a1c24]' : 'bg-gray-50'}`}>{pr}</button>)}</div></div>
              </div>
              <RichTextEditor minHeight={240} placeholder="القراءات / النص..." value={secEdit.body} onChange={v => setSecEdit(prev => ({ ...prev, body: v }))} />
              <div className="flex gap-2 pt-2 border-t"><button type="button" onClick={saveSecEdit} className="flex-1 py-3 bg-[#7a1c24] text-white rounded-xl font-black cursor-pointer">حفظ</button><button type="button" onClick={() => setSecEdit(null)} className="px-5 py-3 bg-gray-100 rounded-xl font-black cursor-pointer">إلغاء</button></div>
            </div>
          </div>
        )}

        {katOpen && (() => {
          const f = KAT_FIELDS.find(x => x.key === katOpen);
          const idx = KAT_FIELDS.findIndex(x => x.key === katOpen);
          return (
            <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-60 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={() => setKatOpen(null)}>
              <div className="bg-white w-full sm:max-w-3xl max-h-[92dvh] rounded-t-3xl sm:rounded-3xl overflow-hidden flex flex-col" onClick={e => e.stopPropagation()}>
                <div className="p-4 text-white flex items-center gap-3" style={{ background: 'var(--ui-sel-bg, linear-gradient(to left,#7a1c24,#a8404b))' }}>
                  <span style={{ background: 'var(--ui-icon-bg, linear-gradient(135deg,#f0cf7a,#c8962e))', color: 'var(--ui-icon-fg, #4a0e13)', borderRadius: 'var(--ui-icon-radius, 0.75rem)', border: 'var(--ui-icon-border, none)', boxShadow: 'var(--ui-icon-shadow, none)' }} className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl shadow">{f.icon}</span>
                  <div className="flex-1"><h4 className="text-lg font-black">{f.label}</h4><p className="text-xs text-white/80 font-bold">{katKind === 'daily' ? `${selectedCopticDay} ${selectedCopticMonth}` : kindRows.find(r => r.id === selSpecialId)?.title}</p></div>
                  <button type="button" onClick={() => setKatOpen(null)} className="p-2 bg-white/20 rounded-xl cursor-pointer"><X size={18} /></button>
                </div>
                <div className="p-4 overflow-y-auto flex-1">
                  {canEdit
                    ? <RichTextEditor minHeight={220} value={katForm[f.key]} onChange={v => setKatForm({ ...katForm, [f.key]: v })} />
                    : (isEmptyRich(katForm[f.key]) ? <p className="text-center text-gray-400 font-bold">لا يوجد نص.</p> : <div className="text-base leading-loose"><RichText value={katForm[f.key]} /></div>)}
                </div>
                <div className="p-3 border-t flex justify-between gap-2 bg-gray-50">
                  <button type="button" disabled={idx <= 0} onClick={() => setKatOpen(KAT_FIELDS[idx - 1].key)} className="px-4 py-2 bg-white border rounded-xl font-black disabled:opacity-30 cursor-pointer">السابق</button>
                  {canEdit && <button type="button" disabled={savingKat} onClick={(e) => handleSaveKatameros(e)} className="px-5 py-2 bg-[#7a1c24] text-white rounded-xl font-black cursor-pointer">{savingKat ? 'جاري الحفظ...' : 'حفظ قراءات اليوم'}</button>}
                  <button type="button" disabled={idx >= KAT_FIELDS.length - 1} onClick={() => setKatOpen(KAT_FIELDS[idx + 1].key)} className="px-4 py-2 bg-white border rounded-xl font-black disabled:opacity-30 cursor-pointer">التالي</button>
                </div>
              </div>
            </div>
          );
        })()}

        {renderDynamicCardModal()}
      </div>
    );
  }

  if (activeCard === 'schedule') {
    const FILTERS = [
      { id: 'upcoming', label: 'القادمة', n: schedStats.upcoming },
      { id: 'today', label: 'اليوم', n: schedStats.today },
      { id: 'past', label: 'السابقة', n: schedStats.past },
      { id: 'all', label: 'الكل', n: displayedSchedules.length }
    ];
    const fieldCls = 'w-full p-3 border border-gray-200 rounded-xl bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#7a1c24]/30 focus:border-[#7a1c24]';
    const Lbl = ({ children }) => <label className="block mb-1 text-[11px] font-black text-gray-600">{children}</label>;
    return (
      <div className="space-y-4 text-xs" dir="rtl">
        {renderTopBar('📅 جدول التوزيع والمواعيد')}
        {renderNestedCardsSection('schedule', selectedNestedParentKey)}

        <div className="grid grid-cols-3 gap-2">
          <div className="bg-white border border-red-100 rounded-2xl p-3 text-center shadow-2xs"><div className="text-xl font-black text-[#7a1c24]">{schedStats.today}</div><div className="text-[11px] text-gray-500 font-bold">النهارده</div></div>
          <div className="bg-white border border-emerald-100 rounded-2xl p-3 text-center shadow-2xs"><div className="text-xl font-black text-emerald-700">{schedStats.upcoming}</div><div className="text-[11px] text-gray-500 font-bold">قادمة</div></div>
          <div className="bg-white border border-gray-200 rounded-2xl p-3 text-center shadow-2xs"><div className="text-xl font-black text-gray-700">{schedStats.past}</div><div className="text-[11px] text-gray-500 font-bold">سابقة</div></div>
        </div>

        {canEdit && (
          <form onSubmit={handleSaveSchedule} className={`bg-white p-3.5 md:p-5 rounded-3xl border-2 space-y-4 shadow-sm ${editingId ? 'border-amber-400' : 'border-gray-100'}`}>
            <div className="flex flex-wrap justify-between items-center gap-2">
              <h3 className="text-sm font-black text-[#7a1c24]">{editingId ? '✏️ تعديل توزيع الشماس' : '➕ إضافة توزيع جديد'}</h3>
              <span className="px-3 py-1 bg-amber-50 border border-amber-200 text-amber-950 rounded-full text-[11px] font-bold">
                🗓️ <strong>{copticText(form.coptic_date) || copticText(form.service_date)}</strong>
              </span>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-black text-[#7a1c24] border-r-4 border-[#7a1c24] pr-2">١ — مين وإيه الدور</div>
              <div className="grid sm:grid-cols-3 gap-2.5">
                <div><Lbl>الشماس *</Lbl>
                  <select required className={fieldCls} value={form.deacon_id} onChange={e => setForm({ ...form, deacon_id: e.target.value })}>
                    <option value="">-- اختر الشماس --</option>
                    {deacons.map(d => (<option key={d.id} value={d.id}>{d.full_name} ({normalizeDeaconRank(d.deacon_rank)})</option>))}
                  </select></div>
                <div><Lbl>الصلاة / الساعة</Lbl>
                  <select className={fieldCls} value={form.prayer_hour} onChange={e => setForm({ ...form, prayer_hour: e.target.value })}>
                    {PRAYER_HOURS.map((h, i) => <option key={i} value={h}>{h}</option>)}
                  </select></div>
                <div><Lbl>الدور في الخدمة</Lbl>
                  <select className={fieldCls} value={form.service_role} onChange={e => setForm({ ...form, service_role: e.target.value })}>
                    {!LITURGICAL_ROLES.includes(form.service_role) && form.service_role && <option value={form.service_role}>{form.service_role}</option>}
                    {[...ROLE_GROUPS].sort((x, y) => (y.hours.includes(form.prayer_hour) ? 1 : 0) - (x.hours.includes(form.prayer_hour) ? 1 : 0)).map(g => (
                      <optgroup key={g.label} label={g.hours.includes(form.prayer_hour) ? `⭐ ${g.label} (مناسبة للصلاة المختارة)` : g.label}>
                        {g.roles.map(r => <option key={r} value={r}>{r}</option>)}
                      </optgroup>
                    ))}
                  </select></div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-black text-[#7a1c24] border-r-4 border-[#7a1c24] pr-2">٢ — المناسبة والميعاد</div>
              <div className="grid sm:grid-cols-3 gap-2.5">
                <div className="sm:col-span-3"><Lbl>المناسبة *</Lbl>
                  <input required placeholder="قداس الأربعاء / أسبوع الآلام..." className={fieldCls} value={form.event_title} onChange={e => setForm({ ...form, event_title: e.target.value })} /></div>
                <div><Lbl>التاريخ *</Lbl>
                  <input required type="date" className={fieldCls} value={form.service_date} onChange={e => handleDateChange(e.target.value)} /></div>
                <div><Lbl>الساعة *</Lbl>
                  <input required placeholder="07:00 ص" className={fieldCls} value={form.service_time} onChange={e => setForm({ ...form, service_time: e.target.value })} /></div>
                <div><Lbl>شاهد القراءة</Lbl>
                  <input placeholder="يو 3: 1-16" className={fieldCls} value={form.reading_reference} onChange={e => setForm({ ...form, reading_reference: e.target.value })} /></div>
              </div>
            </div>

            <details className="group" open={!!form.reading_text}>
              <summary className="cursor-pointer text-[11px] font-black text-[#7a1c24] border-r-4 border-[#7a1c24] pr-2 list-none">٣ — نص القراءة / القطع (اختياري) ▾</summary>
              <textarea placeholder="نص القراءة / القطع المطلوب تحضيرها..." className={`${fieldCls} mt-2 font-normal`} rows="3" value={form.reading_text} onChange={e => setForm({ ...form, reading_text: e.target.value })} />
            </details>

            <div className="flex gap-2 pt-1">
              <button type="submit" className="flex-1 sm:flex-none px-6 py-3 bg-[#7a1c24] hover:bg-[#5c1319] text-white rounded-xl text-sm font-black flex items-center justify-center gap-1.5 cursor-pointer"><Plus size={15} /> {editingId ? 'حفظ التعديل' : 'إضافة للجدول'}</button>
              {editingId && <button type="button" onClick={() => { setEditingId(null); setForm(emptyForm); }} className="px-5 py-3 border border-gray-300 rounded-xl text-sm font-bold cursor-pointer">إلغاء</button>}
            </div>
          </form>
        )}

        <div className="bg-white p-3 rounded-2xl border shadow-2xs space-y-2">
          <input
            type="search"
            placeholder="🔍 ابحث بالاسم أو المناسبة أو الدور..."
            className="w-full p-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#7a1c24]/30"
            value={schedSearch}
            onChange={e => setSchedSearch(e.target.value)}
          />
          <div className="flex gap-2 overflow-x-auto pb-0.5">
            {FILTERS.map(f => (
              <button key={f.id} type="button" onClick={() => setSchedFilter(f.id)}
                className={`shrink-0 whitespace-nowrap px-3.5 py-2 rounded-xl text-xs font-black border cursor-pointer ${schedFilter === f.id ? 'bg-[#7a1c24] text-white border-[#7a1c24]' : 'bg-gray-50 text-gray-700 hover:bg-gray-100'}`}>
                {f.label} <span className="opacity-70">({f.n})</span>
              </button>
            ))}
            {canEdit && (
              <select className="shrink-0 px-3 py-2 rounded-xl text-xs font-bold border bg-gray-50" value={schedDeacon} onChange={e => setSchedDeacon(e.target.value)}>
                <option value="">كل الشمامسة</option>
                {deacons.map(d => <option key={d.id} value={d.id}>{d.full_name}</option>)}
              </select>
            )}
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {filteredSchedules.length === 0 ? (
            <div className="md:col-span-2 bg-white p-6 md:p-8 rounded-3xl border text-center text-gray-500 font-bold">
              {displayedSchedules.length === 0 ? 'لا توجد مواعيد مسجلة حتى الآن.' : 'مفيش نتائج بالفلتر ده.'}
            </div>
          ) : filteredSchedules.map(s => {
            const deacon = deacons.find(d => d.id === s.deacon_id);
            const isToday = s.service_date === todayISO;
            const isPast = s.service_date < todayISO;
            const dParts = String(s.service_date || '').split('-');
            return (
              <div key={s.id} className={`bg-white rounded-2xl border shadow-2xs overflow-hidden flex ${isToday ? 'border-[#7a1c24] ring-1 ring-[#7a1c24]/30' : ''} ${isPast ? 'opacity-80' : ''}`}>
                <div className={`w-16 shrink-0 flex flex-col items-center justify-center text-center py-3 ${isToday ? 'bg-[#7a1c24] text-white' : isPast ? 'bg-gray-100 text-gray-600' : 'bg-[#f9ecee] text-[#7a1c24]'}`}>
                  <div className="text-xl font-black leading-none">{dParts[2] || '—'}</div>
                  <div className="text-[10px] font-bold mt-1">{dParts[1] ? `${dParts[1]}/${(dParts[0] || '').slice(2)}` : ''}</div>
                </div>
                <div className="flex-1 min-w-0 p-3 space-y-1.5">
                  <div className="flex justify-between items-start gap-2">
                    <div className="min-w-0">
                      <strong className="text-sm text-gray-900 block truncate">{deacon?.full_name || 'شماس'}</strong>
                      <p className="text-gray-600 font-bold truncate">⛪ {s.event_title}</p>
                    </div>
                    {canEdit && (
                      <div className="flex gap-1.5 shrink-0">
                        <button type="button" aria-label="تعديل" onClick={() => { setEditingId(s.id); setForm({ ...emptyForm, ...s }); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="p-2.5 bg-gray-100 hover:bg-gray-200 rounded-xl cursor-pointer"><Edit3 size={15} /></button>
                        <button type="button" aria-label="حذف" onClick={() => { if (window.confirm('تأكيد حذف هذا التوزيع؟')) handleDeleteSchedule(s.id); }} className="p-2.5 bg-red-50 hover:bg-red-100 text-red-700 rounded-xl cursor-pointer"><Trash2 size={15} /></button>
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {isToday && <span className="px-2 py-0.5 bg-[#7a1c24] text-white rounded-full font-black text-[10px]">النهارده</span>}
                    <span className="px-2 py-0.5 bg-blue-100 text-blue-900 rounded-full font-bold text-[10px]">{s.prayer_hour || 'القداس'}</span>
                    {s.service_role && <span className="px-2 py-0.5 bg-purple-100 text-purple-900 rounded-full font-bold text-[10px]">{s.service_role}</span>}
                    {s.service_time && <span className="px-2 py-0.5 bg-gray-100 text-gray-700 rounded-full font-bold text-[10px]">⏰ {s.service_time}</span>}
                    <span className="px-2 py-0.5 bg-amber-50 text-amber-900 rounded-full font-bold text-[10px]">{copticText(s.coptic_date) || copticText(s.service_date)}</span>
                  </div>
                  {(s.reading_reference || s.reading_text) && (
                    <div className="p-2.5 bg-amber-50/60 border border-amber-200 rounded-xl space-y-1">
                      <div className="font-bold text-amber-950 flex items-center gap-1"><BookOpen size={13} /> {s.reading_reference || 'القراءة'}</div>
                      {s.reading_text && <p className="text-gray-700 whitespace-pre-line line-clamp-4">{s.reading_text}</p>}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {renderDynamicCardModal()}
      </div>
    );
  }

  if (activeCard === 'visitations' && canEdit) {
    const vCls = 'w-full p-3 border border-gray-200 rounded-xl bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#7a1c24]/30 focus:border-[#7a1c24]';
    const methodBadge = (m) => m === 'رسالة واتساب' ? 'bg-emerald-100 text-emerald-900' : m === 'اتصال هاتفي' ? 'bg-sky-100 text-sky-900' : 'bg-amber-100 text-amber-900';
    return (
      <div className="space-y-4 text-xs" dir="rtl">
        {renderTopBar('🕊️ افتقاد الشمامسة')}
        {renderNestedCardsSection('visitations', selectedNestedParentKey)}
        <form onSubmit={handleAddVisitation} className="bg-white p-3.5 md:p-5 rounded-3xl border-2 border-gray-100 space-y-3 shadow-sm">
          <h3 className="text-sm font-black text-[#7a1c24]">➕ تسجيل افتقاد</h3>
          <div className="grid sm:grid-cols-2 gap-2.5">
            <div><label className="block mb-1 text-[11px] font-black text-gray-600">اختر شماس (اختياري)</label>
              <select className={vCls} value={visitForm.target_user_id} onChange={e => { const d = deacons.find(x => x.id === e.target.value); setVisitForm({ ...visitForm, target_user_id: e.target.value, target_name: d?.full_name || '' }); }}>
                <option value="">-- اختر الشماس --</option>
                {deacons.map(d => <option key={d.id} value={d.id}>{d.full_name}</option>)}
              </select></div>
            <div><label className="block mb-1 text-[11px] font-black text-gray-600">الاسم *</label>
              <input required placeholder="اسم الشماس" className={vCls} value={visitForm.target_name} onChange={e => setVisitForm({ ...visitForm, target_name: e.target.value })} /></div>
            <div><label className="block mb-1 text-[11px] font-black text-gray-600">طريقة الافتقاد</label>
              <select className={vCls} value={visitForm.visit_method} onChange={e => setVisitForm({ ...visitForm, visit_method: e.target.value })}>
                <option value="زيارة منزلية">زيارة منزلية 🏠</option>
                <option value="رسالة واتساب">رسالة واتساب 💬</option>
                <option value="اتصال هاتفي">اتصال هاتفي 📞</option>
              </select></div>
            <div><label className="block mb-1 text-[11px] font-black text-gray-600">التاريخ</label>
              <input type="date" className={vCls} value={visitForm.visit_date} onChange={e => setVisitForm({ ...visitForm, visit_date: e.target.value })} /></div>
          </div>
          <div><label className="block mb-1 text-[11px] font-black text-gray-600">ملاحظات</label>
            <textarea rows="2" placeholder="ملاحظات الافتقاد..." className={vCls} value={visitForm.notes} onChange={e => setVisitForm({ ...visitForm, notes: e.target.value })} /></div>
          <button type="submit" className="w-full sm:w-auto px-6 py-3 bg-[#7a1c24] hover:bg-[#5c1319] text-white rounded-xl text-sm font-black cursor-pointer">+ حفظ افتقاد الشماس</button>
        </form>

        <input type="search" placeholder="🔍 ابحث في الافتقاد..." className="w-full p-3 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#7a1c24]/30" value={visitSearch} onChange={e => setVisitSearch(e.target.value)} />

        <div className="grid gap-2 md:grid-cols-2">
          {filteredVisitations.length === 0 && <div className="md:col-span-2 bg-white p-6 rounded-2xl border text-center text-gray-500 font-bold">لا يوجد افتقاد مسجل.</div>}
          {filteredVisitations.map(v => (
            <div key={v.id} className="bg-white p-3.5 rounded-2xl border shadow-2xs flex justify-between items-start gap-2">
              <div className="min-w-0 space-y-1">
                <strong className="text-sm block truncate">{v.target_name}</strong>
                <div className="flex flex-wrap gap-1.5">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${methodBadge(v.visit_method)}`}>{v.visit_method || 'زيارة'}</span>
                  <span className="px-2 py-0.5 bg-gray-100 text-gray-700 rounded-full text-[10px] font-bold">📅 {v.visit_date}</span>
                </div>
                {v.notes && <p className="text-gray-600">{v.notes}</p>}
              </div>
              <button type="button" aria-label="حذف" onClick={() => { if (window.confirm('تأكيد حذف الافتقاد؟')) handleDeleteVisitation(v.id); }} className="p-2.5 bg-red-50 hover:bg-red-100 text-red-700 rounded-xl cursor-pointer shrink-0"><Trash2 size={15} /></button>
            </div>
          ))}
        </div>

        {renderDynamicCardModal()}
      </div>
    );
  }

  return null;
}