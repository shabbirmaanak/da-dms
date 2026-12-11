// Hijri dates. Uses the tabular (islamic-civil) calendar, which can differ from the
// Dawat calendar by a day; replace with the Dawat calendar table when DA supplies it.
const MONTHS = ['محرم الحرام', 'صفر المظفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الأخرى', 'رجب الأصب', 'شعبان الكريم', 'رمضان المعظم', 'شوال المكرم', 'ذو القعدة الحرام', 'ذو الحجة الحرام'];

let fmt;
try {
  fmt = new Intl.DateTimeFormat('en-u-ca-islamic-civil', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'Asia/Kolkata' });
} catch {
  fmt = null;
}

export function hijriParts(date) {
  if (!fmt) return null;
  const o = {};
  for (const p of fmt.formatToParts(new Date(date))) o[p.type] = p.value;
  return { day: parseInt(o.day, 10), month: parseInt(o.month, 10), year: parseInt(o.year, 10) };
}

export function hijriYear(date = new Date()) {
  return hijriParts(date)?.year ?? 1448;
}

/** e.g. "2 شوال المكرم، 1445هـ" */
export function hijriArabic(date) {
  const p = hijriParts(date);
  if (!p) return '';
  return `${p.day} ${MONTHS[p.month - 1]}، ${p.year}هـ`;
}

export function gregorianLong(date) {
  return new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });
}

export function shortTime(date) {
  return new Date(date).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' });
}
