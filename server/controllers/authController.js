const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const User = require('../models/User');
const PendingRegistration = require('../models/PendingRegistration');
const VerificationChallenge = require('../models/VerificationChallenge');
const { trackEvent } = require('../utils/analyticsTracker');
const { sendTokenResponse, generateMfaChallengeToken } = require('../utils/generateToken');
const { getWebsiteSettings } = require('../middleware/maintenance');
const emailService = require('../services/emailService');
const otpService = require('../services/otpService');
const smsService = require('../services/smsService');
const {
  normalizeEmail,
  isValidEmail,
  validateAndNormalizePhone,
  parseIdentifier,
  maskDestination
} = require('../utils/contactUtils');

const GENERIC_RECOVERY_MESSAGE = 'If an eligible account exists, a verification code will be sent.';

const ensureConsistentDelay = async (startMs, targetMs = 260) => {
  const elapsed = Date.now() - startMs;
  if (elapsed < targetMs) {
    await new Promise((resolve) => setTimeout(resolve, targetMs - elapsed));
  }
};

// @desc    Step 1 of Registration: Validate details, store PendingRegistration, send Email OTP
// @route   POST /api/auth/register
// @access  Public
const register = async (req, res, next) => {
  try {
    const settings = await getWebsiteSettings();
    if (settings.maintenanceMode) {
      return res.status(503).json({
        success: false,
        code: 'MAINTENANCE_MODE',
        message: settings.maintenanceMessage || 'ResumeAI is undergoing scheduled maintenance. Please check back shortly.'
      });
    }
    if (settings.registrationEnabled === false) {
      return res.status(403).json({
        success: false,
        code: 'REGISTRATION_DISABLED',
        message: 'New account registration is currently disabled by the administrator.'
      });
    }

    const { name, email, phone, countryCode = 'IN', password, confirmPassword } = req.body;

    if (!name || !String(name).trim()) {
      return res.status(400).json({ success: false, message: 'Full name is required.' });
    }
    const cleanName = String(name).trim();

    if (!isValidEmail(email)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
    }
    const normalizedEmail = normalizeEmail(email);

    const phoneCheck = validateAndNormalizePhone(phone, countryCode || 'IN');
    if (!phoneCheck.valid) {
      return res.status(400).json({ success: false, message: phoneCheck.error });
    }
    const normalizedPhone = phoneCheck.e164;

    if (!password || String(password).length < 8) {
      return res.status(400).json({ success: false, message: 'Password must be at least 8 characters.' });
    }
    if (confirmPassword !== undefined && password !== confirmPassword) {
      return res.status(400).json({ success: false, message: 'Passwords do not match.' });
    }

    // Check existing activated users for duplicate email or phone
    const [existingEmailUser, existingPhoneUser] = await Promise.all([
      User.findOne({ email: normalizedEmail }).select('_id').lean(),
      User.findOne({ phone: normalizedPhone }).select('_id').lean()
    ]);

    if (existingEmailUser) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }
    if (existingPhoneUser) {
      return res.status(409).json({ success: false, message: 'An account with this mobile number already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

    // Clean up any stale unactivated pending registrations for same email or phone
    await PendingRegistration.deleteMany({
      $or: [{ email: normalizedEmail }, { phone: normalizedPhone }]
    });

    const pending = await PendingRegistration.create({
      name: cleanName,
      email: normalizedEmail,
      phone: normalizedPhone,
      passwordHash,
      isEmailVerified: false,
      isPhoneVerified: false,
      expiresAt
    });

    let challenge;
    try {
      challenge = await otpService.issueChallenge({
        pendingRegistrationId: pending._id,
        destination: normalizedEmail,
        channel: 'email',
        purpose: 'REGISTER_EMAIL',
        name: cleanName,
        requestIp: req.ip,
        ignoreCooldown: false
      });
    } catch (issueErr) {
      await PendingRegistration.deleteOne({ _id: pending._id }).catch(() => {});
      throw issueErr;
    }

    res.status(201).json({
      success: true,
      message: 'Verification code sent to your email address.',
      pendingRegistrationId: pending._id,
      challengeId: challenge.challengeId,
      maskedDestination: maskDestination(normalizedEmail, 'email'),
      channel: 'email',
      purpose: 'REGISTER_EMAIL',
      expiresInSeconds: challenge.expiresInSeconds,
      resendAfterSeconds: challenge.resendAfterSeconds
    });
  } catch (error) {
    next(error);
  }
};

const activatePendingUser = async (pending, res, { phoneVerified = false } = {}) => {
  const now = new Date();
  let user;
  try {
    user = await User.create({
      name: pending.name,
      email: pending.email,
      phone: pending.phone,
      password: pending.passwordHash,
      isVerified: true,
      isEmailVerified: true,
      isPhoneVerified: phoneVerified,
      emailVerifiedAt: pending.emailVerifiedAt || now,
      phoneVerifiedAt: phoneVerified ? now : null,
      accountStatus: 'active',
      isActive: true,
      tokenVersion: 0
    });
  } catch (createErr) {
    if (createErr.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email or mobile number already exists.'
      });
    }
    throw createErr;
  }

  await Promise.all([
    PendingRegistration.deleteOne({ _id: pending._id }).catch(() => {}),
    VerificationChallenge.deleteMany({ pendingRegistrationId: pending._id }).catch(() => {})
  ]);

  trackEvent(user._id, 'register', { email: user.email });
  emailService.sendWelcomeEmail(user.email, user.name).catch((err) => {
    console.error('Welcome email failed:', err.message);
  });

  return sendTokenResponse(user, 201, res);
};

// @desc    Step 2 of Registration: Verify Email OTP, then send SMS OTP (or activate if SMS provider not configured)
// @route   POST /api/auth/verify-email
// @access  Public
const verifyEmailOtp = async (req, res, next) => {
  try {
    const { challengeId, otp } = req.body;

    const { challenge } = await otpService.verifyChallenge({
      challengeId,
      otp,
      expectedPurpose: 'REGISTER_EMAIL'
    });

    if (!challenge.pendingRegistrationId) {
      return res.status(400).json({ success: false, message: 'Registration session not found. Please start again.' });
    }

    const pending = await PendingRegistration.findOneAndUpdate(
      { _id: challenge.pendingRegistrationId, expiresAt: { $gt: new Date() } },
      { $set: { isEmailVerified: true, emailVerifiedAt: new Date() } },
      { new: true }
    ).select('+passwordHash');

    if (!pending) {
      return res.status(400).json({ success: false, message: 'Registration session has expired. Please register again.' });
    }

    // If no SMS provider is configured on the server, activate account after verified Email OTP (leaving isPhoneVerified=false honestly)
    if (!smsService.getSmsProviderMode()) {
      return activatePendingUser(pending, res, { phoneVerified: false });
    }

    // Automatically initiate mobile OTP once email is verified
    const phoneChallenge = await otpService.issueChallenge({
      pendingRegistrationId: pending._id,
      destination: pending.phone,
      channel: 'sms',
      purpose: 'REGISTER_PHONE',
      name: pending.name,
      requestIp: req.ip,
      ignoreCooldown: true
    });

    res.json({
      success: true,
      message: 'Email verified! Verification code sent to your mobile number.',
      emailVerified: true,
      pendingRegistrationId: pending._id,
      challengeId: phoneChallenge.challengeId,
      maskedDestination: maskDestination(pending.phone, 'sms'),
      channel: 'sms',
      purpose: 'REGISTER_PHONE',
      expiresInSeconds: phoneChallenge.expiresInSeconds,
      resendAfterSeconds: phoneChallenge.resendAfterSeconds
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Send SMS OTP for an email-verified pending registration (or authenticated user changing phone)
// @route   POST /api/auth/send-phone-otp
// @access  Public (bound to verified pendingRegistrationId)
const sendPhoneOtp = async (req, res, next) => {
  try {
    const { pendingRegistrationId } = req.body;
    if (!pendingRegistrationId) {
      return res.status(400).json({ success: false, message: 'Pending registration ID is required.' });
    }

    const pending = await PendingRegistration.findOne({
      _id: pendingRegistrationId,
      expiresAt: { $gt: new Date() }
    });

    if (!pending) {
      return res.status(400).json({ success: false, message: 'Registration session has expired. Please register again.' });
    }

    if (!pending.isEmailVerified) {
      return res.status(403).json({ success: false, message: 'Please verify your email address first.' });
    }

    const phoneChallenge = await otpService.issueChallenge({
      pendingRegistrationId: pending._id,
      destination: pending.phone,
      channel: 'sms',
      purpose: 'REGISTER_PHONE',
      name: pending.name,
      requestIp: req.ip
    });

    res.json({
      success: true,
      message: 'Verification code sent to your mobile number.',
      pendingRegistrationId: pending._id,
      challengeId: phoneChallenge.challengeId,
      maskedDestination: maskDestination(pending.phone, 'sms'),
      channel: 'sms',
      purpose: 'REGISTER_PHONE',
      expiresInSeconds: phoneChallenge.expiresInSeconds,
      resendAfterSeconds: phoneChallenge.resendAfterSeconds
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Step 3 of Registration: Verify Mobile OTP, activate User account, issue JWT
// @route   POST /api/auth/verify-phone
// @access  Public
const verifyPhoneOtp = async (req, res, next) => {
  try {
    const { challengeId, otp } = req.body;

    const { challenge } = await otpService.verifyChallenge({
      challengeId,
      otp,
      expectedPurpose: 'REGISTER_PHONE'
    });

    if (!challenge.pendingRegistrationId) {
      return res.status(400).json({ success: false, message: 'Registration session not found. Please register again.' });
    }

    const pending = await PendingRegistration.findOne({
      _id: challenge.pendingRegistrationId,
      expiresAt: { $gt: new Date() }
    }).select('+passwordHash');

    if (!pending) {
      return res.status(400).json({ success: false, message: 'Registration session has expired. Please register again.' });
    }

    if (!pending.isEmailVerified) {
      return res.status(403).json({ success: false, message: 'Email verification must be completed before activating your account.' });
    }

    return activatePendingUser(pending, res, { phoneVerified: true });
  } catch (error) {
    next(error);
  }
};

// @desc    Resend OTP for an active verification challenge
// @route   POST /api/auth/resend-otp
// @access  Public
const resendOtp = async (req, res, next) => {
  const startedAt = Date.now();
  try {
    const { challengeId, purpose } = req.body;
    if (!challengeId || !purpose) {
      return res.status(400).json({ success: false, message: 'Challenge ID and purpose are required.' });
    }

    const prev = await VerificationChallenge.findOne({ challengeId, purpose }).lean();

    if (!prev) {
      // For RESET_PASSWORD, avoid revealing whether challengeId was real vs synthetic decoy
      if (purpose === 'RESET_PASSWORD') {
        await ensureConsistentDelay(startedAt);
        return res.json({
          success: true,
          message: GENERIC_RECOVERY_MESSAGE,
          challengeId,
          resendAfterSeconds: 60
        });
      }
      return res.status(400).json({ success: false, message: 'Verification session expired. Please restart the process.' });
    }

    let name = '';
    if (prev.pendingRegistrationId) {
      const pending = await PendingRegistration.findOne({
        _id: prev.pendingRegistrationId,
        expiresAt: { $gt: new Date() }
      }).lean();
      if (!pending) {
        return res.status(400).json({ success: false, message: 'Registration session expired. Please register again.' });
      }
      if (purpose === 'REGISTER_PHONE' && !pending.isEmailVerified) {
        return res.status(403).json({ success: false, message: 'Please verify your email address first.' });
      }
      name = pending.name;
    } else if (prev.userId) {
      const user = await User.findById(prev.userId).select('name').lean();
      name = user?.name || '';
    }

    const nextChallenge = await otpService.issueChallenge({
      userId: prev.userId,
      pendingRegistrationId: prev.pendingRegistrationId,
      destination: prev.destination,
      channel: prev.channel,
      purpose: prev.purpose,
      name,
      requestIp: req.ip
    });

    res.json({
      success: true,
      message: 'A new verification code has been sent.',
      challengeId: nextChallenge.challengeId,
      maskedDestination: maskDestination(prev.destination, prev.channel),
      channel: prev.channel,
      purpose: prev.purpose,
      expiresInSeconds: nextChallenge.expiresInSeconds,
      resendAfterSeconds: nextChallenge.resendAfterSeconds
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Login user with Email OR Mobile Number + Password
// @route   POST /api/auth/login
// @access  Public
const login = async (req, res, next) => {
  try {
    const rawIdentifier = req.body.identifier ?? req.body.email;
    const { password, countryCode = 'IN' } = req.body;

    if (!rawIdentifier || !password) {
      return res.status(400).json({ success: false, message: 'Please provide your email or mobile number and password.' });
    }

    const parsed = parseIdentifier(String(rawIdentifier), countryCode);
    if (!parsed.valid) {
      return res.status(400).json({ success: false, message: parsed.error });
    }

    const query = parsed.type === 'email'
      ? { email: parsed.normalized }
      : { phone: parsed.normalized };

    const user = await User.findOne(query).select('+password');
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid email, mobile number or password.' });
    }

    if (!user.isActive || user.accountStatus === 'pending') {
      return res.status(401).json({ success: false, message: 'Invalid email, mobile number or password.' });
    }

    // If logging in by mobile number, require phone to be verified
    if (parsed.type === 'phone' && !user.isPhoneVerified) {
      return res.status(401).json({ success: false, message: 'Invalid email, mobile number or password.' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid email, mobile number or password.' });
    }

    if (user.isBlocked || user.deletedAt || user.accountStatus === 'suspended') {
      return res.status(403).json({
        success: false,
        code: 'ACCOUNT_BLOCKED',
        message: user.deletedAt
          ? 'This account has been deactivated. Contact support for assistance.'
          : 'Your account has been blocked by an administrator. Contact support for assistance.'
      });
    }

    const settings = await getWebsiteSettings();
    if (settings.maintenanceMode && user.role !== 'admin') {
      return res.status(503).json({
        success: false,
        code: 'MAINTENANCE_MODE',
        message: settings.maintenanceMessage || 'ResumeAI is undergoing scheduled maintenance. Please check back shortly.'
      });
    }

    const now = new Date();
    User.updateOne({ _id: user._id }, { $set: { lastLogin: now, lastActiveAt: now } }).catch(() => {});
    trackEvent(user._id, 'login');

    // Administrators must always complete MFA before receiving an admin session
    if (user.role === 'admin') {
      const mfaToken = generateMfaChallengeToken(user._id, user.tokenVersion ?? 0);
      return res.status(200).json({
        success: true,
        mfaRequired: true,
        mfaSetupRequired: !user.mfaEnabled,
        mfaToken
      });
    }

    sendTokenResponse(user, 200, res, { mfaVerified: false });
  } catch (error) {
    next(error);
  }
};

// @desc    Get current user
// @route   GET /api/auth/me
// @access  Private
const getMe = async (req, res) => {
  const userObj = req.user.toJSON ? req.user.toJSON() : { ...req.user };
  userObj.mfaVerified = Boolean(req.auth?.mfa);
  res.json({ success: true, user: userObj });
};

// @desc    Logout user
// @route   POST /api/auth/logout
// @access  Private
const logout = (req, res) => {
  res.cookie('token', '', { expires: new Date(0), httpOnly: true });
  res.json({ success: true, message: 'Logged out successfully.' });
};

// @desc    Step 1 of Password Recovery: Send OTP to verified email or mobile (anti-enumeration)
// @route   POST /api/auth/forgot-password
// @access  Public
const forgotPassword = async (req, res, next) => {
  const startedAt = Date.now();
  try {
    const rawIdentifier = req.body.identifier ?? req.body.email;
    const { countryCode = 'IN' } = req.body;

    const parsed = parseIdentifier(String(rawIdentifier || ''), countryCode);
    if (!parsed.valid) {
      return res.status(400).json({ success: false, message: parsed.error });
    }

    const channel = parsed.type === 'email' ? 'email' : 'sms';
    const masked = maskDestination(parsed.normalized, channel);

    const query = parsed.type === 'email'
      ? { email: parsed.normalized }
      : { phone: parsed.normalized };

    const user = await User.findOne(query).lean();

    const isEligible = Boolean(
      user &&
      user.role !== 'admin' &&
      user.isActive &&
      user.accountStatus !== 'suspended' &&
      user.accountStatus !== 'pending' &&
      ((parsed.type === 'email' && user.isEmailVerified) ||
        (parsed.type === 'phone' && user.isPhoneVerified))
    );

    let challengeId = uuidv4(); // Decoy challengeId when account is ineligible/absent
    let resendAfterSeconds = 60;

    if (isEligible) {
      const destination = parsed.type === 'email' ? user.email : user.phone;
      const challenge = await otpService.issueChallenge({
        userId: user._id,
        destination,
        channel,
        purpose: 'RESET_PASSWORD',
        name: user.name,
        requestIp: req.ip
      });
      challengeId = challenge.challengeId;
      resendAfterSeconds = challenge.resendAfterSeconds;
    }

    await ensureConsistentDelay(startedAt);

    res.json({
      success: true,
      message: GENERIC_RECOVERY_MESSAGE,
      challengeId,
      maskedDestination: masked,
      channel,
      purpose: 'RESET_PASSWORD',
      resendAfterSeconds
    });
  } catch (error) {
    // Only propagate explicit rate limit / provider config/delivery errors; keep enumeration safe
    next(error);
  }
};

// @desc    Step 2 of Password Recovery: Verify 6-digit OTP and issue single-use reset token
// @route   POST /api/auth/verify-reset-otp
// @access  Public
const verifyResetOtp = async (req, res, next) => {
  try {
    const { challengeId, otp } = req.body;

    const { challenge, resetToken } = await otpService.verifyChallenge({
      challengeId,
      otp,
      expectedPurpose: 'RESET_PASSWORD'
    });

    res.json({
      success: true,
      message: 'Verification successful. You may now reset your password.',
      challengeId: challenge.challengeId,
      resetToken
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Step 3 of Password Recovery: Atomically consume reset token, update password, invalidate all sessions
// @route   POST /api/auth/reset-password
// @access  Public
const resetPassword = async (req, res, next) => {
  try {
    const { challengeId, resetToken, password, confirmPassword } = req.body;

    if (!password || !confirmPassword) {
      return res.status(400).json({ success: false, message: 'Please provide password and confirm password.' });
    }
    if (password !== confirmPassword) {
      return res.status(400).json({ success: false, message: 'Passwords do not match.' });
    }
    if (String(password).length < 8) {
      return res.status(400).json({ success: false, message: 'Password must be at least 8 characters.' });
    }

    const challenge = await otpService.consumeResetToken({ challengeId, resetToken });

    if (!challenge.userId) {
      return res.status(400).json({ success: false, message: 'Invalid password reset session.' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const updatedUser = await User.findOneAndUpdate(
      { _id: challenge.userId, isActive: true },
      {
        $set: {
          password: passwordHash,
          passwordChangedAt: new Date(),
          resetPasswordToken: undefined,
          resetPasswordExpires: undefined
        },
        $inc: { tokenVersion: 1 }
      },
      { new: true }
    );

    if (!updatedUser) {
      return res.status(404).json({ success: false, message: 'Account not found or deactivated.' });
    }

    // Clear any leftover auth cookie and do NOT auto-login
    res.cookie('token', '', { expires: new Date(0), httpOnly: true });

    if (updatedUser.isEmailVerified && updatedUser.email) {
      emailService.sendPasswordChangedEmail(updatedUser.email, updatedUser.name).catch((err) => {
        console.error('Password changed notification failed:', err.message);
      });
    }

    res.json({
      success: true,
      message: 'Your password has been reset successfully.'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Change password (authenticated)
// @route   PUT /api/auth/change-password
// @access  Private
const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: 'Please provide current and new password.' });
    }
    if (String(newPassword).length < 8) {
      return res.status(400).json({ success: false, message: 'New password must be at least 8 characters.' });
    }

    const user = await User.findById(req.user._id).select('+password');
    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Current password is incorrect.' });
    }

    user.password = newPassword;
    user.passwordChangedAt = new Date();
    user.tokenVersion = (user.tokenVersion ?? 0) + 1;
    await user.save();

    sendTokenResponse(user, 200, res);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  register,
  verifyEmailOtp,
  sendPhoneOtp,
  verifyPhoneOtp,
  resendOtp,
  login,
  getMe,
  logout,
  forgotPassword,
  verifyResetOtp,
  resetPassword,
  changePassword
};
