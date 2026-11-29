import { ArrowLeftRight, Layers, Users, UserCheck, ChevronDown } from 'lucide-react';

const MODES = [
  { id: 'by_service', icon: <Layers size={16} />, title: 'خدمة أو سنة', desc: 'كل فصول خدمة (أو سنة منها)' },
  { id: 'by_class', icon: <Users size={16} />, title: 'فصل واحد', desc: 'فصل محدد بس' },
  { id: 'replace_priest', icon: <ArrowLeftRight size={16} />, title: 'استبدال كاهن', desc: 'كل فصول كاهن تروح لكاهن تاني' }
];

const selectCls = 'w-full p-2.5 border border-gray-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-purple-700/25';
const labelCls = 'block text-[11px] font-black text-gray-600 mb-1';

export default function PriestTransferPanel({
  form, setForm, onSubmit, saving, priestsList = [], services = [], availableServices = [],
  years = [], affectedCount = 0, getPriestCoverage
}) {
  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));
  const toPriest = priestsList.find((p) => p.id === form.toPriestId);

  const ready =
    form.toPriestId &&
    ((form.mode === 'by_service' && form.serviceName) ||
      (form.mode === 'by_class' && form.classId) ||
      (form.mode === 'replace_priest' && form.fromPriestId));

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <div className="grid sm:grid-cols-3 gap-2">
        {MODES.map((m) => {
          const on = form.mode === m.id;
          return (
            <button key={m.id} type="button" onClick={() => set({ mode: m.id })}
              className={`text-right p-3 rounded-2xl border-2 cursor-pointer transition ${on ? 'border-purple-700 bg-purple-50 shadow-sm' : 'border-gray-200 bg-white hover:border-purple-300'}`}>
              <span className={`flex items-center gap-1.5 text-[13px] font-black ${on ? 'text-purple-900' : 'text-gray-800'}`}>{m.icon} {m.title}</span>
              <span className="block text-[11px] font-bold text-gray-500 mt-0.5">{m.desc}</span>
            </button>
          );
        })}
      </div>

      <div className="grid md:grid-cols-[1fr_auto_1fr] gap-3 items-stretch">
        <section className="bg-white rounded-2xl border border-gray-200 p-3.5 space-y-2.5">
          <h4 className="text-[13px] font-black text-gray-900"><span className="inline-flex w-5 h-5 rounded-full bg-purple-700 text-white text-[11px] items-center justify-center ml-1">١</span>إيه اللي هيتنقل؟</h4>

          {form.mode === 'by_service' && (
            <>
              <div>
                <label className={labelCls}>الخدمة *</label>
                <select className={selectCls} value={form.serviceName} onChange={(e) => set({ serviceName: e.target.value, yearFilter: '' })}>
                  <option value="">اختر الخدمة…</option>
                  {availableServices.map((s, i) => <option key={i} value={s}>{s}</option>)}
                </select>
              </div>
              {years.length > 0 && (
                <div>
                  <label className={labelCls}>سنة معينة (اختياري)</label>
                  <select className={selectCls} value={form.yearFilter} onChange={(e) => set({ yearFilter: e.target.value })}>
                    <option value="">كل السنوات</option>
                    {years.map((y, i) => <option key={i} value={y}>{y}</option>)}
                  </select>
                </div>
              )}
              <div>
                <label className={labelCls}>بس اللي ماسكهم كاهن معين (اختياري)</label>
                <select className={selectCls} value={form.fromPriestId} onChange={(e) => set({ fromPriestId: e.target.value })}>
                  <option value="">أي كاهن</option>
                  {priestsList.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
                </select>
              </div>
            </>
          )}

          {form.mode === 'by_class' && (
            <div>
              <label className={labelCls}>الفصل *</label>
              <select className={selectCls} value={form.classId} onChange={(e) => set({ classId: e.target.value })}>
                <option value="">اختر الفصل…</option>
                {services.map((s) => <option key={s.id} value={s.id}>{s.class_name} ({s.stage_name})</option>)}
              </select>
            </div>
          )}

          {form.mode === 'replace_priest' && (
            <div>
              <label className={labelCls}>الكاهن الحالي *</label>
              <select className={selectCls} value={form.fromPriestId} onChange={(e) => set({ fromPriestId: e.target.value })}>
                <option value="">اختر الكاهن…</option>
                {priestsList.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
              </select>
            </div>
          )}
        </section>

        <div className="hidden md:flex items-center text-purple-700"><ChevronDown size={26} className="rotate-90" /></div>

        <section className="bg-white rounded-2xl border border-gray-200 p-3.5 space-y-2.5">
          <h4 className="text-[13px] font-black text-gray-900"><span className="inline-flex w-5 h-5 rounded-full bg-purple-700 text-white text-[11px] items-center justify-center ml-1">٢</span>لمين؟</h4>
          <div>
            <label className={labelCls}>الأب الكاهن الجديد *</label>
            <select required className={selectCls} value={form.toPriestId} onChange={(e) => set({ toPriestId: e.target.value })}>
              <option value="">اختر الأب الكاهن…</option>
              {priestsList.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
            </select>
          </div>
          <label className="flex items-start gap-2 text-[11px] font-bold text-gray-700 cursor-pointer">
            <input type="checkbox" className="mt-0.5 accent-purple-700" checked={form.syncPriestSupervisedServices} onChange={(e) => set({ syncPriestSupervisedServices: e.target.checked })} />
            <span>حدّث قائمة الخدمات المسندة للكاهن تلقائيًا (للجديد والقديم)</span>
          </label>
          <div className={`rounded-xl px-3 py-2 text-[12px] font-black ${ready ? 'bg-purple-50 text-purple-950 border border-purple-200' : 'bg-gray-50 text-gray-500 border border-dashed'}`}>
            {ready
              ? `هيتنقل ${affectedCount} ${affectedCount === 1 ? 'فصل' : 'فصول'} إلى ${toPriest?.full_name || ''}`
              : 'كمّل الاختيارات علشان تشوف عدد الفصول اللي هتتأثر'}
          </div>
          <button type="submit" disabled={saving || !ready || affectedCount === 0} className="w-full py-3 bg-purple-800 hover:bg-purple-900 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl font-black cursor-pointer">
            {saving ? 'جاري التحديث…' : '✝ تطبيق النقل'}
          </button>
          {ready && affectedCount === 0 && <p className="text-[11px] font-bold text-amber-800">مفيش فصول مسجّلة بالاختيارات دي.</p>}
        </section>
      </div>

      {priestsList.length > 0 && getPriestCoverage && (
        <section className="bg-white rounded-2xl border border-gray-200 p-3.5 space-y-2">
          <h4 className="text-[13px] font-black text-gray-900 flex items-center gap-1.5"><UserCheck size={14} className="text-purple-700" /> مين ماسك إيه حاليًا</h4>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {priestsList.map((pr) => {
              const cov = getPriestCoverage(pr.id);
              return (
                <button key={pr.id} type="button" onClick={() => set({ toPriestId: pr.id })}
                  className={`text-right p-2.5 rounded-xl border cursor-pointer transition ${form.toPriestId === pr.id ? 'border-purple-700 bg-purple-50' : 'border-gray-200 hover:border-purple-300'}`}>
                  <div className="text-[12px] font-black text-gray-900">✝ {pr.full_name}</div>
                  <div className="text-[11px] font-bold text-emerald-800 mt-0.5">ماسك: {cov.assignedServices.length ? cov.assignedServices.join('، ') : 'لا يوجد'}</div>
                  <div className="text-[10px] font-bold text-gray-500">{cov.supervisedClasses.length} فصل</div>
                </button>
              );
            })}
          </div>
          <p className="text-[10px] font-bold text-gray-400">اضغط على كاهن لاختياره كالكاهن الجديد.</p>
        </section>
      )}
    </form>
  );
}
