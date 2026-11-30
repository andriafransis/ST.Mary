import { useState } from 'react';
import { supabase } from '../../lib/supabase';
import { APP_TABLES } from './AdminDbHealth';

const PAGE = 1000;
async function fetchAll(table) {
  let all = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase.from(table).select('*').range(from, from + PAGE - 1);
    if (error) return { error, rows: all };
    all = all.concat(data || []);
    if (!data || data.length < PAGE) break;
  }
  return { rows: all };
}
const download = (name, text, type) => {
  const blob = new Blob(['﻿', text], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
};
const toCsv = (rows) => {
  if (!rows.length) return '';
  const cols = Array.from(rows.reduce((s, r) => { Object.keys(r).forEach((k) => s.add(k)); return s; }, new Set()));
  const esc = (v) => { if (v == null) return ''; const t = typeof v === 'object' ? JSON.stringify(v) : String(v); return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
  return [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n');
};

export default function AdminBackup() {
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [report, setReport] = useState(null);
  const [one, setOne] = useState('church_users');

  const full = async () => {
    setBusy(true); setReport(null);
    const dump = { exported_at: new Date().toISOString(), tables: {} };
    const rep = [];
    for (let i = 0; i < APP_TABLES.length; i++) {
      const t = APP_TABLES[i];
      setProgress(`${i + 1} / ${APP_TABLES.length} — ${t}`);
      const { rows, error } = await fetchAll(t);
      if (error) rep.push({ t, ok: false, msg: error.message });
      else { dump.tables[t] = rows; rep.push({ t, ok: true, n: rows.length }); }
    }
    download(`church-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(dump), 'application/json');
    setReport(rep); setProgress(''); setBusy(false);
  };
  const single = async () => {
    setBusy(true); setProgress(one);
    const { rows, error } = await fetchAll(one);
    setBusy(false); setProgress('');
    if (error) return alert('تعذر: ' + error.message);
    if (!rows.length) return alert('الجدول فاضي');
    download(`${one}-${new Date().toISOString().slice(0, 10)}.csv`, toCsv(rows), 'text/csv;charset=utf-8');
  };

  return (
    <div className="space-y-4 font-bold text-xs">
      <div className="rounded-3xl border border-[#e8c9cd] bg-white p-4 space-y-3">
        <h3 className="text-sm font-black text-[#7a1c24] flex items-center gap-2"><span className="w-6 h-6 rounded-full bg-[#7a1c24] text-white text-xs flex items-center justify-center">1</span> نسخة احتياطية كاملة</h3>
        <p className="text-gray-600 leading-relaxed">بتنزّل ملف واحد (JSON) فيه كل جداول التطبيق. احتفظ بيه في مكان آمن (جوجل درايف أو فلاشة). الجداول اللي مفيش صلاحية قراءتها بتظهر في التقرير.</p>
        <button type="button" disabled={busy} onClick={full} style={{ background: 'linear-gradient(135deg,#f0cf7a,#c8962e)', color: '#4a0e13' }} className="px-6 py-3 rounded-2xl font-black shadow-lg cursor-pointer disabled:opacity-60">{busy ? 'جاري التصدير...' : '💾 تنزيل النسخة الكاملة'}</button>
        {progress && <div className="text-gray-500">{progress}</div>}
        {report && (
          <div className="max-h-60 overflow-y-auto rounded-2xl border p-2 space-y-1">
            <div className="font-black">تم: {report.filter((r) => r.ok).length} جدول • مشاكل: {report.filter((r) => !r.ok).length}</div>
            {report.map((r) => (
              <div key={r.t} className={`flex justify-between px-2 py-1 rounded-lg ${r.ok ? 'bg-emerald-50 text-emerald-900' : 'bg-red-50 text-red-800'}`}><span>{r.t}</span><span>{r.ok ? r.n + ' صف' : r.msg}</span></div>
            ))}
          </div>
        )}
      </div>
      <div className="rounded-3xl border bg-white p-4 space-y-3">
        <h3 className="text-sm font-black text-[#7a1c24] flex items-center gap-2"><span className="w-6 h-6 rounded-full bg-[#7a1c24] text-white text-xs flex items-center justify-center">2</span> تصدير جدول واحد (Excel / CSV)</h3>
        <div className="flex flex-wrap gap-2">
          <select value={one} onChange={(e) => setOne(e.target.value)} className="p-2.5 border rounded-xl bg-white">
            {APP_TABLES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <button type="button" disabled={busy} onClick={single} className="px-5 py-2.5 rounded-xl bg-[#7a1c24] text-white font-black cursor-pointer disabled:opacity-60">تنزيل CSV</button>
        </div>
      </div>
    </div>
  );
}
