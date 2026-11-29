import { escapeHtml } from './richText';

export { escapeHtml };

const BASE = `
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body { font-family: 'Cairo', Tahoma, Arial, sans-serif; color: #111827; direction: rtl; font-size: 12px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.bar { position: sticky; top: 0; background: #111827; color: #fff; padding: 8px 12px; display: flex; gap: 10px; align-items: center; justify-content: space-between; font-size: 12px; z-index: 5; }
.bar button { background: #d4a63a; border: 0; border-radius: 8px; padding: 6px 14px; font-weight: 900; cursor: pointer; font-family: inherit; }
@media print { .bar { display: none; } }
`;

// يفتح نافذة طباعة مستقلة ونظيفة (من غير أي حاجة من شاشات البرنامج) ويشغّل الطباعة.
const HEAD_CSS = `\nthead th { text-align: center !important; font-weight: 900 !important; font-size: 1.08em; vertical-align: middle; }\n`;

export function openPrintWindow(title, bodyHtml, css = '') {
  const w = window.open('', '_blank');
  if (!w) {
    alert('المتصفح منع نافذة الطباعة. اسمح بالنوافذ المنبثقة لهذا الموقع وجرّب تاني.');
    return false;
  }
  w.document.write(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap">
<style>${BASE}${css}${HEAD_CSS}</style></head><body>
<div class="bar"><span>معاينة الطباعة — اختار "حفظ كـ PDF" من نافذة الطباعة</span><button onclick="window.print()">🖨️ طباعة / حفظ PDF</button></div>
${bodyHtml}
<script>window.onload=function(){setTimeout(function(){window.print()},700)}<\/script>
</body></html>`);
  w.document.close();
  return true;
}
