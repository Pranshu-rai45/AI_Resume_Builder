const User = require('../models/User');
const { parseIdentifier } = require('../utils/contactUtils');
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

module.exports = {
  adminLogin,
  setupAdminMfa,
  verifyAdminMfaSetup,
  verifyAdminMfa
};
