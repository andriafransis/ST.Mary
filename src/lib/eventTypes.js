import { makeConfigList } from './configList';

// أنواع مواعيد الكنيسة (قداس، عشية...). الأدمن بيعدّلها؛ القيم دي بتظهر بس قبل أول حفظ.
const list = makeConfigList('event_types', ['قداس إلهي', 'عشية وتسبحة', 'اجتماع عام', 'نهضة / مناسبة']);
export const loadEventTypes = list.load;
export const saveEventTypes = list.save;
export const useEventTypes = list.use;
