// طباعة شيت الأسر المستترة (PDF من نافذة الطباعة) + تصدير Excel (CSV بترميز UTF-8)
import { escapeHtml } from './richText';
import { FAMILY_SECTIONS, fmtValue, fmtDate } from './familyFields';

const dash = (v) => (v === null || v === undefined || String(v).trim() === '' ? '—' : String(v));
const num = (v) => Number(v) || 0;

export function ageFromDob(dob) {
  if (!dob) return '';
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  let a = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) a -= 1;
  return a >= 0 && a < 120 ? a : '';
}

export function childrenText(f) {
  return (f.children || [])
    .map(c => {
      const age = ageFromDob(c.dob);
      return `${c.child_name || ''}${age !== '' ? ` (${age} سنة)` : ''}${c.stage ? ` - ${c.stage}` : ''}${c.has_disability ? ` - إعاقة: ${c.disability_details || 'نعم'}` : ''}`;
    })
    .join(' | ');
}

// أعمدة الشيت: label + دالة استخراج القيمة
export function buildColumns({ priestsList = [], attachments = [], confidential = null, users = [], needTypes = [], needLevels = [] } = {}) {
  const cols = [
    { key: 'case', label: 'رقم الحالة', w: 52, get: f => f.case_number },
    { key: 'name', label: 'اسم رب الأسرة', w: 140, get: f => f.head_name, strong: true },
    { key: 'phone', label: 'التليفون', w: 92, get: f => f.phone },
    { key: 'dob', label: 'تاريخ الميلاد', w: 70, get: f => fmtDate(f.dob) },
    { key: 'age', label: 'السن', w: 36, get: f => ageFromDob(f.dob) },
    { key: 'nid', label: 'الرقم القومي', w: 100, get: f => f.national_id },
    { key: 'marital', label: 'الحالة الاجتماعية', w: 70, get: f => f.marital_status },
    { key: 'qual', label: 'المؤهل', w: 80, get: f => f.head_qualification },
    { key: 'job', label: 'العمل', w: 90, get: f => f.job },
    { key: 'spouse', label: 'الزوج / الزوجة', w: 130, get: f => f.spouse_full_name },
    { key: 'sphone', label: 'تليفونه/ها', w: 90, get: f => f.spouse_phone },
    { key: 'sjob', label: 'عمله/ها', w: 80, get: f => f.spouse_job },
    { key: 'area', label: 'المنطقة', w: 90, get: f => f.area },
    { key: 'addr', label: 'العنوان بالتفصيل', w: 150, get: f => [f.street, f.building_no && `عمارة ${f.building_no}`, f.floor_no && `دور ${f.floor_no}`, f.apartment_no && `شقة ${f.apartment_no}`, f.landmark, f.address].filter(Boolean).join(' - ') },
    { key: 'housing', label: 'نوع السكن', w: 80, get: f => f.housing },
    { key: 'rent', label: 'الإيجار', w: 60, get: f => num(f.rent_amount), money: true },
    { key: 'income', label: 'الدخل الشهري', w: 70, get: f => num(f.monthly_income), money: true },
    { key: 'incsrc', label: 'مصدر الدخل', w: 90, get: f => f.income_source },
    { key: 'level', label: 'التصنيف', w: 90, get: f => f.poverty_level },
    { key: 'exp', label: 'مصاريف الشهر', w: 70, get: f => num(f.monthly_expenses), money: true },
    { key: 'aid', label: 'الدعم الشهري', w: 70, get: f => (f.needs_monthly_aid ? num(f.monthly_aid_amount) : num(f.monthly_aid_amount)), money: true },
    { key: 'kids', label: 'الأبناء', w: 200, get: f => childrenText(f) },
    { key: 'house', label: 'احتياجات البيت', w: 130, get: f => f.house_needs },
    { key: 'notes', label: 'ملاحظات البحث', w: 150, get: f => f.case_notes },
    { key: 'priest', label: 'الكاهن المسؤول', w: 90, get: f => priestsList.find(p => p.id === f.priest_id)?.full_name },
    { key: 'att', label: 'المرفقات', w: 52, get: f => attachments.filter(a => a.family_id === f.id).length }
  ];
  if (confidential) {
    cols.push(
      {
        key: 'needs', label: 'الاحتياجات (سري)', w: 150, conf: true,
        get: f => Object.entries(confidential[String(f.id)]?.care_profile?.needs || {})
          .filter(([, v]) => v?.on)
          .map(([k, v]) => `${needTypes.find(t => t.key === k)?.label || k} (${needLevels.find(l => l.id === v.level)?.label || 'عادي'})${v.details ? `: ${v.details}` : ''}`)
          .join(' | ')
      },
      {
        key: 'linked', label: 'مرتبط بشخص بالكنيسة (سري)', w: 110, conf: true,
        get: f => users.find(u => u.id === confidential[String(f.id)]?.linked_user_id)?.full_name
      },
      { key: 'follow', label: 'المتابعة القادمة (سري)', w: 80, conf: true, get: f => confidential[String(f.id)]?.care_profile?.next_followup },
      { key: 'private', label: 'ملاحظات خاصة (سري)', w: 160, conf: true, get: f => confidential[String(f.id)]?.care_profile?.private_notes }
    );
  }
  return cols;
}

export function exportCsv(rows, cols, filename = 'families.csv') {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`;
  const lines = [cols.map(c => esc(c.label)).join(',')];
  rows.forEach(f => lines.push(cols.map(c => esc(c.get(f))).join(',')));
  const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

const BASE_CSS = `
@page { size: A4 landscape; margin: 8mm; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body { font-family: 'Cairo', Tahoma, Arial, sans-serif; color: #111827; direction: rtl; font-size: 10px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.hd { display:flex; justify-content:space-between; align-items:center; border-bottom:3px solid #7a1c24; padding-bottom:6px; margin-bottom:8px; }
.hd h1 { margin:0; font-size:17px; color:#7a1c24; font-weight:900; }
.hd .sub { font-size:10px; color:#6b7280; margin-top:2px; }
.conf { background:#fee2e2; color:#991b1b; border:1px solid #fca5a5; border-radius:6px; padding:2px 8px; font-weight:900; font-size:10px; }
.stats { display:flex; gap:6px; flex-wrap:wrap; margin-bottom:8px; }
.stat { border:1px solid #e5e7eb; background:#faf7f2; border-radius:8px; padding:4px 10px; font-size:10px; }
.stat b { color:#7a1c24; font-size:12px; margin-right:4px; }
table { width:100%; border-collapse:collapse; table-layout:auto; }
thead { display: table-header-group; }
th { background:#7a1c24; color:#fff; font-weight:900; padding:5px 4px; border:1px solid #5c1319; font-size:9.5px; text-align:center; }
th.conf { background:#4c1d95; border-color:#3b0764; }
td { border:1px solid #d1d5db; padding:4px; vertical-align:top; font-size:9.5px; line-height:1.55; word-break:break-word; }
td.conf { background:#faf5ff; }
tr { page-break-inside: avoid; }
tbody tr:nth-child(even) td { background:#faf7f2; }
tbody tr:nth-child(even) td.conf { background:#f3e8ff; }
td.strong { font-weight:900; }
td.money { text-align:center; white-space:nowrap; font-weight:700; }
td.c { text-align:center; }
tfoot td { background:#f3f4f6 !important; font-weight:900; }
.ft { margin-top:8px; display:flex; justify-content:space-between; color:#6b7280; font-size:9px; border-top:1px solid #e5e7eb; padding-top:4px; }
.bar { position:sticky; top:0; background:#111827; color:#fff; padding:8px 12px; display:flex; gap:10px; align-items:center; font-size:12px; }
.bar button { background:#d4a63a; border:0; border-radius:8px; padding:6px 14px; font-weight:900; cursor:pointer; font-family:inherit; }
@media print { .bar { display:none; } }
`;

function openWindow(title, bodyHtml, extraCss = '') {
  const w = window.open('', '_blank');
  if (!w) {
    alert('المتصفح منع نافذة الطباعة. اسمح بالنوافذ المنبثقة لهذا الموقع وجرّب تاني.');
    return;
  }
  w.document.write(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap">
<style>${BASE_CSS}${extraCss}\nthead th { text-align: center !important; font-weight: 900 !important; font-size: 1.08em; vertical-align: middle; }</style></head><body>
<div class="bar"><span>معاينة الطباعة — اختار "حفظ كـ PDF" من نافذة الطباعة</span><button onclick="window.print()">🖨️ طباعة / حفظ PDF</button></div>
<div style="padding:6px">${bodyHtml}</div>
<script>window.onload=function(){setTimeout(function(){window.print()},700)}<\/script>
</body></html>`);
  w.document.close();
}

// شيت كامل (أشبه بإكسيل) بكل تفاصيل الأسر
export function printFamiliesSheet(rows, cols, { churchName = 'كنيسة السيدة العذراء مريم بالمطرية', title = 'سجل الأسر المستترة — الشيت الكامل', filterNote = '', confidential = false } = {}) {
  const today = new Date().toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' });
  const sumExp = rows.reduce((s, f) => s + num(f.monthly_expenses), 0);
  const sumAid = rows.reduce((s, f) => s + num(f.monthly_aid_amount), 0);
  const kids = rows.reduce((s, f) => s + (f.children || []).length, 0);
  const head = cols.map(c => `<th class="${c.conf ? 'conf' : ''}" style="min-width:${Math.round((c.w || 60) * 0.78)}px">${escapeHtml(c.label)}</th>`).join('');
  const body = rows.map(f => `<tr>${cols.map(c => {
    const v = c.get(f);
    const cls = [c.conf ? 'conf' : '', c.strong ? 'strong' : '', c.money ? 'money' : '', ['case', 'dob', 'att'].includes(c.key) ? 'c' : ''].join(' ');
    return `<td class="${cls}">${escapeHtml(c.money ? (num(v) ? num(v).toLocaleString('en-US') : '—') : dash(v))}</td>`;
  }).join('')}</tr>`).join('');
  const foot = `<tr>${cols.map((c, i) => {
    if (i === 0) return `<td>الإجمالي</td>`;
    if (c.key === 'exp') return `<td class="money">${sumExp.toLocaleString('en-US')}</td>`;
    if (c.key === 'aid') return `<td class="money">${sumAid.toLocaleString('en-US')}</td>`;
    return '<td></td>';
  }).join('')}</tr>`;
  const html = `
<div class="hd"><div><h1>${escapeHtml(title)}</h1><div class="sub">${escapeHtml(churchName)} • ${escapeHtml(today)}${filterNote ? ' • ' + escapeHtml(filterNote) : ''}</div></div>
${confidential ? '<span class="conf">🔒 سري — للأب الكاهن فقط</span>' : ''}</div>
<div class="stats">
<div class="stat"><b>${rows.length}</b>أسرة</div>
<div class="stat"><b>${kids}</b>طفل/ابن</div>
<div class="stat"><b>${sumExp.toLocaleString('en-US')}</b>إجمالي المصاريف (ج.م)</div>
<div class="stat"><b>${sumAid.toLocaleString('en-US')}</b>إجمالي الدعم المطلوب (ج.م)</div></div>
<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody><tfoot>${foot}</tfoot></table>
<div class="ft"><span>${escapeHtml(churchName)}</span><span>${rows.length} أسرة</span></div>`;
  openWindow(title, html);
}

// ملف أسرة واحدة بالتفصيل (صفحة A4 طولي)
export function printFamilyFile(f, { attachments = [], priestName = '', confidential = null, linkedName = '', needTypes = [], needLevels = [], churchName = 'كنيسة السيدة العذراء مريم بالمطرية' } = {}) {
  const row = (l, v) => `<div class="kv"><span>${escapeHtml(l)}</span><b>${escapeHtml(dash(v))}</b></div>`;
  const needs = Object.entries(confidential?.care_profile?.needs || {}).filter(([, v]) => v?.on);
  const kids = (f.children || []).map((c, i) => `<tr><td class="c">${i + 1}</td><td>${escapeHtml(dash(c.child_name))}</td><td class="c">${escapeHtml(dash(ageFromDob(c.dob)))}</td><td>${escapeHtml(dash(c.stage))}</td><td>${escapeHtml(dash(c.marital_status))}</td><td>${c.has_disability ? escapeHtml(dash(c.disability_details || 'نعم')) : '—'}</td></tr>`).join('');
  const atts = attachments.map(a => `<li>${escapeHtml(a.attachment_type || '')}: ${escapeHtml(a.file_name || '')}</li>`).join('');
  const sectionsHtml = FAMILY_SECTIONS.map(sec => {
    const cells = sec.fields.map(fd => {
      const val = fmtValue(f, fd) || '';
      const extra = fd.ageOf && ageFromDob(f[fd.key]) !== '' ? ` (${ageFromDob(f[fd.key])} سنة)` : '';
      const wide = fd.type === 'textarea' ? ' wide' : '';
      return `<div class="kv${wide}"><span>${escapeHtml(fd.label)}</span><b>${escapeHtml(dash(val + extra))}</b></div>`;
    }).join('');
    const names = sec.id === 'head' ? `<div class="kv wide"><span>الاسم الرباعي</span><b>${escapeHtml(dash(f.head_name))}</b></div>`
      : sec.id === 'spouse' ? `<div class="kv wide"><span>الاسم الرباعي</span><b>${escapeHtml(dash(f.spouse_full_name))}</b></div>` : '';
    const extraRow = sec.id === 'money' ? `<div class="kv"><span>التصنيف</span><b>${escapeHtml(dash(f.poverty_level))}</b></div><div class="kv"><span>الكاهن المسؤول</span><b>${escapeHtml(dash(priestName))}</b></div>` : '';
    return `<h2>${escapeHtml(sec.title.replace(/^\S+\s/, ''))}</h2><div class="grid">${names}${cells}${extraRow}</div>`;
  }).join('');
  const html = `
<div class="hd"><div><h1>ملف الأسرة #${escapeHtml(f.case_number)} — ${escapeHtml(f.head_name)}</h1><div class="sub">${escapeHtml(churchName)} • ${escapeHtml(new Date().toLocaleDateString('ar-EG'))}</div></div>${confidential ? '<span class="conf">🔒 سري</span>' : ''}</div>
${sectionsHtml}
<h2>الأبناء (${(f.children || []).length})</h2>
${kids ? `<table><thead><tr><th>#</th><th>الاسم</th><th>السن</th><th>المرحلة</th><th>الحالة الاجتماعية</th><th>إعاقة / ملاحظة</th></tr></thead><tbody>${kids}</tbody></table>` : '<p class="muted">لا يوجد أبناء مسجلون</p>'}
<h2>المرفقات (${attachments.length})</h2>${atts ? `<ul>${atts}</ul>` : '<p class="muted">لا توجد مرفقات</p>'}
${confidential ? `<h2 class="cf">🔒 الملف السري (للأب الكاهن فقط)</h2>
<div class="grid">${row('مرتبط بشخص بالكنيسة', linkedName)}${row('المتابعة القادمة', confidential.care_profile?.next_followup)}</div>
${needs.length ? `<table><thead><tr><th>الاحتياج</th><th>الدرجة</th><th>التفاصيل</th></tr></thead><tbody>${needs.map(([k, v]) => `<tr><td>${escapeHtml(needTypes.find(t => t.key === k)?.label || k)}</td><td class="c">${escapeHtml(needLevels.find(l => l.id === v.level)?.label || 'عادي')}</td><td>${escapeHtml(dash(v.details))}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">لا توجد احتياجات مسجلة</p>'}
<div class="kv wide"><span>ملاحظات خاصة</span><b>${escapeHtml(dash(confidential.care_profile?.private_notes))}</b></div>` : ''}
<div class="sign"><div>توقيع الخادم المسؤول: ................</div><div>توقيع الأب الكاهن: ................</div></div>`;
  openWindow(`ملف أسرة ${f.head_name}`, html, `
@page { size: A4 portrait; margin: 12mm; }
body { font-size: 12px; }
h2 { font-size:13px; color:#7a1c24; border-bottom:1px solid #e5e7eb; padding-bottom:3px; margin:14px 0 6px; }
h2.cf { color:#4c1d95; border-color:#c4b5fd; }
.grid { display:grid; grid-template-columns: repeat(3,1fr); gap:6px; }
.kv { border:1px solid #e5e7eb; border-radius:8px; padding:5px 8px; background:#faf7f2; }
.kv span { display:block; color:#6b7280; font-size:10px; }
.kv b { font-size:12px; }
.kv.wide { margin-top:6px; grid-column: 1 / -1; }
.muted { color:#9ca3af; }
.sign { display:flex; justify-content:space-between; margin-top:40px; font-weight:700; }
td, th { font-size: 11px; }
`);
}
