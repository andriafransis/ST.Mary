// في نسخة الديمو مفيش service worker ولا تحديث تلقائي
export function registerSW() { return () => Promise.resolve(); }
