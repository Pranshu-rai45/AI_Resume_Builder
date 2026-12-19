const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

// Isolated test environment configuration (never touches production/Atlas or sends real messages)
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_key_for_otp_suite_32chars';
process.env.OTP_SECRET = 'test_otp_hmac_secret_for_otp_suite_32chars';
process.env.OTP_EXPIRY_MINUTES = '5';
process.env.OTP_RESEND_SECONDS = '60';
process.env.OTP_MAX_ATTEMPTS = '5';
process.env.CLIENT_URL = 'http://localhost:5173';

const TEST_MONGO_URI = 'mongodb://127.0.0.1:27017/ai_resume_builder_otp_test';

const User = require('../models/User');
const PendingRegistration = require('../models/PendingRegistration');
const VerificationChallenge = require('../models/VerificationChallenge');
const OtpSendLog = require('../models/OtpSendLog');
const emailService = require('../services/emailService');
const smsService = require('../services/smsService');
const authController = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const errorHandler = require('../middleware/errorHandler');

const sentEmails = [];
const sentSms = [];
let emailShouldFail = false;
let smsShouldFail = false;

const invokeController = async (fn, { body = {}, params = {}, headers = {}, ip = '127.0.0.1', user = null } = {}) => {
  const req = { body, params, headers, cookies: {}, ip, user };
  const result = { statusCode: 200, body: null, cookies: {} };
  const res = {
    status(code) {
      result.statusCode = code;
      return this;
    },
    json(payload) {
      result.body = payload;
      return this;
    },
    cookie(name, value) {
      result.cookies[name] = value;
      return this;
    }
  };
  let nextErr = null;
  await fn(req, res, (err) => {
    nextErr = err;
  });
  if (nextErr) {
    errorHandler(nextErr, req, res, () => {});
  }
  return result;
};

const extractOtpFromEmail = (text, html) => {
  const fromText = String(text || '').match(/code is (\d{6})\b/);
  if (fromText) return fromText[1];
  const fromHtml = String(html || '').match(/>\s*(\d{6})\s*<\/span>/);
  return fromHtml ? fromHtml[1] : null;
};

describe('OTP Authentication, Dual Verification & Recovery Suite', () => {
  before(async () => {
    assert.ok(TEST_MONGO_URI.includes('ai_resume_builder_otp_test'), 'Must use isolated test DB');
    await mongoose.connect(TEST_MONGO_URI, { serverSelectionTimeoutMS: 5000 });
    await Promise.all([
      User.init(),
      PendingRegistration.init(),
      VerificationChallenge.init(),
      OtpSendLog.init()
    ]);

    emailService.setEmailProviderForTesting({
      sendEmail: async ({ to, subject, html, text }) => {
        if (emailShouldFail) {
          const err = new Error('Email could not be sent. Please try again.');
          err.statusCode = 502;
          throw err;
        }
        sentEmails.push({ to, subject, html, text, otp: extractOtpFromEmail(text, html) });
        return { provider: 'mock-email', id: `email-${sentEmails.length}` };
      }
    });

    smsService.setSmsProviderForTesting({
      mode: 'hmac',
      sendSmsOtp: async ({ phone, otp }) => {
        if (smsShouldFail) {
          const err = new Error('SMS verification could not be sent. Please try again.');
          err.statusCode = 502;
          throw err;
        }
        sentSms.push({ phone, otp });
        return { provider: 'mock-sms', mode: 'hmac' };
      }
    });
  });

  after(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  beforeEach(async () => {
    sentEmails.length = 0;
    sentSms.length = 0;
    emailShouldFail = false;
    smsShouldFail = false;
    await Promise.all([
      User.deleteMany({}),
      PendingRegistration.deleteMany({}),
      VerificationChallenge.deleteMany({}),
      OtpSendLog.deleteMany({})
    ]);
  });

  // 1, 6: Registration with valid details, correct email OTP & mobile OTP activation
  it('1 & 6: registers with valid details, verifies email OTP and mobile OTP, and activates user with JWT', async () => {
    const regRes = await invokeController(authController.register, {
      body: {
        name: 'Aarav Sharma',
        email: '  Aarav@Example.COM ',
        phone: '9876543210',
        countryCode: 'IN',
        password: 'Password@123',
        confirmPassword: 'Password@123'
      }
    });

    assert.equal(regRes.statusCode, 201);
    assert.equal(regRes.body.success, true);
    assert.ok(regRes.body.challengeId);
    assert.equal(sentEmails.length, 1);
    assert.equal(sentEmails[0].to, 'aarav@example.com');
    assert.equal(sentEmails[0].subject, 'Your ResumeAI Verification Code');
    assert.equal(await User.countDocuments({}), 0); // Account must NOT activate before verification

    // Verify email OTP
    const emailOtp = sentEmails[0].otp;
    assert.match(emailOtp, /^\d{6}$/);

    const verifyEmailRes = await invokeController(authController.verifyEmailOtp, {
      body: { challengeId: regRes.body.challengeId, otp: emailOtp }
    });
    assert.equal(verifyEmailRes.statusCode, 200);
    assert.equal(verifyEmailRes.body.emailVerified, true);
    assert.equal(sentSms.length, 1);
    assert.equal(sentSms[0].phone, '+919876543210');

    // Verify mobile OTP
    const phoneOtp = sentSms[0].otp;
    const verifyPhoneRes = await invokeController(authController.verifyPhoneOtp, {
      body: { challengeId: verifyEmailRes.body.challengeId, otp: phoneOtp }
    });

    assert.equal(verifyPhoneRes.statusCode, 201);
    assert.ok(verifyPhoneRes.body.token);
    assert.equal(verifyPhoneRes.body.user.email, 'aarav@example.com');
    assert.equal(verifyPhoneRes.body.user.phone, '+919876543210');
    assert.equal(verifyPhoneRes.body.user.isEmailVerified, true);
    assert.equal(verifyPhoneRes.body.user.isPhoneVerified, true);

    const savedUser = await User.findOne({ email: 'aarav@example.com' }).lean();
    assert.equal(savedUser.accountStatus, 'active');
    assert.equal(await PendingRegistration.countDocuments({}), 0);
  });

  // 2: Invalid email format
  it('2: rejects invalid email format', async () => {
    const res = await invokeController(authController.register, {
      body: {
        name: 'Test User',
        email: 'invalid-email',
        phone: '9876543210',
        countryCode: 'IN',
        password: 'Password@123',
        confirmPassword: 'Password@123'
      }
    });
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.success, false);
  });

  // 3: Invalid mobile number
  it('3: rejects invalid Indian mobile number', async () => {
    const res = await invokeController(authController.register, {
      body: {
        name: 'Test User',
        email: 'valid@example.com',
        phone: '12345',
        countryCode: 'IN',
        password: 'Password@123',
        confirmPassword: 'Password@123'
      }
    });
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.success, false);
  });

  // 4 & 5: Duplicate email & duplicate mobile registration
  it('4 & 5: rejects duplicate email and duplicate mobile number registration', async () => {
    await User.create({
      name: 'Existing User',
      email: 'existing@example.com',
      phone: '+919876500001',
      password: 'Password@123',
      isEmailVerified: true,
      isPhoneVerified: true,
      accountStatus: 'active'
    });

    const dupEmail = await invokeController(authController.register, {
      body: {
        name: 'Other',
        email: 'existing@example.com',
        phone: '9876500002',
        countryCode: 'IN',
        password: 'Password@123',
        confirmPassword: 'Password@123'
      }
    });
    assert.equal(dupEmail.statusCode, 409);

    const dupPhone = await invokeController(authController.register, {
      body: {
        name: 'Other',
        email: 'newemail@example.com',
        phone: '9876500001',
        countryCode: 'IN',
        password: 'Password@123',
        confirmPassword: 'Password@123'
      }
    });
    assert.equal(dupPhone.statusCode, 409);
  });

  // 7 & 10: Incorrect mobile OTP & maximum attempt limit
  it('7 & 10: tracks incorrect mobile OTP and blocks after 5 failed attempts', async () => {
    const regRes = await invokeController(authController.register, {
      body: {
        name: 'Attempt Tester',
        email: 'attempts@example.com',
        phone: '9876543211',
        countryCode: 'IN',
        password: 'Password@123',
        confirmPassword: 'Password@123'
      }
    });
    const emailRes = await invokeController(authController.verifyEmailOtp, {
      body: { challengeId: regRes.body.challengeId, otp: sentEmails[0].otp }
    });

    for (let i = 1; i <= 4; i++) {
      const bad = await invokeController(authController.verifyPhoneOtp, {
        body: { challengeId: emailRes.body.challengeId, otp: '000000' }
      });
      assert.equal(bad.statusCode, 400);
    }

    const fifth = await invokeController(authController.verifyPhoneOtp, {
      body: { challengeId: emailRes.body.challengeId, otp: '000000' }
    });
    assert.equal(fifth.statusCode, 429);

    // Even the real OTP must now fail because max attempts were exhausted
    const realAfterExhaust = await invokeController(authController.verifyPhoneOtp, {
      body: { challengeId: emailRes.body.challengeId, otp: sentSms[0].otp }
    });
    assert.equal(realAfterExhaust.statusCode, 429);
  });

  // 8: Expired OTP
  it('8: rejects an expired OTP', async () => {
    const regRes = await invokeController(authController.register, {
      body: {
        name: 'Expired Tester',
        email: 'expired@example.com',
        phone: '9876543212',
        countryCode: 'IN',
        password: 'Password@123',
        confirmPassword: 'Password@123'
      }
    });

    await VerificationChallenge.updateOne(
      { challengeId: regRes.body.challengeId },
      { $set: { expiresAt: new Date(Date.now() - 1000) } }
    );

    const res = await invokeController(authController.verifyEmailOtp, {
      body: { challengeId: regRes.body.challengeId, otp: sentEmails[0].otp }
    });
    assert.equal(res.statusCode, 400);
    assert.match(res.body.message, /expired/i);
  });

  // 9: OTP resend cooldown & 3-per-15-min limit
  it('9: enforces 60s resend cooldown and max 3 sends per 15 min', async () => {
    const regRes = await invokeController(authController.register, {
      body: {
        name: 'Resend Tester',
        email: 'resend@example.com',
        phone: '9876543213',
        countryCode: 'IN',
        password: 'Password@123',
        confirmPassword: 'Password@123'
      }
    });

    const immediateResend = await invokeController(authController.resendOtp, {
      body: { challengeId: regRes.body.challengeId, purpose: 'REGISTER_EMAIL' }
    });
    assert.equal(immediateResend.statusCode, 429);
    assert.match(immediateResend.body.message, /wait/i);

    // Simulate cooldown elapsed for 2nd & 3rd sends, then hit 3-send limit on 4th
    await VerificationChallenge.updateMany({}, { $set: { resendAvailableAt: new Date(Date.now() - 1000) } });
    const second = await invokeController(authController.resendOtp, {
      body: { challengeId: regRes.body.challengeId, purpose: 'REGISTER_EMAIL' }
    });
    assert.equal(second.statusCode, 200);

    await VerificationChallenge.updateMany({}, { $set: { resendAvailableAt: new Date(Date.now() - 1000) } });
    const third = await invokeController(authController.resendOtp, {
      body: { challengeId: second.body.challengeId, purpose: 'REGISTER_EMAIL' }
    });
    assert.equal(third.statusCode, 200);

    await VerificationChallenge.updateMany({}, { $set: { resendAvailableAt: new Date(Date.now() - 1000) } });
    const fourth = await invokeController(authController.resendOtp, {
      body: { challengeId: third.body.challengeId, purpose: 'REGISTER_EMAIL' }
    });
    assert.equal(fourth.statusCode, 429);
  });

  // 11, 12, 13: Login via email, login via mobile, incorrect password
  it('11, 12 & 13: supports login by email or mobile and rejects wrong password with generic message', async () => {
    await User.create({
      name: 'Login User',
      email: 'login@example.com',
      phone: '+919876543214',
      password: 'Password@123',
      isEmailVerified: true,
      isPhoneVerified: true,
      accountStatus: 'active'
    });

    const emailLogin = await invokeController(authController.login, {
      body: { identifier: 'LOGIN@EXAMPLE.COM', password: 'Password@123' }
    });
    assert.equal(emailLogin.statusCode, 200);
    assert.ok(emailLogin.body.token);

    const phoneLogin = await invokeController(authController.login, {
      body: { identifier: '9876543214', countryCode: 'IN', password: 'Password@123' }
    });
    assert.equal(phoneLogin.statusCode, 200);
    assert.ok(phoneLogin.body.token);

    const badPass = await invokeController(authController.login, {
      body: { identifier: '9876543214', password: 'WrongPassword!' }
    });
    assert.equal(badPass.statusCode, 401);
    assert.equal(badPass.body.message, 'Invalid email, mobile number or password.');

    const unknownUser = await invokeController(authController.login, {
      body: { identifier: 'nobody@example.com', password: 'Password@123' }
    });
    assert.equal(unknownUser.statusCode, 401);
    assert.equal(unknownUser.body.message, 'Invalid email, mobile number or password.');
  });

  // 14, 15, 16, 17, 18, 19, 20: Forgot password via email & mobile, reset gates, OTP reuse, expired token, session revocation & old password rejection
  it('14-20: handles email & mobile OTP recovery, blocks bypass/reuse/expired token, revokes old JWTs and rejects old password', async () => {
    const user = await User.create({
      name: 'Recovery User',
      email: 'recover@example.com',
      phone: '+919876543215',
      password: 'OldPassword@123',
      isEmailVerified: true,
      isPhoneVerified: true,
      accountStatus: 'active',
      tokenVersion: 0
    });

    // Issue an active JWT before password reset
    const preLogin = await invokeController(authController.login, {
      body: { identifier: 'recover@example.com', password: 'OldPassword@123' }
    });
    const oldToken = preLogin.body.token;

    // 14: Forgot password via email
    const fpEmail = await invokeController(authController.forgotPassword, {
      body: { identifier: 'recover@example.com' }
    });
    assert.equal(fpEmail.statusCode, 200);
    assert.equal(fpEmail.body.message, 'If an eligible account exists, a verification code will be sent.');
    assert.equal(sentEmails.length, 1);

    // 16: Attempting password reset without OTP verification must fail
    const bypassAttempt = await invokeController(authController.resetPassword, {
      body: {
        challengeId: fpEmail.body.challengeId,
        resetToken: 'fake-token',
        password: 'NewPassword@123',
        confirmPassword: 'NewPassword@123'
      }
    });
    assert.equal(bypassAttempt.statusCode, 400);

    // Verify reset OTP
    const emailOtp = sentEmails[0].otp;
    const verifiedOtp = await invokeController(authController.verifyResetOtp, {
      body: { challengeId: fpEmail.body.challengeId, otp: emailOtp }
    });
    assert.equal(verifiedOtp.statusCode, 200);
    assert.ok(verifiedOtp.body.resetToken);

    // 17: Reuse of already verified/consumed OTP must fail
    const reuseOtp = await invokeController(authController.verifyResetOtp, {
      body: { challengeId: fpEmail.body.challengeId, otp: emailOtp }
    });
    assert.equal(reuseOtp.statusCode, 400);

    // 18: Expired reset token must fail
    await VerificationChallenge.updateOne(
      { challengeId: fpEmail.body.challengeId },
      { $set: { resetTokenExpiresAt: new Date(Date.now() - 1000) } }
    );
    const expiredReset = await invokeController(authController.resetPassword, {
      body: {
        challengeId: fpEmail.body.challengeId,
        resetToken: verifiedOtp.body.resetToken,
        password: 'NewPassword@123',
        confirmPassword: 'NewPassword@123'
      }
    });
    assert.equal(expiredReset.statusCode, 400);

    // 15 & 19: Forgot password via mobile & successful password reset
    const fpPhone = await invokeController(authController.forgotPassword, {
      body: { identifier: '9876543215', countryCode: 'IN' }
    });
    assert.equal(fpPhone.statusCode, 200);
    assert.equal(sentSms.length, 1);

    const verifiedPhoneOtp = await invokeController(authController.verifyResetOtp, {
      body: { challengeId: fpPhone.body.challengeId, otp: sentSms[0].otp }
    });
    assert.equal(verifiedPhoneOtp.statusCode, 200);

    const resetSuccess = await invokeController(authController.resetPassword, {
      body: {
        challengeId: fpPhone.body.challengeId,
        resetToken: verifiedPhoneOtp.body.resetToken,
        password: 'NewPassword@123',
        confirmPassword: 'NewPassword@123'
      }
    });
    assert.equal(resetSuccess.statusCode, 200);
    assert.equal(resetSuccess.body.message, 'Your password has been reset successfully.');
    assert.equal(resetSuccess.body.token, undefined); // Must NOT auto-login

    // Verify old JWT was revoked by tokenVersion increment
    const oldTokenCheck = await invokeController(protect, {
      headers: { authorization: `Bearer ${oldToken}` }
    });
    assert.equal(oldTokenCheck.statusCode, 401);

    // 20: Old password must be rejected, new password must work
    const oldPassLogin = await invokeController(authController.login, {
      body: { identifier: 'recover@example.com', password: 'OldPassword@123' }
    });
    assert.equal(oldPassLogin.statusCode, 401);

    const newPassLogin = await invokeController(authController.login, {
      body: { identifier: 'recover@example.com', password: 'NewPassword@123' }
    });
    assert.equal(newPassLogin.statusCode, 200);
    assert.ok(newPassLogin.body.token);
  });

  // 21: Existing legacy user compatibility (unverified email/phone, active account)
  it('21: preserves legacy users for email login while blocking OTP recovery to unverified contacts', async () => {
    const legacyHash = await bcrypt.hash('LegacyPass@123', 12);
    await User.collection.insertOne({
      name: 'Legacy User',
      email: 'legacy@example.com',
      password: legacyHash,
      role: 'user',
      plan: 'free',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date()
    });

    // Legacy user can still sign in with email + password
    const legacyLogin = await invokeController(authController.login, {
      body: { identifier: 'legacy@example.com', password: 'LegacyPass@123' }
    });
    assert.equal(legacyLogin.statusCode, 200);
    assert.ok(legacyLogin.body.token);

    // Legacy unverified email must NOT receive OTP on forgot-password, yet returns generic 200
    const legacyFp = await invokeController(authController.forgotPassword, {
      body: { identifier: 'legacy@example.com' }
    });
    assert.equal(legacyFp.statusCode, 200);
    assert.equal(legacyFp.body.message, 'If an eligible account exists, a verification code will be sent.');
    assert.equal(sentEmails.length, 0);
  });

  // 22 & 23: Email provider failure & SMS provider failure
  it('22 & 23: handles email provider failure and SMS provider failure gracefully without dangling challenges', async () => {
    emailShouldFail = true;
    const emailFailRes = await invokeController(authController.register, {
      body: {
        name: 'Email Fail',
        email: 'emailfail@example.com',
        phone: '9876543216',
        countryCode: 'IN',
        password: 'Password@123',
        confirmPassword: 'Password@123'
      }
    });
    assert.equal(emailFailRes.statusCode, 502);
    assert.equal(await VerificationChallenge.countDocuments({}), 0);

    emailShouldFail = false;
    const regOk = await invokeController(authController.register, {
      body: {
        name: 'SMS Fail',
        email: 'smsfail@example.com',
        phone: '9876543217',
        countryCode: 'IN',
        password: 'Password@123',
        confirmPassword: 'Password@123'
      }
    });
    assert.equal(regOk.statusCode, 201);

    smsShouldFail = true;
    const smsFailRes = await invokeController(authController.verifyEmailOtp, {
      body: { challengeId: regOk.body.challengeId, otp: sentEmails[0].otp }
    });
    assert.equal(smsFailRes.statusCode, 502);
  });

  // 24: Email OTP activation when SMS provider is not configured
  it('24: activates account via verified Email OTP when no SMS provider is configured without falsifying phone verification', async () => {
    const origGetSmsMode = smsService.getSmsProviderMode;
    smsService.getSmsProviderMode = () => null;
    try {
      const regRes = await invokeController(authController.register, {
        body: {
          name: 'Email Only User',
          email: 'emailonly@example.com',
          phone: '9876543218',
          countryCode: 'IN',
          password: 'Password@123',
          confirmPassword: 'Password@123'
        }
      });
      assert.equal(regRes.statusCode, 201);
      assert.equal(sentEmails.length, 1);

      const verifyRes = await invokeController(authController.verifyEmailOtp, {
        body: { challengeId: regRes.body.challengeId, otp: sentEmails[0].otp }
      });
      assert.equal(verifyRes.statusCode, 201);
      assert.ok(verifyRes.body.token);
      assert.equal(verifyRes.body.user.isEmailVerified, true);
      assert.equal(verifyRes.body.user.isPhoneVerified, false);

      // Email login succeeds; unverified phone login remains rejected
      const emailLogin = await invokeController(authController.login, {
        body: { identifier: 'emailonly@example.com', password: 'Password@123' }
      });
      assert.equal(emailLogin.statusCode, 200);

      const phoneLogin = await invokeController(authController.login, {
        body: { identifier: '9876543218', countryCode: 'IN', password: 'Password@123' }
      });
      assert.equal(phoneLogin.statusCode, 401);
    } finally {
      smsService.getSmsProviderMode = origGetSmsMode;
    }
  });
});
