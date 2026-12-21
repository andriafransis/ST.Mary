import { registerSW } from 'virtual:pwa-register';

/* ───────────────────────────────────────────────────────────────
   تحديث تلقائي للتطبيق عند كل الناس
   - البرنامج بيسأل السيرفر كل دقيقة، وكمان كل ما الشاشة ترجع تتفتح،
     هل فيه نسخة جديدة اتنشرت؟
   - لو فيه: النسخة الجديدة بتتنزل في الخلفية، وبتتطبق فورًا
     لو المستخدم مش بيكتب حاجة دلوقتي. لو بيكتب، بيظهر له شريط صغير
     "فيه تحديث جديد" وبيتطبق أول ما يسيب الشاشة أو يضغط عليه.
   ─────────────────────────────────────────────────────────────── */

const CHECK_EVERY_MS = 60 * 1000;
const IDLE_MS = 20 * 1000;

let lastInput = Date.now();
let pendingUpdate = null;

function userIsBusy() {
  const el = document.activeElement;
  const typing = el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
  const modalOpen = Boolean(document.querySelector('[role="dialog"], .fixed.inset-0'));
  return typing || modalOpen || Date.now() - lastInput < IDLE_MS;
}

function showBanner(apply) {
  if (document.getElementById('pwa-update-banner')) return;
  const b = document.createElement('button');
  b.id = 'pwa-update-banner';
  b.type = 'button';
  b.dir = 'rtl';
  b.textContent = 'فيه تحديث جديد للبرنامج — اضغط هنا للتحديث';
  b.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(84px + env(safe-area-inset-bottom));z-index:99999;padding:10px 18px;border-radius:14px;border:1px solid rgba(214,178,106,.7);background:#5c1319;color:#f8efdc;font:700 14px Cairo,system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.3);cursor:pointer;max-width:92vw';
  b.addEventListener('click', apply);
  document.body.appendChild(b);
}

function tryApply() {
  if (!pendingUpdate) return;
  if (document.visibilityState === 'hidden' || !userIsBusy()) {
    const go = pendingUpdate;
    pendingUpdate = null;
    go(true); // بيفعّل النسخة الجديدة ويعمل ريلود
  }
}

export function setupAutoUpdate() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => window.addEventListener(ev, () => { lastInput = Date.now(); }, { passive: true, capture: true }));

  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      pendingUpdate = updateSW;
      showBanner(() => { pendingUpdate = null; updateSW(true); });
      tryApply();
    },
    onRegisteredSW(swUrl, registration) {
      if (!registration) return;
      const check = () => {
        if (!navigator.onLine) return;
        registration.update().catch(() => {});
      };
      setInterval(check, CHECK_EVERY_MS);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') check();
        tryApply();
      });
      window.addEventListener('online', check);
    }
  });

  // لو المستخدم كان مشغول، نجرب نطبق التحديث كل شوية
  setInterval(tryApply, 10 * 1000);
}
