import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from './demoSeed';
import { resetDemo } from './fakeSupabase';

const SAVED_USER_KEY = 'church_app_logged_user_id';
const IDS = { demo: 'u14', priest: 'u2', servant: 'u3', member: 'u4', parent: 'u7' };

function loginAs(username) {
  try {
    localStorage.setItem(SAVED_USER_KEY, IDS[username]);
    localStorage.removeItem('church_last_screen');
  } catch { /* ignore */ }
  window.location.href = window.location.pathname;
}

function logoutDemo() {
  try { localStorage.removeItem(SAVED_USER_KEY); localStorage.removeItem('church_last_screen'); } catch { /* ignore */ }
  window.location.href = window.location.pathname;
}

function DemoBanner() {
  const [open, setOpen] = useState(() => {
    try { return !localStorage.getItem(SAVED_USER_KEY); } catch { return true; }
  });

  return (
    <div dir="rtl" style={{ fontFamily: 'Cairo, sans-serif' }}>
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="fixed z-[9999] left-2 bottom-[92px] md:bottom-4 rounded-full bg-[#7a1c24]/95 text-white text-xs font-bold px-3 py-1.5 shadow-lg border border-[#d9b76a]"
        >
          تجريبي · تبديل
        </button>
      )}
      {open && (
        <div className="fixed inset-0 z-[9999] bg-black/50 flex items-end md:items-center justify-center p-3" onClick={() => setOpen(false)}>
          <div className="w-full max-w-md rounded-2xl bg-[#fbf8f1] border border-[#d9b76a] shadow-2xl overflow-hidden" onClick={e => e.stopPropagation()}>
            <div className="bg-gradient-to-l from-[#5c1319] via-[#7a1c24] to-[#32060a] text-white px-5 py-4">
              <div className="text-lg font-bold">نسخة تجريبية من منظومة الكنيسة</div>
              <div className="text-sm text-white/85 mt-1 leading-relaxed">
                كل البيانات هنا وهمية، ومفيش أي اتصال بقاعدة بيانات حقيقية. أي تعديل بتعمله بيتحفظ على جهازك بس.
              </div>
            </div>
            <div className="p-4 space-y-2">
              <div className="text-sm font-bold text-[#5c1319]">ادخل كـ:</div>
              <div className="grid grid-cols-2 gap-2">
                {DEMO_ACCOUNTS.map(a => (
                  <button key={a.username} onClick={() => loginAs(a.username)}
                    className="rounded-xl border border-[#e5d3a8] bg-white hover:bg-[#f6eedc] px-3 py-2.5 text-right">
                    <div className="font-bold text-[#3a0c10] text-sm">{a.label}</div>
                    <div className="text-xs text-gray-600 mt-0.5" dir="ltr" style={{ textAlign: 'right' }}>{a.username} / {DEMO_PASSWORD}</div>
                  </button>
                ))}
              </div>
              <div className="text-xs text-gray-600 leading-relaxed pt-1">
                ممكن كمان تدخل من شاشة الدخول العادية بنفس اسم المستخدم وكلمة السر <b dir="ltr">{DEMO_PASSWORD}</b>، أو تجرب "حساب جديد".
              </div>
              <div className="flex gap-2 pt-2">
                <button onClick={logoutDemo} className="flex-1 rounded-xl border border-gray-300 bg-white py-2 text-sm font-bold text-gray-700">الصفحة العامة</button>
                <button onClick={() => { if (window.confirm('ترجيع الديمو لبياناته الأصلية؟')) { resetDemo(); logoutDemo(); } }}
                  className="flex-1 rounded-xl border border-[#7a1c24] bg-white py-2 text-sm font-bold text-[#7a1c24]">إعادة الديمو</button>
                <button onClick={() => setOpen(false)} className="flex-1 rounded-xl bg-[#7a1c24] py-2 text-sm font-bold text-white">إغلاق</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function mountDemoBanner() {
  const el = document.createElement('div');
  el.id = 'demo-banner-root';
  document.body.appendChild(el);
  createRoot(el).render(<DemoBanner />);
}
