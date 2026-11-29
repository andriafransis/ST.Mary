// تعريف موحّد لكل بيانات ملف الأسرة: الفورم والعرض والطباعة كلهم بيقرأوا من هنا.
// أي حقل جديد يتضاف هنا + عمود في family_fields.sql وخلاص.

export const MARITAL_OPTIONS = ['متزوج', 'أرمل', 'مطلق', 'منفصل', 'أعزب'];
export const HOUSING_OPTIONS = ['إيجار قديم', 'إيجار جديد', 'تمليك', 'إقامة مع أهل', 'سكن مؤقت / مجاني', 'أخرى'];
export const HOUSING_COND_OPTIONS = ['جيدة', 'متوسطة', 'سيئة', 'آيلة للسقوط'];
export const AREA_TYPE_OPTIONS = ['منطقة شعبية', 'منطقة راقية', 'منطقة عشوائية', 'ريف', 'أخرى'];
export const HEALTH_OPTIONS = ['سليم', 'مرض مزمن', 'إعاقة', 'يحتاج رعاية صحية'];

export const FAMILY_SECTIONS = [
  {
    id: 'head', title: '👤 بيانات رب الأسرة', tone: 'bg-white', cols: 'md:grid-cols-4',
    fields: [
      { key: 'phone', label: 'تليفون رب الأسرة', type: 'tel', required: true },
      { key: 'dob', label: 'تاريخ الميلاد', type: 'date', ageOf: true },
      { key: 'national_id', label: 'الرقم القومي', type: 'text', maxLength: 14, ltr: true },
      { key: 'marital_status', label: 'الحالة الاجتماعية', type: 'select', options: MARITAL_OPTIONS },
      { key: 'head_qualification', label: 'المؤهل الدراسي', type: 'text' },
      { key: 'job', label: 'الوظيفة / العمل', type: 'text' },
      { key: 'head_health', label: 'الحالة الصحية', type: 'select', options: HEALTH_OPTIONS },
      { key: 'head_health_notes', label: 'تفاصيل المرض / الإعاقة', type: 'text' }
    ]
  },
  {
    id: 'spouse', title: '💍 بيانات الزوج / الزوجة', tone: 'bg-pink-50/40 border-pink-100', cols: 'md:grid-cols-4',
    fields: [
      { key: 'spouse_phone', label: 'تليفون الزوج/ة', type: 'tel' },
      { key: 'spouse_dob', label: 'تاريخ الميلاد', type: 'date', ageOf: true },
      { key: 'spouse_national_id', label: 'الرقم القومي', type: 'text', maxLength: 14, ltr: true },
      { key: 'spouse_qualification', label: 'المؤهل الدراسي', type: 'text' },
      { key: 'spouse_job', label: 'الوظيفة / العمل', type: 'text' },
      { key: 'spouse_health', label: 'الحالة الصحية', type: 'select', options: HEALTH_OPTIONS }
    ]
  },
  {
    id: 'address', title: '📍 العنوان والسكن', tone: 'bg-emerald-50/40 border-emerald-200', cols: 'md:grid-cols-4',
    fields: [
      { key: 'area', label: 'المنطقة', type: 'text', required: true },
      { key: 'area_type', label: 'نوع المنطقة', type: 'select', options: AREA_TYPE_OPTIONS },
      { key: 'street', label: 'الشارع', type: 'text' },
      { key: 'landmark', label: 'علامة مميزة', type: 'text' },
      { key: 'building_no', label: 'رقم العمارة', type: 'text' },
      { key: 'floor_no', label: 'الدور', type: 'text' },
      { key: 'apartment_no', label: 'رقم الشقة', type: 'text' },
      { key: 'address', label: 'العنوان بالتفصيل', type: 'text' },
      { key: 'housing', label: 'نوع السكن (إيجار / تمليك)', type: 'select', options: HOUSING_OPTIONS },
      { key: 'rent_amount', label: 'قيمة الإيجار الشهري', type: 'number', money: true },
      { key: 'rooms_count', label: 'عدد الغرف', type: 'number' },
      { key: 'housing_condition', label: 'حالة السكن', type: 'select', options: HOUSING_COND_OPTIONS }
    ]
  },
  {
    id: 'money', title: '💰 الدخل والمصاريف', tone: 'bg-amber-50/50 border-amber-200', cols: 'md:grid-cols-4',
    fields: [
      { key: 'monthly_income', label: 'الدخل الشهري للأسرة', type: 'number', money: true },
      { key: 'income_source', label: 'مصدر الدخل', type: 'text' },
      { key: 'other_aid', label: 'مساعدات من جهات أخرى', type: 'text' },
      { key: 'debts_details', label: 'ديون / التزامات', type: 'text' },
      { key: 'exp_rent', label: 'مصروف: إيجار', type: 'number', money: true, sum: true },
      { key: 'exp_utilities', label: 'مصروف: كهرباء/مياه/غاز', type: 'number', money: true, sum: true },
      { key: 'exp_food', label: 'مصروف: طعام', type: 'number', money: true, sum: true },
      { key: 'exp_medical', label: 'مصروف: علاج', type: 'number', money: true, sum: true },
      { key: 'exp_education', label: 'مصروف: تعليم', type: 'number', money: true, sum: true },
      { key: 'exp_debts', label: 'مصروف: أقساط / ديون', type: 'number', money: true, sum: true },
      { key: 'monthly_expenses', label: 'إجمالي المصاريف الشهرية', type: 'number', money: true, total: true },
      { key: 'monthly_aid_amount', label: 'الدعم الشهري المطلوب', type: 'number', money: true }
    ]
  },
  {
    id: 'research', title: '📝 الاحتياجات وبحث الحالة', tone: 'bg-slate-50 border-slate-200', cols: 'md:grid-cols-4',
    fields: [
      { key: 'house_needs', label: 'احتياجات البيت', type: 'textarea', span: 2 },
      { key: 'case_notes', label: 'ملاحظات بحث الحالة', type: 'textarea', span: 2 },
      { key: 'referred_by', label: 'رشّح الحالة (مين)', type: 'text' },
      { key: 'researcher_name', label: 'اسم الباحث / الخادم', type: 'text' },
      { key: 'research_date', label: 'تاريخ البحث', type: 'date' },
      { key: 'last_visit_date', label: 'تاريخ آخر زيارة', type: 'date' }
    ]
  }
];

export const NEW_FAMILY_KEYS = [
  'national_id', 'spouse_national_id', 'marital_status', 'head_health', 'head_health_notes', 'spouse_health',
  'street', 'landmark', 'building_no', 'floor_no', 'apartment_no', 'address', 'rent_amount', 'rooms_count', 'housing_condition',
  'monthly_income', 'income_source', 'other_aid', 'debts_details',
  'exp_rent', 'exp_utilities', 'exp_food', 'exp_medical', 'exp_education', 'exp_debts',
  'referred_by', 'researcher_name', 'research_date', 'last_visit_date'
];

export const ALL_FIELDS = FAMILY_SECTIONS.flatMap(s => s.fields);
export const DATE_KEYS = ALL_FIELDS.filter(f => f.type === 'date').map(f => f.key);
export const NUMBER_KEYS = ALL_FIELDS.filter(f => f.type === 'number').map(f => f.key);

export const emptyNewFields = () => Object.fromEntries(
  ALL_FIELDS.map(f => [f.key, f.type === 'number' ? '' : (f.key === 'housing' ? 'إيجار جديد' : f.key === 'area_type' ? 'منطقة شعبية' : '')])
);

export const fmtDate = (v) => {
  if (!v) return '';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return String(v);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
};

export const fmtValue = (f, field) => {
  const v = f?.[field.key];
  if (v === null || v === undefined || v === '') return '';
  if (field.type === 'date') return fmtDate(v);
  if (field.money) return `${Number(v).toLocaleString('en-US')} ج.م`;
  return String(v);
};

// فحص منطقي للبيانات قبل الحفظ (يرجّع رسالة خطأ أو '')
export function validateFamily(form) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const chk = (label, v, minAge) => {
    if (!v) return '';
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) return `${label}: تاريخ غير صالح`;
    if (d > today) return `${label}: التاريخ (${fmtDate(v)}) في المستقبل — راجع اليوم والشهر والسنة`;
    const age = today.getFullYear() - d.getFullYear() - (today < new Date(today.getFullYear(), d.getMonth(), d.getDate()) ? 1 : 0);
    if (age > 110) return `${label}: السن (${age}) غير منطقي`;
    if (minAge && age < minAge) return `${label}: السن (${age}) أقل من ${minAge} سنة — راجع التاريخ`;
    return '';
  };
  const errs = [
    chk('تاريخ ميلاد رب الأسرة', form.dob, 18),
    chk('تاريخ ميلاد الزوج/ة', form.spouse_dob, 16),
    chk('تاريخ البحث', form.research_date, 0),
    ...(form.children || []).map(c => chk(`تاريخ ميلاد الابن (${c.child_name || ''})`, c.dob, 0))
  ].filter(Boolean);
  const nid = (k, label) => (form[k] && !/^\d{14}$/.test(String(form[k]).trim()) ? `${label}: الرقم القومي لازم 14 رقم` : '');
  errs.push(nid('national_id', 'رب الأسرة'), nid('spouse_national_id', 'الزوج/ة'));
  return errs.filter(Boolean)[0] || '';
}
