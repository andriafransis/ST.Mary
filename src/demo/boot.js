/* تشغيل نسخة الديمو فقط (vite build --mode demo).
   في النسخة الحقيقية الملف ده بيتشال كله وقت البناء. */
if (import.meta.env.MODE === 'demo') {
  // نفصل تخزين الديمو عن البرنامج الحقيقي (نفس الدومين) عشان ميخرجش حد من حسابه الحقيقي
  try {
    const P = 'demo:';
    const ls = window.localStorage;
    const raw = {
      get: Storage.prototype.getItem, set: Storage.prototype.setItem,
      rm: Storage.prototype.removeItem, key: Storage.prototype.key
    };
    Storage.prototype.getItem = function (k) { return raw.get.call(this, this === ls ? P + k : k); };
    Storage.prototype.setItem = function (k, v) { return raw.set.call(this, this === ls ? P + k : k, v); };
    Storage.prototype.removeItem = function (k) { return raw.rm.call(this, this === ls ? P + k : k); };
  } catch { /* ignore */ }

  // مفيش إشعارات موبايل حقيقية ولا service worker في الديمو
  try {
    if ('serviceWorker' in navigator) {
      Object.defineProperty(navigator.serviceWorker, 'register', { value: () => Promise.reject(new Error('demo')) });
    }
  } catch { /* ignore */ }

  document.title = 'نسخة تجريبية — منظومة الكنيسة';
  import('./DemoBanner.jsx').then(m => m.mountDemoBanner());
  // اسم الكنيسة والنصوص من كارت "إعدادات الديمو" في البرنامج الحقيقي
  import('./fakeSupabase.js').then(m => m.syncDemoIdentity());
}
