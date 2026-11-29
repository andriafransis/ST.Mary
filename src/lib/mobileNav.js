import {
  LayoutDashboard, Church, BookOpen, User, Users, GraduationCap, HeartHandshake, HandHeart,
  SquareCheckBig, ShieldCheck, Bus, Flame, Award, Pencil, Globe
} from 'lucide-react';

// أيقونة واسم مختصر لكل شاشة في شريط الموبايل السفلي
export const MOBILE_NAV_META = {
  admin_panel: { icon: LayoutDashboard, short: 'الإدارة', title: 'لوحة الإدارة' },
  priest_panel: { icon: Church, short: 'الكاهن', title: 'لوحة الأب الكاهن' },
  servant_panel: { icon: BookOpen, short: 'الخادم', title: 'لوحة الخادم' },
  member_panel: { icon: User, short: 'خدماتي', title: 'فقرة المخدوم' },
  parent_panel: { icon: Users, short: 'الأبناء', title: 'متابعة ولي الأمر' },
  edu_center: { icon: GraduationCap, short: 'التعليمي', title: 'المركز التعليمي' },
  joseph_arimathea: { icon: HeartHandshake, short: 'يوسف الرامي', title: 'يوسف الرامي' },
  hidden_families: { icon: HandHeart, short: 'المستترة', title: 'خدمة الأسر المستترة' },
  approvals: { icon: SquareCheckBig, short: 'الطلبات', title: 'طلبات الانضمام' },
  permissions: { icon: ShieldCheck, short: 'الصلاحيات', title: 'إدارة الصلاحيات' },
  trips_office: { icon: Bus, short: 'الرحلات', title: 'مكتب الرحلات' },
  deacons: { icon: Flame, short: 'الشمامسة', title: 'جدول الشمامسة' },
  certs: { icon: Award, short: 'الشهادات', title: 'سجل الشهادات' },
  public_editor: { icon: Pencil, short: 'التعديل', title: 'تعديل الصفحة العامة' },
  public_page: { icon: Globe, short: 'الكنيسة', title: 'صفحة الكنيسة العامة' }
};

export const HOME_ORDER = ['admin_panel', 'priest_panel', 'servant_panel', 'member_panel', 'parent_panel'];
const FILL_ORDER = ['approvals', 'trips_office', 'deacons', 'edu_center', 'certs'];

// أهم ٤ شاشات للشخص: شاشته الرئيسية أولًا، ثم الأكثر استخدامًا لو متاحة له
export function pickPrimaryScreens(availableIds, count = 4) {
  const have = new Set(availableIds);
  const out = [];
  const home = HOME_ORDER.find((id) => have.has(id));
  // المخدوم: الكنيسة ← خدماتي ← التعليمي ← يوسف الرامي
  if (home === 'member_panel') {
    const memberTabs = ['member_panel', 'edu_center', 'joseph_arimathea'].filter((id) => have.has(id));
    availableIds.forEach((id) => { if (memberTabs.length < count && !memberTabs.includes(id)) memberTabs.push(id); });
    return memberTabs.slice(0, count);
  }
  if (home) out.push(home);
  FILL_ORDER.forEach((id) => { if (out.length < count && have.has(id) && !out.includes(id)) out.push(id); });
  availableIds.forEach((id) => { if (out.length < count && !out.includes(id)) out.push(id); });
  return out.slice(0, count);
}

export const ALL_NAV_IDS = Object.keys(MOBILE_NAV_META);

// مفتاح الدور = أول شاشة رئيسية متاحة، وإلا 'other'
export function roleKeyFor(availableIds) {
  return HOME_ORDER.find((id) => availableIds.includes(id)) || 'other';
}

// الإعداد الافتراضي لدور (لو الأدمن لسه ما عدّلش): الـ٤ الثابتة + ترتيب العجلة
export function defaultRoleSetup(roleKey, availableIds = ALL_NAV_IDS) {
  // نحاكي شخص دوره roleKey: عنده شاشته الرئيسية بس، مش كل الشاشات الرئيسية التانية
  const avail = [...(roleKey === 'other' ? [] : [roleKey]), ...availableIds.filter((i) => !HOME_ORDER.includes(i))];
  return { tabs: pickPrimaryScreens(avail.filter((i) => i !== 'public_page')), order: [...availableIds], hidden: [] };
}
