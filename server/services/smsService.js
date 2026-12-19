const twilio = require('twilio');

let customSmsProviderOverride = null;

const setSmsProviderForTesting = (provider) => {
  customSmsProviderOverride = provider;
};

const isConfigured = (val, placeholders = []) => {
  if (!val || typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  return !placeholders.some((p) => trimmed.toLowerCase().includes(p.toLowerCase()));
};

const hasTwilioVerifyConfig = () =>
  isConfigured(process.env.TWILIO_ACCOUNT_SID, ['your_twilio', 'ACxxxx']) &&
  isConfigured(process.env.TWILIO_AUTH_TOKEN, ['your_twilio']) &&
  isConfigured(process.env.TWILIO_VERIFY_SERVICE_SID, ['your_verify', 'VAxxxx']);

const hasMsg91Config = () =>
  isConfigured(process.env.MSG91_AUTH_KEY, ['your_msg91']) &&
  isConfigured(process.env.MSG91_TEMPLATE_ID, ['your_msg91']);

const getSmsProviderMode = () => {
  if (customSmsProviderOverride?.mode) return customSmsProviderOverride.mode;
  if (hasTwilioVerifyConfig()) return 'twilio_verify';
  if (hasMsg91Config()) return 'hmac';
  return null;
};

/**
 * Send an SMS OTP verification code.
 * - Uses Twilio Verify when TWILIO_* env vars are set (Twilio generates & manages the OTP).
 * - Uses MSG91 Flow/OTP API when MSG91_* env vars are set (self-managed HMAC OTP).
 * - Fails explicitly with 503 if no SMS provider is configured (never simulates success in production).
 */
const sendSmsOtp = async ({ phone, otp = null }) => {
  if (customSmsProviderOverride) {
    return customSmsProviderOverride.sendSmsOtp({ phone, otp });
  }

  if (hasTwilioVerifyConfig()) {
    try {
      const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
      const verification = await client.verify.v2
        .services(process.env.TWILIO_VERIFY_SERVICE_SID)
        .verifications.create({ to: phone, channel: 'sms' });

      if (process.env.NODE_ENV !== 'test') {
        console.log(`📱 Twilio Verify SMS initiated: ${verification.status}`);
      }
      return { provider: 'twilio_verify', mode: 'twilio_verify', sid: verification.sid };
    } catch (error) {
      console.error('❌ SMS delivery error (Twilio Verify):', error.code || error.message);
      const err = new Error('SMS verification could not be sent. Please try again.');
      err.statusCode = 502;
      throw err;
    }
  }

  if (hasMsg91Config()) {
    if (!otp) {
      throw new Error('OTP code is required when using MSG91.');
    }
    try {
      const response = await fetch('https://control.msg91.com/api/v5/flow/', {
        method: 'POST',
        headers: {
          authkey: process.env.MSG91_AUTH_KEY,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          template_id: process.env.MSG91_TEMPLATE_ID,
          recipients: [
            {
              mobiles: phone.replace(/^\+/, ''),
              var1: otp,
              otp
            }
          ]
        })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result.type === 'error') {
        console.error('❌ SMS delivery error (MSG91):', result.message || response.status);
        const err = new Error('SMS verification could not be sent. Please try again.');
        err.statusCode = 502;
        throw err;
      }
      return { provider: 'msg91', mode: 'hmac', requestId: result.request_id };
    } catch (error) {
      if (error.statusCode) throw error;
      console.error('❌ SMS delivery error (MSG91):', error.message);
      const err = new Error('SMS verification could not be sent. Please try again.');
      err.statusCode = 502;
      throw err;
    }
  }

  console.error('❌ SMS configuration error: Configure Twilio Verify (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_VERIFY_SERVICE_SID) or MSG91.');
  const configErr = new Error('SMS verification service is not configured on the server.');
  configErr.statusCode = 503;
  throw configErr;
};

/**
 * Verify a Twilio Verify SMS OTP code when providerMode === 'twilio_verify'.
 */
const verifyTwilioSmsOtp = async ({ phone, otp }) => {
  if (customSmsProviderOverride?.verifyTwilioSmsOtp) {
    return customSmsProviderOverride.verifyTwilioSmsOtp({ phone, otp });
  }

  if (!hasTwilioVerifyConfig()) {
    const configErr = new Error('SMS verification service is not configured on the server.');
    configErr.statusCode = 503;
    throw configErr;
  }

  try {
    const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
    const check = await client.verify.v2
      .services(process.env.TWILIO_VERIFY_SERVICE_SID)
      .verificationChecks.create({ to: phone, code: String(otp).trim() });

    return check.status === 'approved';
  } catch (error) {
    // Twilio returns 404 (code 20404) if verification expired or not found
    if (error.status === 404 || error.code === 20404) {
      return false;
    }
    console.error('❌ SMS verify error (Twilio Verify):', error.code || error.message);
    const err = new Error('SMS verification failed. Please try again.');
    err.statusCode = 502;
    throw err;
  }
};

module.exports = {
  sendSmsOtp,
  verifyTwilioSmsOtp,
  getSmsProviderMode,
  setSmsProviderForTesting
};
