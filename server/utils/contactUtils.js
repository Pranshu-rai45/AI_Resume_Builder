const { parsePhoneNumberFromString } = require('libphonenumber-js');

const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;

const normalizeEmail = (value) => {
  if (typeof value !== 'string') return '';
  return value.trim().toLowerCase();
};

const isValidEmail = (value) => {
  const normalized = normalizeEmail(value);
  return Boolean(normalized && normalized.length <= 254 && EMAIL_REGEX.test(normalized));
};

/**
 * Validate and normalize phone numbers to E.164 format.
 * Defaults to India (+91 / 'IN') and enforces 10-digit Indian mobile numbers starting with 6-9.
 */
const validateAndNormalizePhone = (rawPhone, defaultCountry = 'IN') => {
  if (typeof rawPhone !== 'string' && typeof rawPhone !== 'number') {
    return { valid: false, e164: '', error: 'Please enter a valid mobile number.' };
  }

  const cleaned = String(rawPhone).trim().replace(/[\s\-().]/g, '');
  if (!cleaned) {
    return { valid: false, e164: '', error: 'Mobile number is required.' };
  }

  const parsed = cleaned.startsWith('+')
    ? parsePhoneNumberFromString(cleaned)
    : parsePhoneNumberFromString(cleaned, defaultCountry || 'IN');

  if (!parsed || !parsed.isValid()) {
    return {
      valid: false,
      e164: '',
      error: defaultCountry === 'IN'
        ? 'Please enter a valid 10-digit Indian mobile number.'
        : 'Please enter a valid mobile number with country code.'
    };
  }

  // Extra check for Indian mobile numbers (must be 10 national digits starting with 6-9)
  if (parsed.country === 'IN') {
    const national = parsed.nationalNumber || '';
    if (!/^[6-9]\d{9}$/.test(national)) {
      return {
        valid: false,
        e164: '',
        error: 'Indian mobile numbers must be 10 digits starting with 6, 7, 8, or 9.'
      };
    }
  }

  return {
    valid: true,
    e164: parsed.number,
    country: parsed.country,
    nationalNumber: parsed.nationalNumber
  };
};

/**
 * Automatically identify whether a login/recovery identifier is an email address or a mobile number.
 */
const parseIdentifier = (rawIdentifier, defaultCountry = 'IN') => {
  if (typeof rawIdentifier !== 'string') {
    return { valid: false, type: null, normalized: '', error: 'Please enter your email or mobile number.' };
  }

  const trimmed = rawIdentifier.trim();
  if (!trimmed) {
    return { valid: false, type: null, normalized: '', error: 'Email address or mobile number is required.' };
  }

  if (trimmed.includes('@')) {
    const email = normalizeEmail(trimmed);
    if (!isValidEmail(email)) {
      return { valid: false, type: 'email', normalized: '', error: 'Please enter a valid email address.' };
    }
    return { valid: true, type: 'email', normalized: email };
  }

  const phoneCheck = validateAndNormalizePhone(trimmed, defaultCountry);
  if (!phoneCheck.valid) {
    return { valid: false, type: 'phone', normalized: '', error: phoneCheck.error };
  }

  return { valid: true, type: 'phone', normalized: phoneCheck.e164 };
};

const maskDestination = (destination, channel) => {
  if (!destination) return '';
  if (channel === 'email' || destination.includes('@')) {
    const [local, domain] = destination.split('@');
    if (!domain) return '***';
    const visible = local.length <= 2 ? local.charAt(0) : local.slice(0, 2);
    return `${visible}${'*'.repeat(Math.max(3, local.length - 2))}@${domain}`;
  }

  const digits = destination.replace(/\s+/g, '');
  if (digits.length <= 4) return '****';
  const prefix = digits.startsWith('+') ? digits.slice(0, Math.min(3, digits.length - 4)) : '';
  const suffix = digits.slice(-4);
  const maskedCount = Math.max(4, digits.length - prefix.length - suffix.length);
  return `${prefix}${'*'.repeat(maskedCount)}${suffix}`;
};

module.exports = {
  normalizeEmail,
  isValidEmail,
  validateAndNormalizePhone,
  parseIdentifier,
  maskDestination
};
