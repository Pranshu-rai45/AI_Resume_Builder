const { v4: uuidv4 } = require('uuid');
const VerificationChallenge = require('../models/VerificationChallenge');
const OtpSendLog = require('../models/OtpSendLog');
const emailService = require('./emailService');
const smsService = require('./smsService');
const {
  generateSixDigitOtp,
  computeOtpDigest,
  verifyOtpDigest,
  generateSingleUseToken,
  hashSingleUseToken,
  getOtpConfig
} = require('../utils/otpUtils');

const PURPOSE_LABELS = {
  REGISTER_EMAIL: 'email registration',
  REGISTER_PHONE: 'mobile registration',
  RESET_PASSWORD: 'password reset',
  ADMIN_RESET_PASSWORD: 'administrator password reset',
  CHANGE_EMAIL: 'email update',
  CHANGE_PHONE: 'mobile update',
  ADMIN_VERIFY_EMAIL: 'administrator email verification'
};

const createAppError = (message, statusCode = 400, extra = {}) => {
  const err = new Error(message);
  err.statusCode = statusCode;
  Object.assign(err, extra);
  return err;
};

/**
 * Enforce 60s resend cooldown and max 3 sends per 15 minutes per destination.
 */
const enforceSendLimits = async (destination, purpose, { ignoreCooldown = false } = {}) => {
  const { resendSeconds, maxSendsPer15Min } = getOtpConfig();
  const now = new Date();
  const windowStart = new Date(now.getTime() - 15 * 60 * 1000);

  if (!ignoreCooldown) {
    const latest = await VerificationChallenge.findOne({
      destination,
      purpose,
      consumedAt: null,
      verifiedAt: null
    })
      .sort({ createdAt: -1 })
      .lean();

    if (latest && latest.resendAvailableAt && new Date(latest.resendAvailableAt) > now) {
      const retryAfter = Math.ceil((new Date(latest.resendAvailableAt).getTime() - now.getTime()) / 1000);
      throw createAppError(
        `Please wait ${retryAfter} seconds before requesting another verification code.`,
        429,
        { retryAfter: Math.min(retryAfter, resendSeconds) }
      );
    }
  }

  const recentSendCount = await OtpSendLog.countDocuments({
    destination,
    createdAt: { $gte: windowStart }
  });

  if (recentSendCount >= maxSendsPer15Min) {
    throw createAppError(
      'Maximum OTP send limit reached for this destination. Please try again after 15 minutes.',
      429
    );
  }
};

/**
 * Issue a new single-use OTP verification challenge and deliver via Email or SMS.
 */
const issueChallenge = async ({
  userId = null,
  pendingRegistrationId = null,
  destination,
  channel,
  purpose,
  name = '',
  requestIp = null,
  ignoreCooldown = false
}) => {
  const { expiryMinutes, resendSeconds, maxAttempts } = getOtpConfig();

  await enforceSendLimits(destination, purpose, { ignoreCooldown });

  const now = new Date();
  const expiresAt = new Date(now.getTime() + expiryMinutes * 60 * 1000);
  const resendAvailableAt = new Date(now.getTime() + resendSeconds * 1000);
  const challengeId = uuidv4();

  // Invalidate any previous unconsumed challenges for the same destination & purpose
  await VerificationChallenge.updateMany(
    { destination, purpose, consumedAt: null },
    { $set: { consumedAt: now } }
  );

  let providerMode = 'hmac';
  let otp = null;
  let otpDigest = null;

  if (channel === 'email') {
    otp = generateSixDigitOtp();
    otpDigest = computeOtpDigest({ otp, challengeId, destination, purpose });
  } else if (channel === 'sms') {
    const mode = smsService.getSmsProviderMode();
    if (!mode) {
      throw createAppError('SMS verification service is not configured on the server.', 503);
    }
    providerMode = mode;
    if (providerMode === 'hmac') {
      otp = generateSixDigitOtp();
      otpDigest = computeOtpDigest({ otp, challengeId, destination, purpose });
    } else {
      otpDigest = 'MANAGED_BY_TWILIO_VERIFY';
    }
  } else {
    throw createAppError('Unsupported verification channel.', 400);
  }

  const challenge = await VerificationChallenge.create({
    challengeId,
    userId,
    pendingRegistrationId,
    destination,
    channel,
    purpose,
    providerMode,
    otpDigest,
    expiresAt,
    attempts: 0,
    maxAttempts,
    resendAvailableAt,
    requestIp
  });

  const sendLog = await OtpSendLog.create({
    destination,
    purpose,
    requestIp,
    expiresAt: new Date(now.getTime() + 15 * 60 * 1000)
  });

  try {
    if (channel === 'email') {
      await emailService.sendOtpEmail({
        to: destination,
        name,
        otp,
        purposeLabel: PURPOSE_LABELS[purpose] || 'account verification',
        expiryMinutes
      });
    } else {
      await smsService.sendSmsOtp({ phone: destination, otp });
    }
  } catch (deliveryError) {
    // Roll back challenge & send log on provider failure so user isn't penalized
    await Promise.all([
      VerificationChallenge.deleteOne({ _id: challenge._id }).catch(() => {}),
      OtpSendLog.deleteOne({ _id: sendLog._id }).catch(() => {})
    ]);
    throw deliveryError;
  }

  return {
    challengeId,
    channel,
    purpose,
    expiresInSeconds: expiryMinutes * 60,
    resendAfterSeconds: resendSeconds
  };
};

/**
 * Verify a 6-digit OTP atomically, preventing brute-force attempts, expiration bypass, and race conditions.
 */
const verifyChallenge = async ({ challengeId, otp, expectedPurpose }) => {
  const cleanOtp = String(otp || '').trim();
  if (!/^\d{6}$/.test(cleanOtp)) {
    throw createAppError('Please enter a valid 6-digit verification code.', 400);
  }

  if (!challengeId) {
    throw createAppError('Verification challenge ID is required.', 400);
  }

  const existing = await VerificationChallenge.findOne({
    challengeId,
    purpose: expectedPurpose
  }).lean();

  if (!existing) {
    throw createAppError('Invalid or expired verification code.', 400);
  }

  if (existing.consumedAt || existing.verifiedAt) {
    throw createAppError('This verification code has already been used. Please request a new one.', 400);
  }

  const now = new Date();
  if (new Date(existing.expiresAt) <= now) {
    throw createAppError('Verification code has expired. Please request a new one.', 400);
  }

  if (existing.attempts >= existing.maxAttempts) {
    throw createAppError('Maximum verification attempts exceeded. Please request a new code.', 429);
  }

  // Atomically increment attempts before validating to prevent concurrent race condition
  const locked = await VerificationChallenge.findOneAndUpdate(
    {
      _id: existing._id,
      consumedAt: null,
      verifiedAt: null,
      expiresAt: { $gt: now },
      attempts: { $lt: existing.maxAttempts }
    },
    { $inc: { attempts: 1 } },
    { new: true }
  ).select('+otpDigest');

  if (!locked) {
    throw createAppError('Verification code is expired, exhausted, or already used.', 400);
  }

  let isMatch = false;
  if (locked.providerMode === 'twilio_verify') {
    isMatch = await smsService.verifyTwilioSmsOtp({ phone: locked.destination, otp: cleanOtp });
  } else {
    isMatch = verifyOtpDigest({
      otp: cleanOtp,
      challengeId: locked.challengeId,
      destination: locked.destination,
      purpose: locked.purpose,
      storedDigest: locked.otpDigest
    });
  }

  if (!isMatch) {
    const remaining = Math.max(0, locked.maxAttempts - locked.attempts);
    throw createAppError(
      remaining > 0
        ? `Invalid verification code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
        : 'Maximum verification attempts exceeded. Please request a new code.',
      remaining > 0 ? 400 : 429
    );
  }

  const verifiedNow = new Date();

  if (expectedPurpose === 'RESET_PASSWORD' || expectedPurpose === 'ADMIN_RESET_PASSWORD') {
    const { token: resetToken, digest: resetTokenDigest } = generateSingleUseToken();
    const resetExpiresAt = new Date(verifiedNow.getTime() + 10 * 60 * 1000);

    const finalized = await VerificationChallenge.findOneAndUpdate(
      { _id: locked._id, verifiedAt: null, consumedAt: null },
      {
        $set: {
          verifiedAt: verifiedNow,
          resetTokenDigest,
          resetTokenExpiresAt: resetExpiresAt,
          expiresAt: resetExpiresAt
        }
      },
      { new: true }
    );

    if (!finalized) {
      throw createAppError('This verification code has already been used.', 400);
    }

    return {
      challenge: finalized,
      resetToken
    };
  }

  const finalized = await VerificationChallenge.findOneAndUpdate(
    { _id: locked._id, verifiedAt: null, consumedAt: null },
    { $set: { verifiedAt: verifiedNow, consumedAt: verifiedNow } },
    { new: true }
  );

  if (!finalized) {
    throw createAppError('This verification code has already been used.', 400);
  }

  return { challenge: finalized };
};

/**
 * Atomically consume a short-lived single-use password reset token.
 */
const consumeResetToken = async ({ challengeId, resetToken, expectedPurpose = 'RESET_PASSWORD' }) => {
  if (!challengeId || !resetToken) {
    throw createAppError('Reset token and verification reference are required.', 400);
  }

  const digest = hashSingleUseToken(resetToken);
  const now = new Date();

  const consumed = await VerificationChallenge.findOneAndUpdate(
    {
      challengeId,
      purpose: expectedPurpose,
      resetTokenDigest: digest,
      verifiedAt: { $ne: null },
      consumedAt: null,
      resetTokenExpiresAt: { $gt: now }
    },
    { $set: { consumedAt: now } },
    { new: true }
  );

  if (!consumed) {
    throw createAppError('Password reset session is invalid or has expired. Please request a new OTP.', 400);
  }

  return consumed;
};

module.exports = {
  issueChallenge,
  verifyChallenge,
  consumeResetToken
};
