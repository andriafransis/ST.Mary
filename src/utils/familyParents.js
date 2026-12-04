// تحديد أب وأم أي ابن/ابنة من أكتر من مصدر بالترتيب:
// 1) الحساب المربوط (father_id / mother_id / parent_id حسب نوع ولي الأمر)
// 2) الأخوات/الإخوة (نفس ولي الأمر) لو الحساب مش مربوط على الابن ده بالذات
// 3) اسم الزوج/الزوجة المسجّل على حساب الطرف التاني
// 4) النص المكتوب وقت التسجيل (آخر حل، وممكن يبقى ناقص أو غلط)
const byId = (users, id) => (id ? users.find((u) => String(u.id) === String(id)) : null);
const sameFamily = (a, b) => {
  const ids = (m) => [m.parent_id, m.father_id, m.mother_id].filter(Boolean).map(String);
  const bi = new Set(ids(b));
  return ids(a).some((x) => bi.has(x));
};
const gtype = (u) => String(u?.guardian_type || '').toLowerCase();

function directParents(member, users) {
  const pid = byId(users, member.parent_id);
  let father = byId(users, member.father_id);
  let mother = byId(users, member.mother_id);
  if (!father && pid && gtype(pid) === 'father') father = pid;
  if (!mother && pid && gtype(pid) === 'mother') mother = pid;
  return { father, mother };
}

export function resolveParents(member, users = []) {
  let { father, mother } = directParents(member, users);
  let viaSibling = false;
  if (!father || !mother) {
    const sibs = users.filter((u) => u.role === 'member' && String(u.id) !== String(member.id) && sameFamily(member, u));
    for (const s of sibs) {
      const d = directParents(s, users);
      if (!father && d.father) { father = d.father; viaSibling = true; }
      if (!mother && d.mother) { mother = d.mother; viaSibling = true; }
    }
  }
  const fromAccount = (acc, role) => (acc ? { name: acc.full_name || '', phone: acc.phone || '', linked: true, src: viaSibling ? 'sibling' : 'account', id: acc.id, role } : null);
  let f = fromAccount(father, 'father');
  let m = fromAccount(mother, 'mother');
  if (!f && mother && mother.spouse_name) f = { name: mother.spouse_name, phone: mother.spouse_phone || '', linked: false, src: 'spouse' };
  if (!m && father && father.spouse_name) m = { name: father.spouse_name, phone: father.spouse_phone || '', linked: false, src: 'spouse' };
  if (!f && (member.father_full_name || member.father_phone)) f = { name: member.father_full_name || '', phone: member.father_phone || '', linked: false, src: 'typed' };
  if (!m && (member.mother_full_name || member.mother_phone)) m = { name: member.mother_full_name || '', phone: member.mother_phone || '', linked: false, src: 'typed' };
  return { father: f, mother: m };
}
