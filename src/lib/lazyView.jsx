import { lazy, Suspense } from 'react';

// تحميل الشاشات الثقيلة عند الحاجة فقط (بيصغّر الملف الأولي ويسرّع فتح الصفحة).
// بيرجع مكوّن عادي بنفس الـ props، وفيه Suspense بمؤشر تحميل صغير.
export function lazyView(importer) {
  const C = lazy(importer);
  return function LazyView(props) {
    return (
      <Suspense fallback={<div className="p-6 text-center text-xs font-bold text-gray-400">جاري التحميل...</div>}>
        <C {...props} />
      </Suspense>
    );
  };
}
