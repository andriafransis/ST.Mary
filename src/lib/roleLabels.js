import { useEffect, useState } from 'react';
import { supabase } from './supabase';

// مسميات الأدوار (الصفة / الدور) — يديرها السوبر أدمن من التطبيق.
// الدور الأساسي (role) هو اللي بيحدد الشاشات والصلاحيات، فالمسميات الجديدة بتتبني فوق دور أساسي.
// الشكل: { builtins: { member: { label, hidden } ... }, custom: [{ id, label, base }] }
const KIND = 'role_labels';

export const BUILTIN_ROLES = [
  { key: 'member', label: 'مخدوم' },
  { key: 'servant', label: 'خادم' },
  { key: 'head_servant', label: 'خادم (أمين خدمة)' },
  { key: 'vice_head_servant', label: 'خادم (مساعد أمين خدمة)' },
  { key: 'parent', label: 'ولي أمر' },
  { key: 'worker', label: 'عامل (كنيسة)' },
  { key: 'priest', label: 'أب كاهن' },
  { key: 'admin', label: 'سوبر أدمن' }
];
// الأدوار الأساسية اللي ينفع نبني عليها مسمى جديد
export const BASE_ROLE_CHOICES = BUILTIN_ROLES;
const EMPTY = { builtins: {}, custom: [] };
const VALID_BASE = new Set(BUILTIN_ROLES.map((r) => r.key));

let cache = null;
const listeners = new Set();
const emit = () => listeners.forEach((fn) => fn(cache));

export const sanitizeRoleLabels = (raw) => {
  const b = {};
  BUILTIN_ROLES.forEach(({ key }) => {
    const v = raw?.builtins?.[key] || {};
    const label = String(v.label || '').trim().slice(0, 40);
    if (label || v.hidden) b[key] = { ...(label ? { label } : {}), ...(v.hidden && key !== 'admin' ? { hidden: true } : {}) };
  });
  const seen = new Set();
  const custom = (Array.isArray(raw?.custom) ? raw.custom : []).map((c) => ({
    id: String(c?.id || Math.random().toString(36).slice(2, 9)).slice(0, 30),
    label: String(c?.label || '').trim().slice(0, 40),
    base: VALID_BASE.has(c?.base) ? c.base : 'servant'
  })).filter((c) => c.label && !seen.has(c.label) && seen.add(c.label));
  return { builtins: b, custom };
};

export async function loadRoleLabels() {
  try {
    const { data, error } = await supabase.from('church_public_content').select('id,body').eq('kind', KIND)
      .order('created_at', { ascending: true }).limit(1);
    cache = !error && data?.[0]?.body ? sanitizeRoleLabels(JSON.parse(data[0].body)) : EMPTY;
  } catch { cache = EMPTY; }
  emit();
  return cache;
}

export async function saveRoleLabels(cfg) {
  const next = sanitizeRoleLabels(cfg);
  const body = JSON.stringify(next);
  const { data: rows, error: readErr } = await supabase.from('church_public_content').select('id').eq('kind', KIND)
    .order('created_at', { ascending: true }).limit(1);
  if (readErr) return { error: readErr };
  const res = rows?.[0]?.id
    ? await supabase.from('church_public_content').update({ body }).eq('id', rows[0].id)
    : await supabase.from('church_public_content').insert([{ kind: KIND, title: KIND, body, location: 'hidden', sort_order: 0 }]);
  if (!res.error) { cache = next; emit(); }
  return { error: res.error || null, cfg: next };
}

export function useRoleLabels() {
  const [cfg, setCfg] = useState(cache || EMPTY);
  useEffect(() => {
    listeners.add(setCfg);
    if (!cache) loadRoleLabels(); else setCfg(cache);
    return () => { listeners.delete(setCfg); };
  }, []);
  return cfg;
}

export const builtinLabel = (cfg, key) => cfg?.builtins?.[key]?.label || BUILTIN_ROLES.find((r) => r.key === key)?.label || key;

// الخيارات اللي تظهر في قايمة الدور: { value, label, base, customId }
// currentRole/currentCustomId بيتضافوا حتى لو مخفيين عشان الحساب الحالي ما يتغيرش بالغلط
export function getRoleOptions(cfg, { currentRole, currentCustomId } = {}) {
  const out = [];
  BUILTIN_ROLES.forEach(({ key }) => {
    if (cfg?.builtins?.[key]?.hidden && key !== currentRole) return;
    out.push({ value: key, label: builtinLabel(cfg, key), base: key, customId: '' });
  });
  (cfg?.custom || []).forEach((c) => out.push({ value: `custom:${c.id}`, label: c.label, base: c.base, customId: c.id }));
  if (currentCustomId && !(cfg?.custom || []).some((c) => c.id === currentCustomId)) { /* مسمى اتمسح: بيرجع للدور الأساسي */ }
  return out;
}

// قيمة القايمة للحساب: مسمى مخصص لو متسجّل، وإلا الدور الأساسي
export function selectValueFor(cfg, role, perms) {
  const id = perms?.custom_role_id;
  if (id && (cfg?.custom || []).some((c) => c.id === id && c.base === role)) return `custom:${id}`;
  return role;
}

// اسم العرض لحساب: المسمى المخصص ← اسم الدور (بعد إعادة التسمية)
export const roleDisplayLabel = (cfg, role, perms) => {
  const c = perms?.custom_role_id ? (cfg?.custom || []).find((x) => x.id === perms.custom_role_id) : null;
  return c?.label || perms?.custom_role_label || builtinLabel(cfg, role);
};
