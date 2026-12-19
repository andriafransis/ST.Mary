// أدوات تواريخ مشتركة (بتوقيت الجهاز المحلي مش UTC، عشان بعد 12 بالليل في مصر ما يرجعش تاريخ امبارح)

// تاريخ النهارده بصيغة YYYY-MM-DD بالتوقيت المحلي
export const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// السن بالسنين من تاريخ الميلاد. بيرجّع `${n} سنة` أو fallback لو التاريخ ناقص/غلط
export const calcAge = (dob, fallback = '—') => {
  if (!dob) return fallback;
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return fallback;
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age -= 1;
  return age >= 0 ? `${age} سنة` : fallback;
};
