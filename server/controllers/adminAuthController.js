const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const User = require('../models/User');
const VerificationChallenge = require('../models/VerificationChallenge');
const { parseIdentifier, normalizeEmail, isValidEmail, maskDestination } = require('../utils/contactUtils');
const otpService = require('../services/otpService');
const emailService = require('../services/emailService');
const { validateStrongPassword } = require('../scripts/resetAdminPassword');
const {
  generateMfaChallengeToken,
  verifyToken,
  sendTokenResponse
} = require('../utils/generateToken');
const {
  generateTotpSecret,
  verifyTotpCode,
  encryptSecret,
  decryptSecret,
  generateRecoveryCodes,
  hashRecoveryCode,
  buildOtpAuthUri,
  generateQrDataUrl
} = require('../utils/mfaUtils');
const { recordAuditLog } = require('../services/adminAuditService');
const { trackEvent } = require('../utils/analyticsTracker');

const INVALID_ADMIN_LOGIN_MSG = 'Invalid administrator credentials.';
const GENERIC_ADMIN_RECOVERY_MSG = 'If an eligible administrator account exists, a verification code will be sent.';

const ensureConsistentDelay = async (startMs, targetMs = 260) => {
  const elapsed = Date.now() - startMs;
  if (elapsed < targetMs) {
    await new Promise((resolve) => setTimeout(resolve, targetMs - elapsed));
  }
};

const verifyMfaChallengeJwt = async (mfaToken) => {
  if (!mfaToken) {
    const err = new Error('MFA session token is required.');
    err.statusCode = 401;
    throw err;
  }
  let decoded;
  try {
    decoded = verifyToken(mfaToken);
  } catch {
    const err = new Error('MFA session expired. Please sign in again.');
    err.statusCode = 401;
    throw err;
  }
  if (decoded.scope !== 'admin_mfa') {
    const err = new Error('Invalid MFA token scope.');
    err.statusCode = 401;
    throw err;
  }
  const user = await User.findById(decoded.id).select(
    '+password +mfaSecretEncrypted +mfaPendingSecretEncrypted +mfaRecoveryCodeHashes'
  );
  if (!user || user.role !== 'admin' || user.isBlocked || user.deletedAt || !user.isActive) {
    const err = new Error('Administrator account is not authorized.');
    err.statusCode = 403;
    throw err;
  }
  if ((decoded.tv ?? 0) !== (user.tokenVersion ?? 0)) {
    const err = new Error('Session invalidated. Please sign in again.');
    err.statusCode = 401;
    throw err;
  }
  return user;
};

// @desc    Admin Login Step 1 (Password check -> issues short-lived mfaToken)
// @route   POST /api/admin/auth/login
// @access  Public (admin role verified strictly on server)
const adminLogin = async (req, res, next) => {
  try {
    const rawIdentifier = req.body.identifier ?? req.body.email;
    const { password, countryCode = 'IN' } = req.body;

    if (!rawIdentifier || !password) {
      return res.status(400).json({ success: false, message: 'Email/mobile and password are required.' });
    }

    const parsed = parseIdentifier(String(rawIdentifier), countryCode);
    if (!parsed.valid) {
      return res.status(400).json({ success: false, message: parsed.error });
    }

    const query = parsed.type === 'email' ? { email: parsed.normalized } : { phone: parsed.normalized };
    const user = await User.findOne(query).select('+password');

    if (!user || user.role !== 'admin') {
      await recordAuditLog({
        actionType: 'ADMIN_LOGIN_FAILED',
        summary: 'Failed admin login attempt (account missing or non-admin)',
        result: 'failure',
        ipAddress: req.ip
      });
      return res.status(401).json({ success: false, message: INVALID_ADMIN_LOGIN_MSG });
    }

    if (user.isBlocked || user.deletedAt || !user.isActive || user.accountStatus === 'suspended') {
      await recordAuditLog({
        adminId: user._id,
        actionType: 'ADMIN_LOGIN_BLOCKED',
        targetResourceId: user._id,
        targetResourceType: 'User',
        summary: 'Blocked/inactive admin attempted sign-in',
        result: 'failure',
        ipAddress: req.ip
      });
      return res.status(403).json({ success: false, message: 'Administrator account is blocked or inactive.' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      await recordAuditLog({
        adminId: user._id,
        actionType: 'ADMIN_LOGIN_FAILED',
        targetResourceId: user._id,
        targetResourceType: 'User',
        summary: 'Invalid password on admin login attempt',
        result: 'failure',
        ipAddress: req.ip
      });
      return res.status(401).json({ success: false, message: INVALID_ADMIN_LOGIN_MSG });
    }

    const mfaToken = generateMfaChallengeToken(user._id, user.tokenVersion ?? 0);

    res.json({
      success: true,
      mfaRequired: true,
      mfaSetupRequired: !user.mfaEnabled,
      mfaToken
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Admin MFA Enrollment Step A: Generate QR Code & Recovery Codes
// @route   POST /api/admin/auth/mfa/setup
// @access  mfaToken
const setupAdminMfa = async (req, res, next) => {
  try {
    const user = await verifyMfaChallengeJwt(req.body.mfaToken);

    if (user.mfaEnabled) {
      return res.status(400).json({ success: false, message: 'MFA is already enabled for this administrator.' });
    }

    const secret = generateTotpSecret();
    const encryptedPending = encryptSecret(secret);
    const recoveryCodes = generateRecoveryCodes(8);
    const recoveryHashes = recoveryCodes.map(hashRecoveryCode);

    await User.updateOne(
      { _id: user._id },
      {
        $set: {
          mfaPendingSecretEncrypted: encryptedPending,
          mfaRecoveryCodeHashes: recoveryHashes
        }
      }
    );

    const otpAuthUri = buildOtpAuthUri({ email: user.email, secret });
    const qrDataUrl = await generateQrDataUrl(otpAuthUri);

    res.json({
      success: true,
      qrDataUrl,
      manualKey: secret,
      recoveryCodes
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Admin MFA Enrollment Step B: Verify initial 6-digit TOTP code & issue full admin JWT
// @route   POST /api/admin/auth/mfa/verify-setup
// @access  mfaToken
const verifyAdminMfaSetup = async (req, res, next) => {
  try {
    const { mfaToken, code } = req.body;
    const user = await verifyMfaChallengeJwt(mfaToken);

    if (!user.mfaPendingSecretEncrypted) {
      return res.status(400).json({ success: false, message: 'MFA setup has not been initiated.' });
    }

    const secret = decryptSecret(user.mfaPendingSecretEncrypted);
    if (!verifyTotpCode(secret, code)) {
      return res.status(400).json({ success: false, message: 'Invalid authenticator code. Please try again.' });
    }

    const updated = await User.findByIdAndUpdate(
      user._id,
      {
        $set: {
          mfaEnabled: true,
          mfaSecretEncrypted: user.mfaPendingSecretEncrypted,
          mfaPendingSecretEncrypted: null,
          mfaEnrolledAt: new Date(),
          lastLogin: new Date(),
          lastActiveAt: new Date()
        }
      },
      { new: true }
    );

    await recordAuditLog({
      adminId: user._id,
      actionType: 'ADMIN_MFA_ENROLLED',
      targetResourceId: user._id,
      targetResourceType: 'User',
      summary: `Administrator ${user.email} enrolled TOTP MFA and signed in`,
      result: 'success',
      ipAddress: req.ip
    });

    trackEvent(user._id, 'admin_login');
    sendTokenResponse(updated, 200, res, { mfaVerified: true });
  } catch (error) {
    next(error);
  }
};

// @desc    Admin Login Step 2: Verify 6-digit TOTP code or single-use recovery code
// @route   POST /api/admin/auth/mfa/verify
// @access  mfaToken
const verifyAdminMfa = async (req, res, next) => {
  try {
    const { mfaToken, code, recoveryCode } = req.body;
    const user = await verifyMfaChallengeJwt(mfaToken);

    if (!user.mfaEnabled || !user.mfaSecretEncrypted) {
      return res.status(400).json({ success: false, message: 'MFA enrollment is required first.' });
    }

    let verified = false;
    let usedRecovery = false;

    if (recoveryCode) {
      const candidateHash = hashRecoveryCode(recoveryCode);
      const idx = (user.mfaRecoveryCodeHashes || []).indexOf(candidateHash);
      if (idx !== -1) {
        // Atomically pull the single-use recovery code
        const pulled = await User.findOneAndUpdate(
          { _id: user._id, mfaRecoveryCodeHashes: candidateHash },
          { $pull: { mfaRecoveryCodeHashes: candidateHash } },
          { new: true }
        );
        if (pulled) {
          verified = true;
          usedRecovery = true;
        }
      }
    } else if (code) {
      const secret = decryptSecret(user.mfaSecretEncrypted);
      verified = verifyTotpCode(secret, code);
    }

    if (!verified) {
      await recordAuditLog({
        adminId: user._id,
        actionType: 'ADMIN_LOGIN_FAILED',
        targetResourceId: user._id,
        targetResourceType: 'User',
        summary: 'Invalid MFA code on admin login',
        result: 'failure',
        ipAddress: req.ip
      });
      return res.status(401).json({ success: false, message: 'Invalid verification code.' });
    }

    const updated = await User.findByIdAndUpdate(
      user._id,
      { $set: { lastLogin: new Date(), lastActiveAt: new Date() } },
      { new: true }
    );

    await recordAuditLog({
      adminId: user._id,
      actionType: 'ADMIN_LOGIN_SUCCESS',
      targetResourceId: user._id,
      targetResourceType: 'User',
      summary: usedRecovery
        ? `Administrator ${user.email} signed in using a single-use recovery code`
        : `Administrator ${user.email} signed in with TOTP MFA`,
      result: 'success',
      ipAddress: req.ip
    });

    trackEvent(user._id, 'admin_login');
    sendTokenResponse(updated, 200, res, { mfaVerified: true });
  } catch (error) {
    next(error);
  }
};

// @desc    Admin Forgot Password Step 1: Issue single-use Email OTP via Resend (anti-enumeration)
// @route   POST /api/admin/auth/forgot-password
// @access  Public (rate-limited, admin verified internally)
const forgotAdminPassword = async (req, res, next) => {
  const startedAt = Date.now();
  try {
    const rawEmail = req.body.email ?? req.body.identifier;
    if (!isValidEmail(rawEmail)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid administrator email address.' });
    }

    const email = normalizeEmail(rawEmail);
    const masked = maskDestination(email, 'email');
    const user = await User.findOne({ email }).select('name email role isEmailVerified isBlocked deletedAt isActive accountStatus').lean();

    const isEligible = Boolean(
      user &&
      user.role === 'admin' &&
      user.isEmailVerified &&
      user.isActive &&
      !user.isBlocked &&
      !user.deletedAt &&
      user.accountStatus !== 'suspended'
    );

    let challengeId = uuidv4();
    let resendAfterSeconds = 60;

    if (isEligible) {
      const challenge = await otpService.issueChallenge({
        userId: user._id,
        destination: user.email,
        channel: 'email',
        purpose: 'ADMIN_RESET_PASSWORD',
        name: user.name,
        requestIp: req.ip
      });
      challengeId = challenge.challengeId;
      resendAfterSeconds = challenge.resendAfterSeconds;

      await recordAuditLog({
        adminId: user._id,
        actionType: 'ADMIN_RESET_OTP_SENT',
        targetResourceId: user._id,
        targetResourceType: 'User',
        summary: `Admin password reset OTP issued to ${masked}`,
        result: 'success',
        ipAddress: req.ip
      });
    }

    await ensureConsistentDelay(startedAt);

    res.json({
      success: true,
      message: GENERIC_ADMIN_RECOVERY_MSG,
      challengeId,
      maskedDestination: masked,
      resendAfterSeconds
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Resend Admin Reset Email OTP (60s cooldown + max 3 per 15m enforced)
// @route   POST /api/admin/auth/resend-reset-otp
// @access  Public (rate-limited)
const resendAdminResetOtp = async (req, res, next) => {
  try {
    const { challengeId } = req.body;
    if (!challengeId) {
      return res.status(400).json({ success: false, message: 'Verification session expired. Please restart recovery.' });
    }

    const prev = await VerificationChallenge.findOne({
      challengeId,
      purpose: 'ADMIN_RESET_PASSWORD'
    }).lean();

    if (!prev || !prev.userId) {
      return res.status(400).json({ success: false, message: 'Verification session expired. Please restart recovery.' });
    }

    const user = await User.findById(prev.userId).select('name email role isEmailVerified isBlocked deletedAt isActive accountStatus').lean();
    if (!user || user.role !== 'admin' || !user.isEmailVerified || user.isBlocked || user.deletedAt || !user.isActive) {
      return res.status(400).json({ success: false, message: 'Verification session expired. Please restart recovery.' });
    }

    const nextChallenge = await otpService.issueChallenge({
      userId: user._id,
      destination: user.email,
      channel: 'email',
      purpose: 'ADMIN_RESET_PASSWORD',
      name: user.name,
      requestIp: req.ip
    });

    res.json({
      success: true,
      message: 'A new verification code has been sent.',
      challengeId: nextChallenge.challengeId,
      maskedDestination: maskDestination(user.email, 'email'),
      resendAfterSeconds: nextChallenge.resendAfterSeconds
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Admin Forgot Password Step 2A: Verify 6-digit Email OTP -> Enforce MFA verification
// @route   POST /api/admin/auth/verify-reset-otp
// @access  Public (rate-limited)
const verifyAdminResetOtp = async (req, res, next) => {
  try {
    const { challengeId, otp } = req.body;

    const { challenge, resetToken } = await otpService.verifyChallenge({
      challengeId,
      otp,
      expectedPurpose: 'ADMIN_RESET_PASSWORD'
    });

    const user = await User.findById(challenge.userId).select('role mfaEnabled isBlocked deletedAt isActive tokenVersion').lean();
    if (!user || user.role !== 'admin' || user.isBlocked || user.deletedAt || !user.isActive) {
      return res.status(403).json({ success: false, message: 'Administrator account is not authorized for recovery.' });
    }

    // Never silently bypass or disable MFA; handle pending enrollment through authorized owner CLI recovery
    if (!user.mfaEnabled) {
      await VerificationChallenge.updateOne(
        { challengeId: challenge.challengeId },
        { $set: { consumedAt: new Date() } }
      );
      await recordAuditLog({
        adminId: user._id,
        actionType: 'ADMIN_RESET_BLOCKED_PENDING_MFA',
        targetResourceId: user._id,
        targetResourceType: 'User',
        summary: 'Admin web password reset blocked because MFA enrollment is pending',
        result: 'failure',
        ipAddress: req.ip
      });
      return res.status(403).json({
        success: false,
        code: 'ADMIN_MFA_ENROLLMENT_REQUIRED',
        mfaPendingEnrollment: true,
        message: 'Authenticator MFA enrollment is pending for this account. Complete recovery using the authorized owner CLI (npm run reset-admin-password) and enroll MFA at /admin/login.'
      });
    }

    // Issue short-lived MFA stage token wrapping the single-use reset token (raw resetToken not exposed until MFA passes)
    const mfaStageToken = jwt.sign(
      {
        id: user._id,
        tv: user.tokenVersion ?? 0,
        cid: challenge.challengeId,
        rtk: resetToken,
        scope: 'admin_reset_mfa'
      },
      process.env.JWT_SECRET,
      { expiresIn: '10m' }
    );

    res.json({
      success: true,
      mfaRequired: true,
      challengeId: challenge.challengeId,
      mfaStageToken,
      message: 'Email OTP verified. Complete Authenticator MFA verification to continue.'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Admin Forgot Password Step 2B: Verify Authenticator TOTP or single-use recovery code -> Reveal single-use resetToken
// @route   POST /api/admin/auth/verify-reset-mfa
// @access  mfaStageToken
const verifyAdminResetMfa = async (req, res, next) => {
  try {
    const { mfaStageToken, code, recoveryCode } = req.body;
    if (!mfaStageToken) {
      return res.status(401).json({ success: false, message: 'Recovery MFA session token is required.' });
    }

    let decoded;
    try {
      decoded = verifyToken(mfaStageToken);
    } catch {
      return res.status(401).json({ success: false, message: 'Recovery MFA session expired. Please restart password recovery.' });
    }

    if (decoded.scope !== 'admin_reset_mfa' || !decoded.cid || !decoded.rtk) {
      return res.status(401).json({ success: false, message: 'Invalid recovery MFA token scope.' });
    }

    const user = await User.findById(decoded.id).select('+mfaSecretEncrypted +mfaRecoveryCodeHashes');
    if (!user || user.role !== 'admin' || user.isBlocked || user.deletedAt || !user.isActive) {
      return res.status(403).json({ success: false, message: 'Administrator account is not authorized.' });
    }
    if ((decoded.tv ?? 0) !== (user.tokenVersion ?? 0)) {
      return res.status(401).json({ success: false, message: 'Session invalidated. Please restart password recovery.' });
    }
    if (!user.mfaEnabled || !user.mfaSecretEncrypted) {
      return res.status(403).json({
        success: false,
        code: 'ADMIN_MFA_ENROLLMENT_REQUIRED',
        mfaPendingEnrollment: true,
        message: 'Authenticator MFA is not enrolled for this account.'
      });
    }

    let verified = false;
    let usedRecovery = false;

    if (recoveryCode) {
      const candidateHash = hashRecoveryCode(recoveryCode);
      if ((user.mfaRecoveryCodeHashes || []).includes(candidateHash)) {
        const pulled = await User.findOneAndUpdate(
          { _id: user._id, mfaRecoveryCodeHashes: candidateHash },
          { $pull: { mfaRecoveryCodeHashes: candidateHash } },
          { new: true }
        );
        if (pulled) {
          verified = true;
          usedRecovery = true;
        }
      }
    } else if (code) {
      const secret = decryptSecret(user.mfaSecretEncrypted);
      verified = verifyTotpCode(secret, code);
    }

    if (!verified) {
      await recordAuditLog({
        adminId: user._id,
        actionType: 'ADMIN_RESET_MFA_FAILED',
        targetResourceId: user._id,
        targetResourceType: 'User',
        summary: 'Failed Authenticator MFA check during admin password recovery',
        result: 'failure',
        ipAddress: req.ip
      });
      return res.status(401).json({ success: false, message: 'Invalid verification code.' });
    }

    await recordAuditLog({
      adminId: user._id,
      actionType: 'ADMIN_RESET_MFA_VERIFIED',
      targetResourceId: user._id,
      targetResourceType: 'User',
      summary: usedRecovery
        ? 'Admin recovery MFA verified via single-use recovery code'
        : 'Admin recovery MFA verified via Authenticator TOTP',
      result: 'success',
      ipAddress: req.ip
    });

    res.json({
      success: true,
      challengeId: decoded.cid,
      resetToken: decoded.rtk,
      message: 'MFA verified. You may now set your new administrator password.'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Admin Forgot Password Step 3: Consume single-use reset token, hash once, invalidate sessions, preserve MFA & data
// @route   POST /api/admin/auth/reset-password
// @access  Single-use resetToken
const resetAdminPassword = async (req, res, next) => {
  try {
    const { challengeId, resetToken, password, confirmPassword } = req.body;

    if (!password || !confirmPassword) {
      return res.status(400).json({ success: false, message: 'Password and confirm password are required.' });
    }
    if (password !== confirmPassword) {
      return res.status(400).json({ success: false, message: 'Passwords do not match.' });
    }

    const strengthError = validateStrongPassword(password);
    if (strengthError) {
      return res.status(400).json({ success: false, message: strengthError });
    }

    const challenge = await otpService.consumeResetToken({
      challengeId,
      resetToken,
      expectedPurpose: 'ADMIN_RESET_PASSWORD'
    });

    if (!challenge.userId) {
      return res.status(400).json({ success: false, message: 'Invalid administrator password reset session.' });
    }

    const adminUser = await User.findById(challenge.userId).select('name email role isEmailVerified isBlocked deletedAt isActive mfaEnabled').lean();
    if (!adminUser || adminUser.role !== 'admin' || adminUser.isBlocked || adminUser.deletedAt || !adminUser.isActive) {
      return res.status(403).json({ success: false, message: 'Administrator account is not authorized.' });
    }
    if (!adminUser.mfaEnabled) {
      return res.status(403).json({ success: false, message: 'Authenticator MFA enrollment is required before web password reset.' });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    // Update strictly password + session revocation fields; preserve role, MFA secrets, and resumes
    await User.updateOne(
      { _id: adminUser._id, role: 'admin' },
      {
        $set: {
          password: passwordHash,
          passwordChangedAt: new Date()
        },
        $inc: {
          tokenVersion: 1
        }
      }
    );

    res.cookie('token', '', { expires: new Date(0), httpOnly: true });

    await recordAuditLog({
      adminId: adminUser._id,
      actionType: 'ADMIN_PASSWORD_RESET_SUCCESS',
      targetResourceId: adminUser._id,
      targetResourceType: 'User',
      summary: `Administrator ${adminUser.email} reset password via OTP + MFA recovery (prior sessions revoked, MFA preserved)`,
      result: 'success',
      ipAddress: req.ip
    });

    if (adminUser.isEmailVerified && adminUser.email) {
      emailService.sendPasswordChangedEmail(adminUser.email, adminUser.name).catch((err) => {
        console.error('Admin password changed notification failed:', err.message);
      });
    }

    res.json({
      success: true,
      message: 'Password reset successfully.'
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  adminLogin,
  setupAdminMfa,
  verifyAdminMfaSetup,
  verifyAdminMfa,
  forgotAdminPassword,
  resendAdminResetOtp,
  verifyAdminResetOtp,
  verifyAdminResetMfa,
  resetAdminPassword
};
