import { supabase } from './supabase';

// ربط الخدمات بالأشخاص في جدول service_assignments (بالـ id): أمين / مساعد / خادم / كاهن / مخدوم.
// الأسماء المكتوبة بتتحوّل لحسابات بمطابقة الاسم الكامل؛ اللي ما لقيناهوش بيرجع في unmatched.
const norm = (s) => String(s || '').trim().replace(/\s+/g, ' ').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').toLowerCase();
const splitNames = (s) => String(s || '').split(/[,،\n]/).map(norm).filter(Boolean);

export function resolveUsers(names, users = []) {
  const byName = new Map();
  users.forEach((u) => {
    const k = norm(u.full_name);
    if (!k) return;
    byName.set(k, byName.has(k) ? null : u); // اسم مكرر = غامض، ما نربطوش
  });
  const found = []; const unmatched = [];
  const origs = new Map();
  names.forEach((x) => { const k = norm(x); if (k && !origs.has(k)) origs.set(k, String(x).trim()); });
  origs.forEach((orig, n) => {
    const u = byName.get(n);
    if (u) found.push(u); else unmatched.push(byName.has(n) ? `${orig} (اسم مكرر)` : orig);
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
const svcKey = (t) => norm(t).replace(/^(خدمه|الاجتماع|اجتماع)\s+/, '').replace(/^ال/, '');
// "ابتدائي" = "خدمه ابتدائي" ، "أولى ثانوي" تتبع "خدمه ثانوي" (كلمة الخدمة لازم تكون 4 حروف فأكتر)
const svcMatch = (groupName, written) => {
  const a = svcKey(groupName); const b = svcKey(written);
  return norm(groupName) === norm(written) || a === b || (a.length >= 4 && ` ${b} `.includes(` ${a} `));
};
const csv = (s) => String(s || '').split(/[,،]/).map(norm).filter(Boolean);

// شخص (مخدوم / خادم / كاهن): نربطه بالخدمات (detailed_stage) والفصول (assigned_class) المسجلة في حسابه،
// ونربط أولياء أمره (father/mother/parent) بنفس الخدمة والفصل عشان يشوفوها.
// أمين/مساعد الفصل وكاهن الفصل بيتحددوا من شاشة الخدمة، فما بنلمسهمش هنا.
export async function syncUserAssignments({ user, groups = [], classes = [] }) {
  if (!user?.id) return { error: null, linked: 0 };
  const isPriest = user.role === 'priest';
  const role = isPriest ? 'priest' : SERVANT_ROLE_SET.has(user.role) ? 'servant' : 'member';
  const names = new Set(csv(user.detailed_stage));
  if (isPriest) {
    const sup = user.permissions?.supervised_services;
    (Array.isArray(sup) ? sup : []).forEach((x) => names.add(norm(x)));
  }
  const classNames = new Set(csv(user.assigned_class));
  const rows = [];
  groups.forEach((g) => {
    const listed = role === 'servant' && csv(g.servants_names).includes(norm(user.full_name));
    if ([...names].some((n) => svcMatch(g.group_name, n)) || listed) rows.push({ group_id: g.id, class_id: null, user_id: user.id, role });
  });
  if (!isPriest) {
    classes.forEach((c) => {
      if (classNames.has(norm(c.class_name))) {
        const g = groups.find((x) => norm(x.group_name) === norm(c.stage_name));
        rows.push({ group_id: g?.id || null, class_id: c.id, user_id: user.id, role });
      }
    });
  }
  const seen = new Set();
  const uniq = rows.filter((r) => { const k = `${r.group_id}|${r.class_id}`; return !seen.has(k) && seen.add(k); });

  // أدوار إضافية في خدمات تانية (من فورم الحساب)
  const extras = [];
  (Array.isArray(user.permissions?.extra_assignments) ? user.permissions.extra_assignments : []).forEach((e) => {
    if (!['member', 'servant', 'vice', 'head', 'priest', 'guardian', 'worker'].includes(e?.role)) return;
    const c = e.class_name ? classes.find((x) => norm(x.class_name) === norm(e.class_name)) : null;
    const g = (e.group_name && groups.find((x) => svcMatch(x.group_name, e.group_name))) || (c && groups.find((x) => norm(x.group_name) === norm(c.stage_name))) || null;
    if (!g && !c) return;
    extras.push({ group_id: g?.id || null, class_id: c?.id || null, user_id: user.id, role: e.role, source: 'extra' });
  });

  // مسح القديم: صفوف الشخص (مخدوم/خادم، أو كاهن على مستوى الخدمة) + صفوف أولياء أمره
  const d1 = await supabase.from('service_assignments').delete().eq('user_id', user.id).in('role', ['member', 'servant']);
  if (d1.error) return { error: d1.error, missingTable: isMissingTable(d1.error), linked: 0 };
  if (isPriest) {
    const d2 = await supabase.from('service_assignments').delete().eq('user_id', user.id).eq('role', 'priest').is('class_id', null);
    if (d2.error) return { error: d2.error, linked: 0 };
  }
  const d0 = await supabase.from('service_assignments').delete().eq('user_id', user.id).eq('source', 'extra');
  if (d0.error && !/source/i.test(d0.error.message || '')) return { error: d0.error, linked: 0 };
  const d3 = await supabase.from('service_assignments').delete().eq('child_id', user.id);
  if (d3.error) return { error: d3.error, linked: 0 };

  const all = [...uniq];
  const seenX = new Set(all.map((r) => `${r.group_id}|${r.class_id}|${r.role}`));
  extras.forEach((r) => { const k = `${r.group_id}|${r.class_id}|${r.role}`; if (!seenX.has(k)) { seenX.add(k); all.push(r); } });
  if (role === 'member') {
    const parentIds = [...new Set([user.father_id, user.mother_id, user.parent_id].filter(Boolean).map(String))]
      .filter((id) => id !== String(user.id));
    parentIds.forEach((pid) => uniq.forEach((r) => all.push({ group_id: r.group_id, class_id: r.class_id, user_id: pid, role: 'guardian', child_id: user.id })));
  }
  if (all.length) {
    const { error } = await supabase.from('service_assignments').insert(all);
    if (error) return { error, missingTable: isMissingTable(error), linked: 0 };
  }
  return { error: null, linked: all.length };
}
