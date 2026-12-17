// Input checks shared by several routes

// Accepts Tunisian numbers (8 digits, optional +216 / 00216) and other international numbers (8–15 digits)
export function cleanPhone(raw = '') {
  const value = String(raw).replace(/[\s.\-()]/g, '');
  return /^(\+|00)?\d{8,15}$/.test(value) ? value : null;
}

export const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || ''));

export const text = (value) => String(value ?? '').trim();

// First message of a Mongoose validation error, for a 400 response
export const firstError = (err) => Object.values(err.errors)[0]?.message || 'Invalid data';
