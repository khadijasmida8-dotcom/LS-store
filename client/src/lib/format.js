const LOCALES = { en: 'en-GB', fr: 'fr-TN', ar: 'ar-TN' };

export function formatPrice(value, lang = 'en') {
  if (value === undefined || value === null || value === '') return '';
  const n = new Intl.NumberFormat(LOCALES[lang] || 'en-GB', { maximumFractionDigits: 3 }).format(value);
  return lang === 'ar' ? `${n} د.ت` : `${n} DT`;
}

export const CONDITIONS = ['new_with_tags', 'excellent', 'very_good', 'good'];
export const STATUSES = ['available', 'sold', 'hidden'];

// A shop product in the short form used by order summaries
export const pieceOf = (p) => ({ id: p.id, name: p.name, brand: p.brand, price: p.price, size: p.size, image: p.images?.[0] ?? p.image });

export const percent = (rate) => `${Math.round(rate * 100)}%`;
