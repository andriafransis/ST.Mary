import { useEffect, useRef, useState } from 'react';
import { Bold, Italic, Underline, AlignRight, AlignCenter, AlignLeft, List, ImagePlus, Eraser, Highlighter, Palette } from 'lucide-react';
import { toRichHtml, sanitizeHtml, isEmptyRich } from '../lib/richText';
import { uploadChurchMedia } from '../lib/mediaUpload';
import RichText from './RichText';

export const FONT_OPTIONS = [
  { label: 'كايرو (الافتراضي)', value: "'Cairo', sans-serif" },
  { label: 'أميري (نسخ كلاسيكي)', value: "'Amiri', serif" },
  { label: 'نسخ', value: "'Noto Naskh Arabic', serif" },
  { label: 'تجوال', value: "'Tajawal', sans-serif" },
  { label: 'رقعة / مخطوط', value: "'Aref Ruqaa', serif" },
  { label: 'كوفي للعناوين', value: "'Reem Kufi', sans-serif" }
];

const SIZE_OPTIONS = [
  { label: 'صغير', value: '0.85em' },
  { label: 'عادي', value: '1em' },
  { label: 'كبير', value: '1.25em' },
  { label: 'كبير جدًا', value: '1.6em' },
  { label: 'عنوان', value: '2em' }
];

const PALETTE = ['#111827', '#7a1c24', '#b45309', '#15803d', '#1d4ed8', '#6d28d9', '#be185d', '#6b7280'];
const HIGHLIGHTS = ['#fef3c7', '#dcfce7', '#dbeafe', '#fce7f3', '#f3e8ff', '#fee2e2'];

// ضغط الصورة قبل الرفع (أقصى عرض 1600px)
async function compressImage(file) {
  if (!file.type.startsWith('image/') || file.type === 'image/gif' || file.type === 'image/svg+xml') return file;
  try {
    const bitmap = await createImageBitmap(file);
    const ratio = Math.min(1, 1600 / bitmap.width);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * ratio);
    canvas.height = Math.round(bitmap.height * ratio);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(res => canvas.toBlob(res, 'image/jpeg', 0.85));
    return blob ? new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : file;
  } catch {
    return file;
  }
}

export default function RichTextEditor({ value, onChange, readOnly = false, minHeight = 160, placeholder = 'اكتب هنا...', compact = false, folder = 'prayers' }) {
  const ref = useRef(null);
  const rangeRef = useRef(null);
  const fileRef = useRef(null);
  const lastHtml = useRef('');
  const [uploading, setUploading] = useState(false);
  const [selImg, setSelImg] = useState(null);
  const [empty, setEmpty] = useState(true);

  // مزامنة القيمة الخارجية داخل المحرر (من غير ما المؤشر يقفز)
  useEffect(() => {
    if (readOnly || !ref.current) return;
    const incoming = toRichHtml(value || '');
    if (incoming !== lastHtml.current) {
      ref.current.innerHTML = incoming;
      lastHtml.current = incoming;
      setEmpty(isEmptyRich(incoming));
    }
  }, [value, readOnly]);

  if (readOnly) {
    return <RichText value={value} controls={!compact} emptyText={compact ? '' : 'لا يوجد محتوى بعد'} />;
  }

  const saveRange = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount && ref.current?.contains(sel.anchorNode)) rangeRef.current = sel.getRangeAt(0).cloneRange();
  };
  const restoreRange = () => {
    ref.current?.focus();
    const sel = window.getSelection();
    if (rangeRef.current && sel) { sel.removeAllRanges(); sel.addRange(rangeRef.current); }
  };

  const emit = () => {
    if (!ref.current) return;
    const clean = sanitizeHtml(ref.current.innerHTML);
    lastHtml.current = clean;
    setEmpty(isEmptyRich(clean));
    onChange?.(isEmptyRich(clean) ? '' : clean);
  };

  const exec = (cmd, arg = null) => {
    restoreRange();
    try { document.execCommand('styleWithCSS', false, true); } catch { /* ignore */ }
    document.execCommand(cmd, false, arg);
    saveRange();
    emit();
  };

  const applySize = (em) => {
    restoreRange();
    try { document.execCommand('styleWithCSS', false, true); } catch { /* ignore */ }
    document.execCommand('fontSize', false, '7');
    ref.current.querySelectorAll('font[size="7"], span[style*="xxx-large"]').forEach((el) => {
      el.removeAttribute('size');
      el.style.fontSize = em;
    });
    saveRange();
    emit();
  };

  const applyBlock = (tag) => exec('formatBlock', tag);

  const insertImage = async (file) => {
    if (!file) return;
    if (file.size > 12 * 1024 * 1024) return alert('الصورة كبيرة جدًا (الحد 12 ميجا).');
    setUploading(true);
    try {
      const url = await uploadChurchMedia(await compressImage(file), folder);
      if (!url) throw new Error('لم يتم الحصول على رابط الصورة');
      restoreRange();
      document.execCommand('insertHTML', false, `<img src="${url}" style="max-width:100%;width:60%;display:block;margin:8px auto;border-radius:12px" alt="" />`);
      emit();
    } catch (err) {
      alert('تعذر رفع الصورة: ' + (err?.message || err));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const setImgWidth = (w) => {
    if (!selImg) return;
    selImg.style.width = w;
    selImg.style.maxWidth = '100%';
    emit();
  };
  const removeImg = () => { if (selImg) { selImg.remove(); setSelImg(null); emit(); } };

  const onEditorClick = (e) => {
    document.querySelectorAll('.rte-img-selected').forEach(n => n.classList.remove('rte-img-selected'));
    if (e.target.tagName === 'IMG') { e.target.classList.add('rte-img-selected'); setSelImg(e.target); } else setSelImg(null);
    saveRange();
  };

  const onPaste = (e) => {
    // لصق كنص عادي منسّق بحدود آمنة (يمنع تسريب ستايلات Word الثقيلة)
    const html = e.clipboardData.getData('text/html');
    if (html) {
      e.preventDefault();
      document.execCommand('insertHTML', false, sanitizeHtml(html));
      emit();
    }
  };

  const Btn = ({ onClick, title, children, active }) => (
    <button
      type="button"
      title={title}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`h-8 min-w-8 px-1.5 rounded-lg border text-xs font-black flex items-center justify-center cursor-pointer ${active ? 'bg-[#7a1c24] text-white border-[#7a1c24]' : 'bg-white text-gray-700 hover:bg-gray-100'}`}
    >
      {children}
    </button>
  );

  return (
    <div className="border rounded-2xl bg-white overflow-hidden" dir="rtl">
      <div className="flex flex-wrap items-center gap-1.5 p-2 bg-[#fbfaf7] border-b sticky top-0 z-10">
        <select
          title="نوع الخط"
          defaultValue=""
          onChange={(e) => { if (e.target.value) exec('fontName', e.target.value); e.target.value = ''; }}
          onMouseDown={saveRange}
          className="h-8 rounded-lg border bg-white text-xs font-bold px-1.5 max-w-[130px]"
        >
          <option value="">الخط</option>
          {FONT_OPTIONS.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
        </select>
        <select
          title="حجم الخط"
          defaultValue=""
          onChange={(e) => { if (e.target.value) applySize(e.target.value); e.target.value = ''; }}
          onMouseDown={saveRange}
          className="h-8 rounded-lg border bg-white text-xs font-bold px-1.5"
        >
          <option value="">الحجم</option>
          {SIZE_OPTIONS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>

        <Btn title="غامق" onClick={() => exec('bold')}><Bold size={14} /></Btn>
        <Btn title="مائل" onClick={() => exec('italic')}><Italic size={14} /></Btn>
        <Btn title="تحته خط" onClick={() => exec('underline')}><Underline size={14} /></Btn>
        <Btn title="يمين" onClick={() => exec('justifyRight')}><AlignRight size={14} /></Btn>
        <Btn title="توسيط" onClick={() => exec('justifyCenter')}><AlignCenter size={14} /></Btn>
        <Btn title="يسار" onClick={() => exec('justifyLeft')}><AlignLeft size={14} /></Btn>
        {!compact && <Btn title="قائمة نقطية" onClick={() => exec('insertUnorderedList')}><List size={14} /></Btn>}
        {!compact && <Btn title="عنوان" onClick={() => applyBlock('h3')}>ع</Btn>}
        {!compact && <Btn title="فقرة عادية" onClick={() => applyBlock('p')}>¶</Btn>}

        <div className="flex items-center gap-1 px-1.5 h-8 rounded-lg border bg-white" title="لون الخط">
          <Palette size={13} className="text-gray-500" />
          {PALETTE.map(c => (
            <button key={c} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => exec('foreColor', c)} className="w-4 h-4 rounded-full border border-gray-300 cursor-pointer" style={{ background: c }} aria-label={`لون ${c}`} />
          ))}
          <input type="color" title="لون مخصص" onMouseDown={saveRange} onChange={(e) => exec('foreColor', e.target.value)} className="w-5 h-5 p-0 border-0 bg-transparent cursor-pointer" />
        </div>
        {!compact && (
          <div className="flex items-center gap-1 px-1.5 h-8 rounded-lg border bg-white" title="تظليل الخلفية">
            <Highlighter size={13} className="text-gray-500" />
            {HIGHLIGHTS.map(c => (
              <button key={c} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => exec('hiliteColor', c)} className="w-4 h-4 rounded-full border border-gray-300 cursor-pointer" style={{ background: c }} aria-label={`تظليل ${c}`} />
            ))}
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => exec('hiliteColor', 'transparent')} className="text-[10px] font-bold text-gray-500 px-1 cursor-pointer">بدون</button>
          </div>
        )}
        <Btn title="مسح التنسيق" onClick={() => exec('removeFormat')}><Eraser size={14} /></Btn>
        <Btn title="إدراج صورة" onClick={() => { saveRange(); fileRef.current?.click(); }}>
          <ImagePlus size={14} /> {uploading && <span className="mr-1">...</span>}
        </Btn>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => insertImage(e.target.files?.[0])} />
      </div>

      {selImg && (
        <div className="flex flex-wrap items-center gap-1.5 px-2 py-1.5 bg-amber-50 border-b text-[11px] font-bold text-amber-900">
          الصورة المحددة:
          {[['صغيرة', '30%'], ['متوسطة', '60%'], ['كبيرة', '100%']].map(([l, w]) => (
            <button key={w} type="button" onClick={() => setImgWidth(w)} className="px-2 py-1 rounded-lg bg-white border cursor-pointer">{l}</button>
          ))}
          <button type="button" onClick={removeImg} className="px-2 py-1 rounded-lg bg-red-50 border border-red-200 text-red-700 cursor-pointer">حذف</button>
        </div>
      )}

      <div className="relative">
        {empty && <div className="absolute top-3 right-3 text-gray-400 text-sm pointer-events-none">{placeholder}</div>}
        <div
          ref={ref}
          contentEditable
          suppressContentEditableWarning
          dir="rtl"
          className="rich-content p-3 outline-none text-sm leading-loose text-gray-800"
          style={{ minHeight }}
          onInput={emit}
          onBlur={() => { saveRange(); emit(); }}
          onKeyUp={saveRange}
          onMouseUp={saveRange}
          onClick={onEditorClick}
          onPaste={onPaste}
        />
      </div>
    </div>
  );
}
