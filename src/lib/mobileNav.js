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

const HOME_ORDER = ['admin_panel', 'priest_panel', 'servant_panel', 'member_panel', 'parent_panel'];
const FILL_ORDER = ['approvals', 'public_page', 'trips_office', 'deacons', 'edu_center', 'certs'];

// أهم ٤ شاشات للشخص: شاشته الرئيسية أولًا، ثم الأكثر استخدامًا لو متاحة له
export function pickPrimaryScreens(availableIds, count = 4) {
  const have = new Set(availableIds);
  const out = [];
  const home = HOME_ORDER.find((id) => have.has(id));
  // المخدوم: الكنيسة ← خدماتي ← التعليمي ← يوسف الرامي
  if (home === 'member_panel') {
    const memberTabs = ['public_page', 'member_panel', 'edu_center', 'joseph_arimathea'].filter((id) => have.has(id));
    availableIds.forEach((id) => { if (memberTabs.length < count && !memberTabs.includes(id)) memberTabs.push(id); });
    return memberTabs.slice(0, count);
  }
  if (home) out.push(home);
  FILL_ORDER.forEach((id) => { if (out.length < count && have.has(id) && !out.includes(id)) out.push(id); });
  availableIds.forEach((id) => { if (out.length < count && !out.includes(id)) out.push(id); });
  return out.slice(0, count);
}
