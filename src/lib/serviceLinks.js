import { supabase } from './supabase';

// ربط الخدمات بالأشخاص في جدول service_assignments (بالـ id): أمين / مساعد / خادم / كاهن / مخدوم.
// الأسماء المكتوبة بتتحوّل لحسابات بمطابقة الاسم الكامل؛ اللي ما لقيناهوش بيرجع في unmatched.
const norm = (s) => String(s || '').trim().replace(/\s+/g, ' ');
const splitNames = (s) => String(s || '').split(/[,،\n]/).map(norm).filter(Boolean);

export function resolveUsers(names, users = []) {
  const byName = new Map();
  users.forEach((u) => {
    const k = norm(u.full_name);
    if (!k) return;
    byName.set(k, byName.has(k) ? null : u); // اسم مكرر = غامض، ما نربطوش
  });
  const found = []; const unmatched = [];
  [...new Set(names.map(norm).filter(Boolean))].forEach((n) => {
    const u = byName.get(n);
    if (u) found.push(u); else unmatched.push(byName.has(n) ? `${n} (اسم مكرر)` : n);
  });
  return { found, unmatched };
}

const isMissingTable = (error) => Boolean(error) && (error.code === '42P01' || error.code === 'PGRST205' || /service_assignments/i.test(error.message || ''));

async function replaceRows({ scope, rows }) {
  let del = supabase.from('service_assignments').delete();
  Object.entries(scope).forEach(([k, v]) => { del = v === null ? del.is(k, null) : del.eq(k, v); });
  const { error: delErr } = await del;
  if (delErr) return { error: delErr, missingTable: isMissingTable(delErr) };
  if (!rows.length) return { error: null };
  const { error } = await supabase.from('service_assignments').insert(rows);
  return { error: error || null, missingTable: isMissingTable(error) };
}

// خدمة (service_groups): أمين + مساعد + خدام لكل دفعة (أو للخدمة كلها)
export async function syncGroupAssignments({ group, cohortData, users }) {
  const parts = cohortData
    ? ['boys', 'girls'].map((k) => ({ cohort: k === 'boys' ? 'بنين' : 'بنات', d: cohortData[k] || {} }))
    : [{ cohort: null, d: { head_servant_name: group.head_servant_name, servants_names: group.servants_names } }];
  const rows = []; const unmatched = [];
  parts.forEach(({ cohort, d }) => {
    const add = (names, role) => {
      const r = resolveUsers(names, users);
      unmatched.push(...r.unmatched);
      r.found.forEach((u) => rows.push({ group_id: group.id, class_id: null, user_id: u.id, role, cohort }));
    };
    add([d.head_servant_name], 'head');
    add([d.vice_head_name], 'vice');
    add(splitNames(d.servants_names), 'servant');
  });
  // نفس الشخص ممكن يتكرر في نفس الدور/الدفعة: نشيل التكرار
  const seen = new Set();
  const uniq = rows.filter((r) => { const k = `${r.user_id}|${r.role}|${r.cohort}`; return !seen.has(k) && seen.add(k); });
  const res = await replaceRows({ scope: { group_id: group.id, class_id: null }, rows: uniq });
  return { ...res, linked: uniq.length, unmatched: [...new Set(unmatched)] };
}

// فصل (church_services): أمين + مساعد + كاهن
export async function syncClassAssignments({ cls, groupId = null, users }) {
  if (!cls?.id) return { error: null, linked: 0, unmatched: [] };
  const rows = []; const unmatched = [];
  const add = (names, role) => {
    const r = resolveUsers(names, users);
    unmatched.push(...r.unmatched);
    r.found.forEach((u) => rows.push({ group_id: groupId, class_id: cls.id, user_id: u.id, role }));
  };
  add([cls.head_servant_name], 'head');
  add([cls.vice_head_name], 'vice');
  if (cls.priest_id && users.some((u) => String(u.id) === String(cls.priest_id))) rows.push({ group_id: groupId, class_id: cls.id, user_id: cls.priest_id, role: 'priest' });
  const seen = new Set();
  const uniq = rows.filter((r) => { const k = `${r.user_id}|${r.role}`; return !seen.has(k) && seen.add(k); });
  // الأدوار دي بس (المخدومين بيتديروا من حساباتهم)
  let del = supabase.from('service_assignments').delete().eq('class_id', cls.id).in('role', ['head', 'vice', 'priest']);
  const { error: delErr } = await del;
  if (delErr) return { error: delErr, missingTable: isMissingTable(delErr), linked: 0, unmatched: [] };
  if (uniq.length) {
    const { error } = await supabase.from('service_assignments').insert(uniq);
    if (error) return { error, missingTable: isMissingTable(error), linked: 0, unmatched: [] };
  }
  return { error: null, linked: uniq.length, unmatched: [...new Set(unmatched)] };
}

const SERVANT_ROLE_SET = new Set(['head_servant', 'vice_head_servant', 'servant', 'meeting_servant', 'mercy_servant']);
const csv = (s) => String(s || '').split(/[,،]/).map(norm).filter(Boolean);

// شخص (مخدوم أو خادم): نربطه بالخدمات (detailed_stage) والفصول (assigned_class) المسجلة في حسابه.
// ما بنلمسش أدوار أمين/مساعد/كاهن (دي بتتحدد من شاشة الخدمة).
export async function syncUserAssignments({ user, groups = [], classes = [] }) {
  if (!user?.id) return { error: null, linked: 0 };
  const role = SERVANT_ROLE_SET.has(user.role) ? 'servant' : 'member';
  const rows = [];
  const groupNames = new Set(csv(user.detailed_stage));
  const classNames = new Set(csv(user.assigned_class));
  groups.forEach((g) => {
    const listed = csv(g.servants_names).includes(norm(user.full_name));
    if (groupNames.has(norm(g.group_name)) || (role === 'servant' && listed)) rows.push({ group_id: g.id, class_id: null, user_id: user.id, role });
  });
  classes.forEach((c) => {
    if (classNames.has(norm(c.class_name))) {
      const g = groups.find((x) => norm(x.group_name) === norm(c.stage_name));
      rows.push({ group_id: g?.id || null, class_id: c.id, user_id: user.id, role });
    }
  });
  const seen = new Set();
  const uniq = rows.filter((r) => { const k = `${r.group_id}|${r.class_id}`; return !seen.has(k) && seen.add(k); });
  const { error: delErr } = await supabase.from('service_assignments').delete().eq('user_id', user.id).in('role', ['member', 'servant']);
  if (delErr) return { error: delErr, missingTable: isMissingTable(delErr), linked: 0 };
  if (uniq.length) {
    const { error } = await supabase.from('service_assignments').insert(uniq);
    if (error) return { error, missingTable: isMissingTable(error), linked: 0 };
  }
  return { error: null, linked: uniq.length };
}
