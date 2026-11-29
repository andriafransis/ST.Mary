// أدوات النص المنسّق: تنظيف HTML قبل العرض/الحفظ + توافق مع النصوص القديمة (نص عادي)

const ALLOWED_TAGS = new Set([
  'P', 'DIV', 'SPAN', 'BR', 'B', 'STRONG', 'I', 'EM', 'U', 'S', 'H1', 'H2', 'H3', 'H4',
  'UL', 'OL', 'LI', 'IMG', 'HR', 'BLOCKQUOTE', 'FONT', 'SUB', 'SUP'
]);

const ALLOWED_STYLES = new Set([
  'color', 'background-color', 'font-size', 'font-family', 'font-weight', 'font-style',
  'text-decoration', 'text-align', 'line-height', 'width', 'max-width', 'height',
  'margin', 'margin-top', 'margin-bottom', 'margin-left', 'margin-right', 'display', 'padding',
  'border-radius'
]);

const SAFE_VALUE = /^[#\w\s.,%()\-'"+!؀-ۿ]*$/;

const HTML_HINT = /<(p|div|span|br|b|strong|i|em|u|s|h[1-6]|ul|ol|li|img|font|blockquote|hr)[\s>/]/i;

export const looksLikeHtml = (v) => typeof v === 'string' && HTML_HINT.test(v);

export const escapeHtml = (s = '') =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const plainToHtml = (s = '') => escapeHtml(s).replace(/\r?\n/g, '<br>');

function cleanStyle(styleText) {
  const out = [];
  String(styleText || '').split(';').forEach((decl) => {
    const i = decl.indexOf(':');
    if (i < 0) return;
    const prop = decl.slice(0, i).trim().toLowerCase();
    const val = decl.slice(i + 1).trim();
    if (!ALLOWED_STYLES.has(prop)) return;
    if (!val || /url\s*\(|expression|javascript|@import|<|>/i.test(val)) return;
    if (!SAFE_VALUE.test(val)) return;
    out.push(`${prop}:${val}`);
  });
  return out.join(';');
}

const safeSrc = (src) => /^(https?:\/\/|\/)/i.test(String(src || '').trim());

function cleanNode(node, doc) {
  Array.from(node.childNodes).forEach((child) => {
    if (child.nodeType === 3) return; // نص
    if (child.nodeType !== 1) { child.remove(); return; }
    const tag = child.tagName;
    if (!ALLOWED_TAGS.has(tag)) {
      // نحافظ على النص الداخلي فقط (إلا السكريبت/الستايل نحذفها بالكامل)
      if (['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'NOSCRIPT', 'SVG', 'MATH'].includes(tag)) {
        child.remove();
        return;
      }
      cleanNode(child, doc);
      while (child.firstChild) node.insertBefore(child.firstChild, child);
      child.remove();
      return;
    }
    const style = cleanStyle(child.getAttribute('style'));
    const src = child.getAttribute('src');
    const alt = child.getAttribute('alt');
    const face = child.getAttribute('face');
    const color = child.getAttribute('color');
    Array.from(child.attributes).forEach((a) => child.removeAttribute(a.name));
    if (style) child.setAttribute('style', style);
    if (tag === 'IMG') {
      if (!safeSrc(src)) { child.remove(); return; }
      child.setAttribute('src', src);
      child.setAttribute('loading', 'lazy');
      if (alt) child.setAttribute('alt', alt.slice(0, 200));
    }
    if (tag === 'FONT') {
      const st = [];
      if (color && /^#?[\w]+$/.test(color)) st.push(`color:${color}`);
      if (face && SAFE_VALUE.test(face)) st.push(`font-family:${face}`);
      if (st.length) child.setAttribute('style', [child.getAttribute('style'), ...st].filter(Boolean).join(';'));
    }
    cleanNode(child, doc);
  });
}

// ينظّف HTML (قائمة بيضاء). يرجّع نص آمن للعرض.
export function sanitizeHtml(html = '') {
  if (!html) return '';
  if (typeof DOMParser === 'undefined') return plainToHtml(html.replace(/<[^>]*>/g, ''));
  const doc = new DOMParser().parseFromString(`<div id="r">${html}</div>`, 'text/html');
  const root = doc.getElementById('r');
  cleanNode(root, doc);
  return root.innerHTML;
}

// أي قيمة محفوظة (قديمة نص عادي أو جديدة HTML) → HTML آمن للعرض/التحرير
export function toRichHtml(value = '') {
  if (!value) return '';
  return looksLikeHtml(value) ? sanitizeHtml(value) : plainToHtml(value);
}

// هل المحتوى فاضي فعلًا (بدون نص ولا صور)؟
export function isEmptyRich(value = '') {
  if (!value) return true;
  if (!looksLikeHtml(value)) return !String(value).trim();
  if (/<img[\s>]/i.test(value)) return false;
  return !value.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();
}
