// أقسام لوحة الإدارة اللي ممكن الأدمن يدّي لأي شخص صلاحية عليها (بدل ما يبقى سوبر أدمن كامل).
// بتتخزن على الشخص في permissions.admin_sections = { services: { view, edit }, ... }
export const ADMIN_SECTIONS = [
  { key: 'services', label: '🏫 الخدمات والفصول', hint: 'إضافة وتعديل ومسح الخدمات والسنوات والفصول ونقل الكهنة', cards: ['services'] },
  { key: 'events', label: '⛪ مواعيد القداسات والاجتماعات', hint: 'إضافة وتعديل مواعيد القداسات والعشيات', cards: ['events'] },
  { key: 'users', label: '👥 حسابات الكنيسة', hint: 'إضافة وتعديل الأشخاص (من غير الصلاحيات)', cards: ['users'] },
  { key: 'cards', label: '🧩 الكروت وأنواع المناسبات', hint: 'الكروت المتداخلة وتصنيفات الحالة وأنواع الصلوات', cards: ['nested_cards', 'occasion_types', 'categories', 'custom_cards'] },
  { key: 'invitations', label: '🎟️ دعوات المناسبات', hint: 'إرسال الدعوات والكراسي', cards: ['event_invitations'] },
  { key: 'edu', label: '🎓 المركز التعليمي', hint: 'إدارة المركز التعليمي', cards: ['edu_center'] },
  { key: 'joseph', label: '🕊️ يوسف الرامي والدفن', hint: 'الحالات وأماكن الدفن والصناديق', cards: ['joseph_arimathea', 'burial_and_caskets'] }
];

export const hasSectionsConfig = (user) =>
  Boolean(user?.permissions?.admin_sections && typeof user.permissions.admin_sections === 'object');

export function sectionAccess(user, key) {
  if (user?.role === 'admin') return { view: true, edit: true };
  if (!hasSectionsConfig(user)) return { view: false, edit: false };
  const row = user.permissions.admin_sections[key] || {};
  const edit = Boolean(row.edit);
  return { view: Boolean(row.view) || edit, edit };
}

const sectionOfCard = (cardId) => ADMIN_SECTIONS.find((s) => s.cards.includes(cardId))?.key || null;

// هل الكارت ده يظهر للشخص في لوحة الإدارة؟ (السوبر أدمن أو شخص من غير إعداد أقسام = السلوك القديم)
export function cardVisibleFor(user, cardId, { canExtractSheet = false } = {}) {
  if (user?.role === 'admin' || !hasSectionsConfig(user)) return true;
  if (cardId === 'master_sheet') return canExtractSheet;
  if (cardId === 'setup_hub') return sectionAccess(user, 'users').view || sectionAccess(user, 'cards').view;
  const sec = sectionOfCard(cardId);
  return sec ? sectionAccess(user, sec).view : false; // الصلاحيات واللوجات وفحص الداتابيز للسوبر أدمن بس
}
