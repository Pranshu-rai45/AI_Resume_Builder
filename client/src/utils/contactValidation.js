import { parsePhoneNumberFromString } from 'libphonenumber-js';

export const COUNTRY_CODES = [
  { code: 'IN', dial: '+91', label: 'India (+91)' },
  { code: 'US', dial: '+1', label: 'United States (+1)' },
  { code: 'GB', dial: '+44', label: 'United Kingdom (+44)' },
  { code: 'CA', dial: '+1', label: 'Canada (+1)' },
  { code: 'AU', dial: '+61', label: 'Australia (+61)' },
  { code: 'AE', dial: '+971', label: 'UAE (+971)' },
  { code: 'SG', dial: '+65', label: 'Singapore (+65)' },
  { code: 'DE', dial: '+49', label: 'Germany (+49)' },
];

const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;

export const isValidEmailFormat = (value) => {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim().toLowerCase();
  return Boolean(trimmed && trimmed.length <= 254 && EMAIL_REGEX.test(trimmed));
};

export const validatePhoneFormat = (rawPhone, countryCode = 'IN') => {
  const cleaned = String(rawPhone || '').trim().replace(/[\s\-().]/g, '');
  if (!cleaned) {
    return { valid: false, e164: '', error: 'Mobile number is required' };
  }

  const parsed = cleaned.startsWith('+')
    ? parsePhoneNumberFromString(cleaned)
    : parsePhoneNumberFromString(cleaned, countryCode || 'IN');

  if (!parsed || !parsed.isValid()) {
    return {
      valid: false,
      e164: '',
      error: countryCode === 'IN'
        ? 'Enter a valid 10-digit Indian mobile number'
        : 'Enter a valid mobile number with country code'
    };
  }

  if (parsed.country === 'IN' && !/^[6-9]\d{9}$/.test(parsed.nationalNumber || '')) {
    return {
      valid: false,
      e164: '',
      error: 'Indian mobile numbers must be 10 digits starting with 6, 7, 8, or 9'
    };
  }

  return { valid: true, e164: parsed.number, error: '' };
};

export const validateIdentifierInput = (rawValue, countryCode = 'IN') => {
  const trimmed = String(rawValue || '').trim();
  if (!trimmed) {
    return { valid: false, type: null, error: 'Email address or mobile number is required' };
  }

  if (trimmed.includes('@') || /[a-zA-Z]/.test(trimmed)) {
    if (!isValidEmailFormat(trimmed)) {
      return { valid: false, type: 'email', error: 'Enter a valid email address' };
    }
    return { valid: true, type: 'email', error: '' };
  }

  const phoneCheck = validatePhoneFormat(trimmed, countryCode);
  if (!phoneCheck.valid) {
    return { valid: false, type: 'phone', error: phoneCheck.error };
  }
  return { valid: true, type: 'phone', error: '' };
};

export const evaluatePasswordStrength = (password = '') => {
  let score = 0;
  if (password.length >= 8) score++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  if (!password) return { score: 0, label: '', color: 'var(--color-border)' };
  if (score <= 1) return { score: 1, label: 'Weak', color: 'var(--color-danger)' };
  if (score === 2) return { score: 2, label: 'Fair', color: 'var(--color-warning)' };
  if (score === 3) return { score: 3, label: 'Good', color: 'var(--color-secondary)' };
  return { score: 4, label: 'Strong', color: 'var(--color-success)' };
};
