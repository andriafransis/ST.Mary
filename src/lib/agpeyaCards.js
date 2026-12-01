import { useEffect, useState } from 'react';
import { supabase } from './supabase';

// كروت الأجبية: لكل ساعة قايمة كروت، وكل كارت ليه تابات (نص الصلاة / ماذا تصلي ...).
// الشكل: { hours: { baker: [ { id, title, icon, color, image, tabs: [{ id, title, body }] } ] } }
const EMPTY = { hours: {} };

export const CARD_COLORS = {
  burgundy: { label: 'نبيتي', a: '#7a1c24', b: '#a8404b' },
  wine: { label: 'نبيتي غامق', a: '#5c1319', b: '#8a2630' },
  rose: { label: 'وردي', a: '#94303a', b: '#c0646c' },
  gold: { label: 'ذهبي', a: '#a87b1f', b: '#d4a63a' },
  olive: { label: 'زيتي', a: '#4d5a1f', b: '#7a8a35' },
  brown: { label: 'بني', a: '#5a3a22', b: '#8a5a3a' },
  teal: { label: 'تركواز', a: '#1f5f5b', b: '#3a8a85' },
  navy: { label: 'كحلي', a: '#1e3a5f', b: '#3a5f8a' }
};

export const newId = (p = 'c') => `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

export const sanitizeCards = (raw) => {
  const hours = {};
  Object.entries(raw?.hours || {}).forEach(([hk, list]) => {
    if (!Array.isArray(list)) return;
    hours[String(hk).slice(0, 40)] = list.map((c) => ({
      id: String(c?.id || newId()),
      title: String(c?.title || 'كارت').slice(0, 80),
      icon: String(c?.icon || '🙏').slice(0, 8),
      color: CARD_COLORS[c?.color] ? c.color : 'burgundy',
      image: typeof c?.image === 'string' ? c.image.slice(0, 600000) : '',
      // ref: كارت مشترك — بيعرض محتوى كارت تاني (الأصل) ويتحدّث لما الأصل يتعدّل
      ref: c?.ref?.group && c?.ref?.card ? { group: String(c.ref.group).slice(0, 60), card: String(c.ref.card).slice(0, 80) } : null,
      tabs: (Array.isArray(c?.tabs) && c.tabs.length ? c.tabs : [{ title: 'النص', body: '' }]).map((t) => ({
        id: String(t?.id || newId('t')), title: String(t?.title || 'النص').slice(0, 40), body: String(t?.body || '')
      }))
    }));
  });
  return { hours };
};

// مخزن كروت عام: كل "مجموعة" (ساعة / كتاب طقسي / ...) ليها قايمة كروت
export function createCardStore(KIND) {
  let cache = null;
  const listeners = new Set();
  const emit = () => listeners.forEach((fn) => fn(cache));

  async function load() {
    try {
      const { data, error } = await supabase.from('church_public_content').select('id,body').eq('kind', KIND)
        .order('created_at', { ascending: true }).limit(1);
      cache = !error && data?.[0]?.body ? sanitizeCards(JSON.parse(data[0].body)) : EMPTY;
    } catch { cache = EMPTY; }
    emit();
    return cache;
  }

  async function saveGroup(groupKey, cards) {
    const base = cache || (await load());
    const next = sanitizeCards({ hours: { ...base.hours, [groupKey]: cards } });
    const body = JSON.stringify(next);
    const { data: rows, error: readErr } = await supabase.from('church_public_content').select('id').eq('kind', KIND)
      .order('created_at', { ascending: true }).limit(1);
    if (readErr) return { error: readErr };
    const res = rows?.[0]?.id
      ? await supabase.from('church_public_content').update({ body }).eq('id', rows[0].id)
      : await supabase.from('church_public_content').insert([{ kind: KIND, title: KIND, body, location: 'hidden', sort_order: 0 }]);
    if (!res.error) { cache = next; emit(); }
    return { error: res.error || null };
  }

  function useCards() {
    const [cfg, setCfg] = useState(cache || EMPTY);
    useEffect(() => {
      listeners.add(setCfg);
      if (!cache) load(); else setCfg(cache);
      return () => { listeners.delete(setCfg); };
    }, []);
    return cfg;
  }
  return { load, saveGroup, useCards };
}

export const agpeyaStore = createCardStore('agpeya_cards');
export const loadAgpeyaCards = agpeyaStore.load;
export const saveHourCards = agpeyaStore.saveGroup;
export const useAgpeyaCards = agpeyaStore.useCards;
export const liturgyStore = createCardStore('liturgy_cards');
export const katamerosStore = createCardStore('katameros_cards');
