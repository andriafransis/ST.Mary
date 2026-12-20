// إزالة الإيموجي من النصوص المعروضة في القوائم والتابات (البيانات نفسها لا تتغير)
const EMOJI_RE = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}\uFE0F\u200D\u20E3]/gu;

export function stripEmoji(s) {
  if (typeof s !== 'string') return s;
  const out = s.replace(EMOJI_RE, '').replace(/\s{2,}/g, ' ').trim();
  return out || s;
}
