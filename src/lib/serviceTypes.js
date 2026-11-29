import { makeConfigList } from './configList';

// أنواع الخدمات (مدارس أحد، دراسة كتاب، عامة...). الأدمن بيديرها بنفسه ومفيش أنواع جاهزة.
const list = makeConfigList('service_types', []);
export const loadServiceTypes = list.load;
export const saveServiceTypes = list.save;
export const useServiceTypes = list.use;
