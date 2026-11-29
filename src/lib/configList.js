import { useEffect, useState } from 'react';
import { supabase } from './supabase';

// قائمة إعدادات يديرها الأدمن (أنواع خدمات / مواعيد...) متخزنة في church_public_content بصف kind ثابت.
// defaults: بتُستخدم فقط لو الأدمن لسه ماحفظش القائمة أبداً.
export function makeConfigList(kind, defaults = []) {
  let cache = null;
  const listeners = new Set();
  const clean = (list) => {
    const seen = new Set();
    return (Array.isArray(list) ? list : [])
      .map((x) => String(x || '').trim())
      .filter((x) => x && !seen.has(x) && seen.add(x));
  };
  const emit = () => listeners.forEach((fn) => fn(cache));

  const load = async () => {
    try {
      const { data, error } = await supabase
        .from('church_public_content').select('id,body').eq('kind', kind)
        .order('created_at', { ascending: true }).limit(1);
      cache = !error && data?.[0]?.body ? clean(JSON.parse(data[0].body)) : defaults;
    } catch { cache = defaults; }
    emit();
    return cache;
  };

  const save = async (list) => {
    const next = clean(list);
    const body = JSON.stringify(next);
    const { data: rows, error: readErr } = await supabase
      .from('church_public_content').select('id').eq('kind', kind)
      .order('created_at', { ascending: true }).limit(1);
    if (readErr) return { error: readErr };
    const res = rows?.[0]?.id
      ? await supabase.from('church_public_content').update({ body }).eq('id', rows[0].id)
      : await supabase.from('church_public_content').insert([{ kind, title: kind, body, location: 'hidden', sort_order: 0 }]);
    if (!res.error) { cache = next; emit(); }
    return { error: res.error || null, list: next };
  };

  const use = () => {
    const [list, setList] = useState(cache || defaults);
    useEffect(() => {
      listeners.add(setList);
      if (!cache) load(); else setList(cache);
      return () => { listeners.delete(setList); };
    }, []);
    return list;
  };

  return { load, save, use };
}
