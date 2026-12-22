import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Save, ExternalLink, Loader2 } from 'lucide-react';

/* إعدادات النسخة التجريبية: اللي يتكتب هنا يظهر في الديمو عند كل الناس.
   الجدول demo_config فيه صف واحد بس، ومفيهوش أي بيانات أشخاص. */
const FIELDS = [
  { key: 'church_name', label: 'اسم الكنيسة', hint: 'بيظهر في العنوان وأعلى الشاشات' },
  { key: 'saint_name', label: 'شفيع الكنيسة', hint: 'بيظهر جوه الإطار في الصفحة الرئيسية' },
  { key: 'tagline', label: 'الجملة الترحيبية', hint: 'الشريط الصغير فوق اسم الكنيسة' },
  { key: 'priest_name', label: 'اسم الأب الكاهن', hint: 'اسم حساب الكاهن في الديمو' },
  { key: 'history', label: 'نبذة عن الكنيسة', hint: 'قسم تاريخ الكنيسة', area: true }
];
const DEMO_URL = 'https://andriafransis.github.io/ST.Mary/demo/';

export default function DemoSettingsPanel() {
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let alive = true;
    supabase.from('demo_config').select('*').eq('id', 1).maybeSingle().then(({ data, error }) => {
      if (!alive) return;
      if (error) { setMissing(true); setForm({}); return; }
      setForm(data || {});
    });
    return () => { alive = false; };
  }, []);

  const save = async () => {
    setSaving(true); setMsg('');
    const payload = { id: 1, updated_at: new Date().toISOString() };
    FIELDS.forEach(f => { payload[f.key] = String(form[f.key] ?? '').trim(); });
    if (!payload.church_name) { setSaving(false); setMsg('اكتب اسم الكنيسة'); return; }
    const { error } = await supabase.from('demo_config').upsert([payload]);
    setSaving(false);
    setMsg(error ? 'ماتحفظش: ' + (error.message || '') : 'اتحفظ ✓ — هيظهر في الديمو عند أي حد يفتحه');
  };

  if (!form) return <div className="p-6 text-center text-gray-500"><Loader2 className="inline animate-spin" size={18} /> جاري التحميل…</div>;

  return (
    <div dir="rtl" className="space-y-3">
      {missing && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          جدول إعدادات الديمو مش موجود لسه. شغّل ملف <b dir="ltr">supabase/demo_config.sql</b> مرة واحدة في Supabase ← SQL Editor.
        </div>
      )}
      <div className="rounded-xl border border-[#e6d6ae] bg-[#fbf8f1] p-3 text-sm text-gray-700 leading-relaxed">
        اللي تكتبه هنا بيظهر في <b>النسخة التجريبية</b> عند كل اللي بيجربوها (أول ما يفتحوها). البرنامج الحقيقي مش بيتأثر.
        <a href={DEMO_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 mr-2 font-bold text-[#7a1c24]">فتح الديمو <ExternalLink size={14} /></a>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {FIELDS.map(f => (
          <label key={f.key} className={`block ${f.area ? 'md:col-span-2' : ''}`}>
            <span className="block text-sm font-bold text-[#5c1319]">{f.label}</span>
            <span className="block text-xs text-gray-500 mb-1">{f.hint}</span>
            {f.area ? (
              <textarea rows={3} value={form[f.key] ?? ''} onChange={e => setForm({ ...form, [f.key]: e.target.value })}
                className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm" />
            ) : (
              <input value={form[f.key] ?? ''} onChange={e => setForm({ ...form, [f.key]: e.target.value })}
                className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm" />
            )}
          </label>
        ))}
      </div>
      <div className="flex items-center gap-3">
        <button onClick={save} disabled={saving || missing}
          className="inline-flex items-center gap-2 rounded-xl bg-[#7a1c24] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50">
          {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} حفظ
        </button>
        {msg && <span className="text-sm font-bold text-gray-700">{msg}</span>}
      </div>
      <p className="text-xs text-gray-500 leading-relaxed">
        ملحوظة: معاينة الرابط في واتساب (الاسم والصورة اللي بتظهر لما تبعت الرابط) بتتاخد من ملف <span dir="ltr">src/demo/demoConfig.js</span> وقت الرفع، مش من هنا.
      </p>
    </div>
  );
}
