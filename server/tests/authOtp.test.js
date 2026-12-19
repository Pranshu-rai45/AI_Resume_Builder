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
const authController = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const errorHandler = require('../middleware/errorHandler');

const sentEmails = [];
let emailShouldFail = false;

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

describe('Email OTP Authentication, Registration & Password Recovery Suite', () => {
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
  });

  after(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  beforeEach(async () => {
    sentEmails.length = 0;
    emailShouldFail = false;
    await Promise.all([
      User.deleteMany({}),
      PendingRegistration.deleteMany({}),
      VerificationChallenge.deleteMany({}),
      OtpSendLog.deleteMany({})
    ]);
  });

  it('1 & 6: registers with optional phone, verifies Email OTP, and activates user with JWT (no Mobile OTP)', async () => {
    // Register WITHOUT mobile number
    const regNoPhone = await invokeController(authController.register, {
      body: {
        name: 'Aarav Sharma',
        email: '  Aarav@Example.COM ',
        password: 'Password@123',
        confirmPassword: 'Password@123'
      }
    });

    assert.equal(regNoPhone.statusCode, 201);
    assert.equal(regNoPhone.body.success, true);
    assert.equal(regNoPhone.body.channel, 'email');
    assert.ok(regNoPhone.body.challengeId);
    assert.equal(sentEmails.length, 1);
    assert.equal(sentEmails[0].to, 'aarav@example.com');
    assert.equal(sentEmails[0].subject, 'Your ResumeAI Verification Code');
    assert.equal(await User.countDocuments({}), 0); // Account must NOT activate before Email OTP verification

    const emailOtp = sentEmails[0].otp;
    assert.match(emailOtp, /^\d{6}$/);

    const verifyEmailRes = await invokeController(authController.verifyEmailOtp, {
      body: { challengeId: regNoPhone.body.challengeId, otp: emailOtp }
    });
    assert.equal(verifyEmailRes.statusCode, 201);
    assert.ok(verifyEmailRes.body.token);
    assert.equal(verifyEmailRes.body.user.email, 'aarav@example.com');
    assert.equal(verifyEmailRes.body.user.phone, null);
    assert.equal(verifyEmailRes.body.user.isEmailVerified, true);
    assert.equal(verifyEmailRes.body.user.isPhoneVerified, false);

    // Register another user WITH optional phone -> activates immediately on Email OTP with isPhoneVerified: false
    const regWithPhone = await invokeController(authController.register, {
      body: {
        name: 'Priya Verma',
        email: 'priya@example.com',
        phone: '9876543210',
        countryCode: 'IN',
        password: 'Password@123',
        confirmPassword: 'Password@123'
      }
    });
    assert.equal(regWithPhone.statusCode, 201);

    const priyaOtpEmail = sentEmails.find((e) => e.to === 'priya@example.com' && e.otp);
    const verifyWithPhone = await invokeController(authController.verifyEmailOtp, {
      body: { challengeId: regWithPhone.body.challengeId, otp: priyaOtpEmail.otp }
    });
    assert.equal(verifyWithPhone.statusCode, 201);
    assert.equal(verifyWithPhone.body.user.phone, '+919876543210');
    assert.equal(verifyWithPhone.body.user.isEmailVerified, true);
    assert.equal(verifyWithPhone.body.user.isPhoneVerified, false);
    assert.equal(await PendingRegistration.countDocuments({}), 0);
  });

  it('2: rejects invalid email format and invalid optional mobile format', async () => {
    const resEmail = await invokeController(authController.register, {
      body: {
        name: 'Test User',
        email: 'invalid-email',
        password: 'Password@123',
        confirmPassword: 'Password@123'
      }
    });
    assert.equal(resEmail.statusCode, 400);

    const resPhone = await invokeController(authController.register, {
      body: {
        name: 'Test User',
        email: 'valid@example.com',
        phone: '12345',
        countryCode: 'IN',
        password: 'Password@123',
        confirmPassword: 'Password@123'
      }
    });
    assert.equal(resPhone.statusCode, 400);
  });

  it('4 & 5: rejects duplicate email and duplicate optional phone registration', async () => {
    const passwordHash = await bcrypt.hash('Password@123', 10);
    await User.create({
      name: 'Existing User',
      email: 'existing@example.com',
      phone: '+919876543210',
      password: passwordHash,
      isEmailVerified: true,
      accountStatus: 'active'
    });

    const dupEmail = await invokeController(authController.register, {
      body: {
        name: 'Dup Email',
        email: 'EXISTING@example.com',
        password: 'Password@123',
        confirmPassword: 'Password@123'
      }
    });
    assert.equal(dupEmail.statusCode, 409);

    const dupPhone = await invokeController(authController.register, {
      body: {
        name: 'Dup Phone',
        email: 'newmail@example.com',
        phone: '9876543210',
        countryCode: 'IN',
        password: 'Password@123',
        confirmPassword: 'Password@123'
      }
    });
    assert.equal(dupPhone.statusCode, 409);
  });

  it('7 & 10: tracks incorrect Email OTP and blocks after 5 failed attempts', async () => {
    const regRes = await invokeController(authController.register, {
      body: {
        name: 'Attempt Tester',
        email: 'attempts@example.com',
        password: 'Password@123',
        confirmPassword: 'Password@123'
      }
    });

    for (let i = 1; i <= 4; i++) {
      const bad = await invokeController(authController.verifyEmailOtp, {
        body: { challengeId: regRes.body.challengeId, otp: '000000' }
      });
      assert.equal(bad.statusCode, 400);
    }

    const fifth = await invokeController(authController.verifyEmailOtp, {
      body: { challengeId: regRes.body.challengeId, otp: '000000' }
    });
    assert.equal(fifth.statusCode, 429);

    // Even the real OTP must now fail because max attempts were exhausted
    const realAfterExhaust = await invokeController(authController.verifyEmailOtp, {
      body: { challengeId: regRes.body.challengeId, otp: sentEmails[0].otp }
    });
    assert.equal(realAfterExhaust.statusCode, 429);
  });

  it('8: rejects an expired Email OTP', async () => {
    const regRes = await invokeController(authController.register, {
      body: {
        name: 'Expired Tester',
        email: 'expired@example.com',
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

  it('9: enforces 60s resend cooldown and max 3 sends per 15 min', async () => {
    const regRes = await invokeController(authController.register, {
      body: {
        name: 'Resend Tester',
        email: 'resend@example.com',
        password: 'Password@123',
        confirmPassword: 'Password@123'
      }
    });

    const immediateResend = await invokeController(authController.resendOtp, {
      body: { challengeId: regRes.body.challengeId, purpose: 'REGISTER_EMAIL' }
    });
    assert.equal(immediateResend.statusCode, 429);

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

  it('11, 12 & 13: supports login by email or verified phone and rejects wrong password with generic message', async () => {
    const passwordHash = await bcrypt.hash('MySecret@99', 10);
    await User.create({
      name: 'Login User',
      email: 'loginuser@example.com',
      phone: '+919876543214',
      password: passwordHash,
      isEmailVerified: true,
      isPhoneVerified: true,
      accountStatus: 'active'
    });

    const emailLogin = await invokeController(authController.login, {
      body: { identifier: 'loginuser@example.com', password: 'MySecret@99' }
    });
    assert.equal(emailLogin.statusCode, 200);
    assert.ok(emailLogin.body.token);

    const phoneLogin = await invokeController(authController.login, {
      body: { identifier: '9876543214', countryCode: 'IN', password: 'MySecret@99' }
    });
    assert.equal(phoneLogin.statusCode, 200);
    assert.ok(phoneLogin.body.token);

    const wrongPass = await invokeController(authController.login, {
      body: { identifier: 'loginuser@example.com', password: 'WrongPassword!' }
    });
    assert.equal(wrongPass.statusCode, 401);
    assert.equal(wrongPass.body.message, 'Invalid email, mobile number or password.');
  });

  it('14-20: handles Email OTP recovery, blocks bypass/reuse/expired token, revokes old JWTs and rejects old password', async () => {
    const passwordHash = await bcrypt.hash('OldPassword@123', 10);
    const user = await User.create({
      name: 'Recovery User',
      email: 'recover@example.com',
      password: passwordHash,
      isEmailVerified: true,
      accountStatus: 'active'
    });

    const loginRes = await invokeController(authController.login, {
      body: { identifier: 'recover@example.com', password: 'OldPassword@123' }
    });
    const oldToken = loginRes.body.token;
    assert.ok(oldToken);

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

    // 17: Reuse of already verified OTP must fail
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

    // 19: Request fresh Email OTP and reset password cleanly
    await VerificationChallenge.updateMany({}, { $set: { resendAvailableAt: new Date(Date.now() - 1000) } });
    const fpFresh = await invokeController(authController.forgotPassword, {
      body: { identifier: 'recover@example.com' }
    });
    assert.equal(fpFresh.statusCode, 200);
    assert.equal(sentEmails.length, 2);

    const verifiedFresh = await invokeController(authController.verifyResetOtp, {
      body: { challengeId: fpFresh.body.challengeId, otp: sentEmails[1].otp }
    });
    assert.equal(verifiedFresh.statusCode, 200);

    const resetSuccess = await invokeController(authController.resetPassword, {
      body: {
        challengeId: fpFresh.body.challengeId,
        resetToken: verifiedFresh.body.resetToken,
        password: 'NewPassword@123',
        confirmPassword: 'NewPassword@123'
      }
    });
    assert.equal(resetSuccess.statusCode, 200);
    assert.equal(resetSuccess.body.message, 'Your password has been reset successfully.');
    assert.equal(resetSuccess.body.token, undefined);

    const oldTokenCheck = await invokeController(protect, {
      headers: { authorization: `Bearer ${oldToken}` }
    });
    assert.equal(oldTokenCheck.statusCode, 401);

    // 20: Old password rejected, new password accepted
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

  it('21: preserves legacy users for email login while blocking OTP recovery to unverified contacts', async () => {
    const legacyHash = await bcrypt.hash('LegacyPass@123', 12);
    await User.collection.insertOne({
      name: 'Legacy User',
      email: 'legacy@example.com',
      password: legacyHash,
      role: 'user',
      plan: 'free',
      isActive: true,
      accountStatus: 'active',
      isEmailVerified: false,
      isPhoneVerified: false,
      tokenVersion: 0,
      createdAt: new Date(),
      updatedAt: new Date()
    });

    const legacyLogin = await invokeController(authController.login, {
      body: { identifier: 'legacy@example.com', password: 'LegacyPass@123' }
    });
    assert.equal(legacyLogin.statusCode, 200);
    assert.ok(legacyLogin.body.token);

    const legacyFp = await invokeController(authController.forgotPassword, {
      body: { identifier: 'legacy@example.com' }
    });
    assert.equal(legacyFp.statusCode, 200);
    assert.equal(legacyFp.body.message, 'If an eligible account exists, a verification code will be sent.');
    assert.equal(sentEmails.length, 0);
  });

  it('22: handles email provider failure gracefully without dangling challenges or pending registrations', async () => {
    emailShouldFail = true;
    const emailFailRes = await invokeController(authController.register, {
      body: {
        name: 'Email Fail',
        email: 'emailfail@example.com',
        password: 'Password@123',
        confirmPassword: 'Password@123'
      }
    });
    assert.equal(emailFailRes.statusCode, 502);
    assert.equal(await VerificationChallenge.countDocuments({}), 0);
    assert.equal(await PendingRegistration.countDocuments({}), 0);
  });
});
