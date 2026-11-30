import { escapeHtml } from './richText';

export { escapeHtml };

const BASE = `
@page { size: A4 portrait; margin: 10mm; }
* { box-sizing: border-box; }
table { width: 100%; border-collapse: collapse; }
thead { display: table-header-group; }
tr { break-inside: avoid; page-break-inside: avoid; }
th, td { word-break: break-word; overflow-wrap: anywhere; }
html, body { margin: 0; padding: 0; }
body { font-family: 'Cairo', Tahoma, Arial, sans-serif; color: #111827; direction: rtl; font-size: 12px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.bar { position: sticky; top: 0; background: #111827; color: #fff; padding: 8px 12px; display: flex; gap: 10px; align-items: center; justify-content: space-between; font-size: 12px; z-index: 5; }
.bar button { background: #d4a63a; border: 0; border-radius: 8px; padding: 6px 14px; font-weight: 900; cursor: pointer; font-family: inherit; }
@media print { .bar { display: none; } }
`;

// يفتح نافذة طباعة مستقلة ونظيفة (من غير أي حاجة من شاشات البرنامج) ويشغّل الطباعة.
const HEAD_CSS = `\nthead th { text-align: center !important; font-weight: 900 !important; font-size: 1.08em; vertical-align: middle; }\n`;

// شاشة المعاينة بتتعرض كورقة A4 حقيقية (طولي 210mm / عرضي 297mm) وبتتصغّر تلقائيًا لو الشاشة أضيق
const SCREEN_CSS = `
@media screen {
  body { background: #4b5563; }
  .sheet { background: #fff; margin: 14px auto; box-shadow: 0 4px 24px rgba(0,0,0,.4); overflow: hidden; }
}
@media print {
  body { background: #fff; }
  .sheet { width: auto !important; padding: 0 !important; margin: 0 !important; box-shadow: none !important; zoom: 1 !important; }
}
`;

export function openPrintWindow(title, bodyHtml, css = '') {
  const w = window.open('', '_blank');
  if (!w) {
    alert('المتصفح منع نافذة الطباعة. اسمح بالنوافذ المنبثقة لهذا الموقع وجرّب تاني.');
    return false;
  }
  const landscape = /size\s*:\s*A4\s+landscape/i.test(css);
  const mm = Number((css.match(/margin\s*:\s*(\d+)mm/i) || [])[1] || 10);
  const widthMm = landscape ? 297 : 210;
  const sheetStyle = `width:${widthMm}mm;padding:${mm}mm;`;
  const sheetPx = Math.round(widthMm * 3.7795);
  w.document.write(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap">
<style>${BASE}${css}${HEAD_CSS}${SCREEN_CSS}</style></head><body>
<div class="bar"><span>معاينة الطباعة (A4 ${landscape ? 'عرضي' : 'طولي'}) — اختار "حفظ كـ PDF" من نافذة الطباعة</span><button onclick="window.print()">🖨️ طباعة / حفظ PDF</button></div>
<div class="sheet" style="${sheetStyle}">${bodyHtml}</div>
<script>
(function(){
  var sh=document.querySelector('.sheet');
  function fit(){ var z=Math.min(1,(window.innerWidth-16)/${sheetPx}); sh.style.zoom=z; }
  fit(); window.addEventListener('resize',fit);
  window.onbeforeprint=function(){ sh.style.zoom=1; };
  window.onafterprint=fit;
  window.onload=function(){ setTimeout(function(){ window.print(); },700); };
})();
<\/script>
</body></html>`);
  w.document.close();
  return true;
}
