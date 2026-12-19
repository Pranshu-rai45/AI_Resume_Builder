const crypto = require('crypto');

const getOtpSecret = () => {
  const secret = process.env.OTP_SECRET || process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('OTP_SECRET or JWT_SECRET must be configured.');
  }
  return secret;
};

/**
 * Cryptographically secure 6-digit OTP generator (never Math.random()).
 */
const generateSixDigitOtp = () => {
  return crypto.randomInt(100000, 1000000).toString();
};

/**
 * Keyed HMAC-SHA256 digest bound to challengeId, destination, and purpose.
 */
const computeOtpDigest = ({ otp, challengeId, destination, purpose }) => {
  const payload = `${challengeId}:${destination}:${purpose}:${String(otp).trim()}`;
  return crypto
    .createHmac('sha256', getOtpSecret())
    .update(payload)
    .digest('hex');
};

const verifyOtpDigest = ({ otp, challengeId, destination, purpose, storedDigest }) => {
  if (!storedDigest || !otp) return false;
  const candidate = computeOtpDigest({ otp, challengeId, destination, purpose });
  const bufA = Buffer.from(candidate, 'hex');
  const bufB = Buffer.from(storedDigest, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};

const generateSingleUseToken = () => {
  const token = crypto.randomBytes(32).toString('hex');
  const digest = hashSingleUseToken(token);
  return { token, digest };
};

const hashSingleUseToken = (token) => {
  return crypto
    .createHmac('sha256', getOtpSecret())
    .update(String(token))
    .digest('hex');
};

const getOtpConfig = () => ({
  expiryMinutes: Math.max(parseInt(process.env.OTP_EXPIRY_MINUTES, 10) || 5, 1),
  resendSeconds: Math.max(parseInt(process.env.OTP_RESEND_SECONDS, 10) || 60, 15),
  maxAttempts: Math.max(parseInt(process.env.OTP_MAX_ATTEMPTS, 10) || 5, 1),
  maxSendsPer15Min: Math.max(parseInt(process.env.OTP_MAX_SENDS_WINDOW, 10) || 3, 1),
});

module.exports = {
  generateSixDigitOtp,
  computeOtpDigest,
  verifyOtpDigest,
  generateSingleUseToken,
  hashSingleUseToken,
  getOtpConfig
};
