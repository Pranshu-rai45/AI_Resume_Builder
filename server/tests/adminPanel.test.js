const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

// Isolated test DB & secrets (never touches production Atlas DB)
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_key_admin_suite_32chars';
process.env.OTP_SECRET = 'test_otp_hmac_secret_admin_suite_32chars';
process.env.MFA_ENCRYPTION_KEY = 'test_mfa_encryption_key_admin_suite_32c';
process.env.CLIENT_URL = 'http://localhost:5173';

const TEST_MONGO_URI = 'mongodb://127.0.0.1:27017/ai_resume_builder_admin_test';

const User = require('../models/User');
const Resume = require('../models/Resume');
const Analytics = require('../models/Analytics');
const Feedback = require('../models/Feedback');
const Announcement = require('../models/Announcement');
const WebsiteSettings = require('../models/WebsiteSettings');
const AdminAuditLog = require('../models/AdminAuditLog');
const VisitorSession = require('../models/VisitorSession');
const VerificationChallenge = require('../models/VerificationChallenge');
const OtpSendLog = require('../models/OtpSendLog');
const emailService = require('../services/emailService');

const { authenticateUser, checkAccountStatus } = require('../middleware/auth');
const authorizeAdmin = require('../middleware/admin');
const { checkMaintenanceMode, invalidateSettingsCache } = require('../middleware/maintenance');
const { generateAccessToken } = require('../utils/generateToken');
const { computeTotpCode, generateTotpSecret, encryptSecret, generateRecoveryCodes, hashRecoveryCode } = require('../utils/mfaUtils');

const adminAuthController = require('../controllers/adminAuthController');
const adminController = require('../controllers/adminController');
const authController = require('../controllers/authController');
const userController = require('../controllers/userController');
const resumeController = require('../controllers/resumeController');
const aiController = require('../controllers/aiController');
const feedbackController = require('../controllers/feedbackController');
const platformController = require('../controllers/platformController');
const errorHandler = require('../middleware/errorHandler');
const { provisionOwnerAdmin } = require('../scripts/createAdmin');
const { resetAdminPassword } = require('../scripts/resetAdminPassword');

const runExpressChain = async (middlewaresAndHandler, { body = {}, params = {}, query = {}, headers = {}, ip = '127.0.0.1' } = {}) => {
  const req = { body, params, query, headers, cookies: {}, ip, path: '/' };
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

  let idx = 0;
  const runNext = async (err) => {
    if (err) {
      errorHandler(err, req, res, () => {});
      return;
    }
    if (idx >= middlewaresAndHandler.length) return;
    const fn = middlewaresAndHandler[idx++];
    let nextPromise = null;
    await fn(req, res, (nextErr) => {
      nextPromise = runNext(nextErr);
      return nextPromise;
    });
    if (nextPromise) await nextPromise;
  };

  await runNext();
  return result;
};

describe('Admin Panel RBAC, MFA, Analytics, Settings & Security Suite', () => {
  before(async () => {
    await mongoose.connect(TEST_MONGO_URI);
  });

  after(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  beforeEach(async () => {
    invalidateSettingsCache();
    await Promise.all([
      User.deleteMany({}),
      Resume.deleteMany({}),
      Analytics.deleteMany({}),
      Feedback.deleteMany({}),
      Announcement.deleteMany({}),
      WebsiteSettings.deleteMany({}),
      AdminAuditLog.deleteMany({}),
      VisitorSession.deleteMany({}),
      VerificationChallenge.deleteMany({}),
      OtpSendLog.deleteMany({})
    ]);
  });

  const createTestUsers = async () => {
    const passwordHash = await bcrypt.hash('StrongPass@123', 10);
    const [normalUser, adminUser, secondAdmin] = await User.create([
      {
        name: 'Regular User',
        email: 'user@example.com',
        phone: '+919876543210',
        password: passwordHash,
        role: 'user',
        isEmailVerified: true,
        isPhoneVerified: true,
        accountStatus: 'active',
        isActive: true
      },
      {
        name: 'Owner Admin',
        email: 'owner@resumeai.app',
        phone: '+919811111111',
        password: passwordHash,
        role: 'admin',
        isEmailVerified: true,
        isPhoneVerified: true,
        accountStatus: 'active',
        isActive: true,
        promotedToAdminAt: new Date()
      },
      {
        name: 'Co Admin',
        email: 'coadmin@resumeai.app',
        password: passwordHash,
        role: 'admin',
        isEmailVerified: true,
        accountStatus: 'active',
        isActive: true
      }
    ]);
    return { normalUser, adminUser, secondAdmin };
  };

  it('rejects unauthenticated requests (401) and normal users (403) on admin APIs', async () => {
    const { normalUser } = await createTestUsers();

    // 1. Unauthenticated
    const unauthRes = await runExpressChain([authenticateUser, checkAccountStatus, authorizeAdmin, adminController.getDashboard]);
    assert.equal(unauthRes.statusCode, 401);

    // 2. Normal user token
    const userToken = generateAccessToken(normalUser._id, 0, { mfaVerified: false });
    const userRes = await runExpressChain([authenticateUser, checkAccountStatus, authorizeAdmin, adminController.getDashboard], {
      headers: { authorization: `Bearer ${userToken}` }
    });
    assert.equal(userRes.statusCode, 403);
  });

  it('prevents mass-assignment privilege escalation on profile update', async () => {
    const { normalUser } = await createTestUsers();
    const userToken = generateAccessToken(normalUser._id, 0);

    const res = await runExpressChain([authenticateUser, userController.updateProfile], {
      headers: { authorization: `Bearer ${userToken}` },
      body: { name: 'Updated Name', role: 'admin', isBlocked: false, plan: 'enterprise' }
    });
    assert.equal(res.statusCode, 200);

    const reloaded = await User.findById(normalUser._id).lean();
    assert.equal(reloaded.name, 'Updated Name');
    assert.equal(reloaded.role, 'user');
    assert.equal(reloaded.plan, 'free');
  });

  it('requires MFA for admin access, completes enrollment, verifies TOTP & consumes single-use recovery codes', async () => {
    const { adminUser } = await createTestUsers();

    // Admin JWT without MFA claim must be blocked on admin APIs
    const nonMfaAdminJwt = generateAccessToken(adminUser._id, 0, { mfaVerified: false });
    const blockedNoMfa = await runExpressChain([authenticateUser, checkAccountStatus, authorizeAdmin, adminController.getDashboard], {
      headers: { authorization: `Bearer ${nonMfaAdminJwt}` }
    });
    assert.equal(blockedNoMfa.statusCode, 403);
    assert.equal(blockedNoMfa.body.code, 'ADMIN_MFA_REQUIRED');

    // Step 1: Admin login -> issues short-lived mfaToken + mfaSetupRequired
    const loginRes = await runExpressChain([adminAuthController.adminLogin], {
      body: { identifier: 'owner@resumeai.app', password: 'StrongPass@123' }
    });
    assert.equal(loginRes.statusCode, 200);
    assert.equal(loginRes.body.mfaSetupRequired, true);
    assert.ok(loginRes.body.mfaToken);

    // mfaToken must NOT work as regular auth token
    const mfaTokenOnProtected = await runExpressChain([authenticateUser, userController.getProfile], {
      headers: { authorization: `Bearer ${loginRes.body.mfaToken}` }
    });
    assert.equal(mfaTokenOnProtected.statusCode, 401);

    // Step 2: Generate QR/secret setup & recovery codes
    const setupRes = await runExpressChain([adminAuthController.setupAdminMfa], {
      body: { mfaToken: loginRes.body.mfaToken }
    });
    assert.equal(setupRes.statusCode, 200);
    assert.ok(setupRes.body.qrDataUrl.startsWith('data:image/png;base64,'));
    assert.equal(setupRes.body.recoveryCodes.length, 8);
    const secret = setupRes.body.manualKey;

    // Step 3: Verify TOTP & receive full MFA-verified JWT
    const totp = computeTotpCode(secret, Math.floor(Date.now() / 1000 / 30));
    const verifySetupRes = await runExpressChain([adminAuthController.verifyAdminMfaSetup], {
      body: { mfaToken: loginRes.body.mfaToken, code: totp }
    });
    assert.equal(verifySetupRes.statusCode, 200);
    assert.equal(verifySetupRes.body.user.mfaVerified, true);

    // Admin dashboard succeeds with MFA-verified JWT
    const dashRes = await runExpressChain([authenticateUser, checkAccountStatus, authorizeAdmin, adminController.getDashboard], {
      headers: { authorization: `Bearer ${verifySetupRes.body.token}` }
    });
    assert.equal(dashRes.statusCode, 200);

    // Subsequent admin login prompts mfaRequired and accepts recovery code once (not twice)
    const login2 = await runExpressChain([adminAuthController.adminLogin], {
      body: { identifier: 'owner@resumeai.app', password: 'StrongPass@123' }
    });
    assert.equal(login2.body.mfaRequired, true);
    const firstRecoveryCode = setupRes.body.recoveryCodes[0];

    const recVerify = await runExpressChain([adminAuthController.verifyAdminMfa], {
      body: { mfaToken: login2.body.mfaToken, recoveryCode: firstRecoveryCode }
    });
    assert.equal(recVerify.statusCode, 200);

    const recReuse = await runExpressChain([adminAuthController.verifyAdminMfa], {
      body: { mfaToken: login2.body.mfaToken, recoveryCode: firstRecoveryCode }
    });
    assert.equal(recReuse.statusCode, 401);
  });

  it('blocks users, revokes active sessions immediately, prevents login, and allows login after unblock', async () => {
    const { normalUser, adminUser, secondAdmin } = await createTestUsers();
    await User.updateOne({ _id: adminUser._id }, { $set: { mfaEnabled: true } });
    const adminJwt = generateAccessToken(adminUser._id, 0, { mfaVerified: true });
    const userJwt = generateAccessToken(normalUser._id, 0);

    // Admin cannot self-block or block other admins
    const selfBlock = await runExpressChain([authenticateUser, checkAccountStatus, authorizeAdmin, adminController.blockUser], {
      headers: { authorization: `Bearer ${adminJwt}` },
      params: { id: String(adminUser._id) },
      body: { reason: 'Testing self block prevention' }
    });
    assert.equal(selfBlock.statusCode, 400);

    const peerBlock = await runExpressChain([authenticateUser, checkAccountStatus, authorizeAdmin, adminController.blockUser], {
      headers: { authorization: `Bearer ${adminJwt}` },
      params: { id: String(secondAdmin._id) },
      body: { reason: 'Testing peer admin prevention' }
    });
    assert.equal(peerBlock.statusCode, 403);

    // Block normal user
    const blockRes = await runExpressChain([authenticateUser, checkAccountStatus, authorizeAdmin, adminController.blockUser], {
      headers: { authorization: `Bearer ${adminJwt}` },
      params: { id: String(normalUser._id) },
      body: { reason: 'Abusive behavior' }
    });
    assert.equal(blockRes.statusCode, 200);

    // Existing JWT is revoked immediately
    const oldSessionRes = await runExpressChain([authenticateUser, checkAccountStatus, userController.getProfile], {
      headers: { authorization: `Bearer ${userJwt}` }
    });
    assert.equal(oldSessionRes.statusCode, 401);

    // Blocked user cannot log in
    const blockedLogin = await runExpressChain([authController.login], {
      body: { identifier: 'user@example.com', password: 'StrongPass@123' }
    });
    assert.equal(blockedLogin.statusCode, 403);
    assert.equal(blockedLogin.body.code, 'ACCOUNT_BLOCKED');

    // Unblock user -> can log in again
    const unblockRes = await runExpressChain([authenticateUser, checkAccountStatus, authorizeAdmin, adminController.unblockUser], {
      headers: { authorization: `Bearer ${adminJwt}` },
      params: { id: String(normalUser._id) },
      body: { reason: 'Verified appeal' }
    });
    assert.equal(unblockRes.statusCode, 200);

    const unblockedLogin = await runExpressChain([authController.login], {
      body: { identifier: 'user@example.com', password: 'StrongPass@123' }
    });
    assert.equal(unblockedLogin.statusCode, 200);
    assert.ok(unblockedLogin.body.token);
  });

  it('tracks accurate dashboard stats, online 2-min expiry, masked user search, and audit logs', async () => {
    const { normalUser, adminUser } = await createTestUsers();
    await User.updateOne({ _id: adminUser._id }, { $set: { mfaEnabled: true, lastActiveAt: new Date() } });
    // normalUser active 5 mins ago -> should NOT count as online
    await User.updateOne({ _id: normalUser._id }, { $set: { lastActiveAt: new Date(Date.now() - 5 * 60 * 1000) } });

    const adminJwt = generateAccessToken(adminUser._id, 0, { mfaVerified: true });
    const userJwt = generateAccessToken(normalUser._id, 0);

    // Anonymous visit + resume creation + download + feedback + failed AI
    await runExpressChain([platformController.recordWebsiteVisit], { body: { sessionId: 'visitor_session_123456' } });
    const createdResume = await runExpressChain([authenticateUser, checkAccountStatus, resumeController.createResume], {
      headers: { authorization: `Bearer ${userJwt}` },
      body: { title: 'Test Resume', template: 'latex' }
    });
    assert.equal(createdResume.statusCode, 201);

    // Export ID prevents double counting
    await runExpressChain([authenticateUser, checkAccountStatus, resumeController.trackDownload], {
      headers: { authorization: `Bearer ${userJwt}` },
      params: { id: String(createdResume.body.data._id) },
      body: { exportId: 'export-dedup-1' }
    });
    await runExpressChain([authenticateUser, checkAccountStatus, resumeController.trackDownload], {
      headers: { authorization: `Bearer ${userJwt}` },
      params: { id: String(createdResume.body.data._id) },
      body: { exportId: 'export-dedup-1' }
    });

    await Analytics.create({ user: normalUser._id, event: 'ai_used', metadata: { action: 'summary', durationMs: 420, totalTokens: 150 } });
    await Analytics.create({ user: normalUser._id, event: 'ai_failed', metadata: { action: 'skills', durationMs: 110 } });

    const fbRes = await runExpressChain([authenticateUser, checkAccountStatus, feedbackController.submitFeedback], {
      headers: { authorization: `Bearer ${userJwt}` },
      body: { category: 'Feature Request', subject: 'Dark mode polish', message: 'Love the maroon and gold theme!' }
    });
    assert.equal(fbRes.statusCode, 201);

    const dashRes = await runExpressChain([authenticateUser, checkAccountStatus, authorizeAdmin, adminController.getDashboard], {
      headers: { authorization: `Bearer ${adminJwt}` }
    });
    assert.equal(dashRes.statusCode, 200);
    const byId = Object.fromEntries(dashRes.body.data.cards.map((c) => [c.id, c.value]));
    assert.equal(byId.totalUsers, 3);
    assert.equal(byId.onlineUsers, 1); // Only admin active within 2 minutes
    assert.equal(byId.totalResumes, 1);
    assert.equal(byId.totalDownloads, 1); // Deduplicated!
    assert.equal(byId.totalAiRequests, 2);
    assert.equal(byId.failedAiRequests, 1);
    assert.equal(byId.totalFeedback, 1);
    assert.equal(byId.uniqueVisitors, 1);

    // Search users and confirm secrets are never leaked
    const usersRes = await runExpressChain([authenticateUser, checkAccountStatus, authorizeAdmin, adminController.getUsers], {
      headers: { authorization: `Bearer ${adminJwt}` },
      query: { search: 'Regular', page: '1', limit: '10' }
    });
    assert.equal(usersRes.statusCode, 200);
    assert.equal(usersRes.body.data.length, 1);
    assert.ok(usersRes.body.data[0].maskedEmail.includes('***'));
    assert.equal(usersRes.body.data[0].password, undefined);
    assert.equal(usersRes.body.data[0].mfaSecretEncrypted, undefined);

    // Analytics charts & template stats
    const chartsRes = await runExpressChain([authenticateUser, checkAccountStatus, authorizeAdmin, adminController.getAnalytics], {
      headers: { authorization: `Bearer ${adminJwt}` },
      query: { range: '30d' }
    });
    assert.equal(chartsRes.statusCode, 200);
    assert.equal(chartsRes.body.data.popularTemplates[0].template, 'latex');
  });

  it('enforces maintenance mode, daily AI limits, announcements, and activity audit logs', async () => {
    const { normalUser, adminUser } = await createTestUsers();
    await User.updateOne({ _id: adminUser._id }, { $set: { mfaEnabled: true } });
    const adminJwt = generateAccessToken(adminUser._id, 0, { mfaVerified: true });
    const userJwt = generateAccessToken(normalUser._id, 0);

    // Admin sets dailyAiLimit = 1, disabledTemplates = ['executive'], maintenanceMode = true
    const settingsRes = await runExpressChain([authenticateUser, checkAccountStatus, authorizeAdmin, adminController.updateSettings], {
      headers: { authorization: `Bearer ${adminJwt}` },
      body: {
        maintenanceMode: true,
        dailyAiLimit: 1,
        disabledTemplates: ['executive'],
        reason: 'Scheduled release maintenance'
      }
    });
    assert.equal(settingsRes.statusCode, 200);

    // Normal user hit by maintenance mode on resumes; admin still allowed
    const userMaint = await runExpressChain([authenticateUser, checkAccountStatus, checkMaintenanceMode, resumeController.getResumes], {
      headers: { authorization: `Bearer ${userJwt}` }
    });
    assert.equal(userMaint.statusCode, 503);
    assert.equal(userMaint.body.code, 'MAINTENANCE_MODE');

    const adminMaint = await runExpressChain([authenticateUser, checkAccountStatus, checkMaintenanceMode, resumeController.getResumes], {
      headers: { authorization: `Bearer ${adminJwt}` }
    });
    assert.equal(adminMaint.statusCode, 200);

    // Turn maintenance off, test disabled template & daily AI limit
    await runExpressChain([authenticateUser, checkAccountStatus, authorizeAdmin, adminController.updateSettings], {
      headers: { authorization: `Bearer ${adminJwt}` },
      body: { maintenanceMode: false }
    });

    const disabledTplRes = await runExpressChain([authenticateUser, checkAccountStatus, resumeController.createResume], {
      headers: { authorization: `Bearer ${userJwt}` },
      body: { title: 'Blocked Template', template: 'executive' }
    });
    assert.equal(disabledTplRes.statusCode, 403);

    // Daily AI limit check
    const todayIst = require('../utils/timezoneUtils').getIstDateString();
    await User.updateOne({ _id: normalUser._id }, { $set: { dailyAiUsageDate: todayIst, dailyAiUsageCount: 1 } });
    const limitRes = await runExpressChain([authenticateUser, checkAccountStatus, aiController.checkAILimit], {
      headers: { authorization: `Bearer ${userJwt}` }
    });
    assert.equal(limitRes.statusCode, 429);
    assert.equal(limitRes.body.code, 'DAILY_AI_LIMIT_REACHED');

    // Create published vs expired announcements -> only active appears on platform status
    await runExpressChain([authenticateUser, checkAccountStatus, authorizeAdmin, adminController.createAnnouncement], {
      headers: { authorization: `Bearer ${adminJwt}` },
      body: { title: 'Active Notice', message: 'Now live!', type: 'new_feature', isPublished: true }
    });
    await runExpressChain([authenticateUser, checkAccountStatus, authorizeAdmin, adminController.createAnnouncement], {
      headers: { authorization: `Bearer ${adminJwt}` },
      body: {
        title: 'Expired Notice',
        message: 'Old news',
        type: 'info',
        isPublished: true,
        expiresAt: new Date(Date.now() - 60000).toISOString()
      }
    });

    const statusRes = await runExpressChain([platformController.getPlatformStatus]);
    assert.equal(statusRes.statusCode, 200);
    assert.equal(statusRes.body.announcements.length, 1);
    assert.equal(statusRes.body.announcements[0].title, 'Active Notice');

    // Verify audit logs recorded all administrative changes
    const logsRes = await runExpressChain([authenticateUser, checkAccountStatus, authorizeAdmin, adminController.getActivityLogs], {
      headers: { authorization: `Bearer ${adminJwt}` }
    });
    assert.equal(logsRes.statusCode, 200);
    assert.ok(logsRes.body.data.length >= 3);
  });

  it('provisions owner admin via CLI safely (no double-hash, preserves existing resumes/password, enforces email OTP, prevents duplicates, and requires MFA on login)', async () => {
    const issuedOtps = [];
    const mockOtpService = {
      async issueChallenge({ destination, purpose }) {
        issuedOtps.push({ destination, purpose });
        return { challengeId: 'mock-challenge-1' };
      },
      async verifyChallenge({ challengeId, otp, expectedPurpose }) {
        assert.equal(challengeId, 'mock-challenge-1');
        assert.equal(expectedPurpose, 'ADMIN_VERIFY_EMAIL');
        if (otp !== '654321') {
          throw new Error('Invalid verification code.');
        }
        return { verified: true };
      }
    };

    // 1. New owner account provisioning with hidden password + real email OTP + explicit PROMOTE confirmation
    const hiddenAnswers = ['OwnerSecret@2026', 'OwnerSecret@2026'];
    const textAnswers = ['654321', 'PROMOTE'];
    const res1 = await provisionOwnerAdmin({
      adminName: 'Pranshu Rai',
      rawEmail: 'pranshurai846787@gmail.com',
      hiddenPromptFn: async () => hiddenAnswers.shift(),
      promptFn: async () => textAnswers.shift(),
      otpService: mockOtpService
    });
    assert.equal(res1.status, 'promoted');
    assert.equal(issuedOtps.length, 1);

    const owner = await User.findOne({ email: 'pranshurai846787@gmail.com' }).select('+password');
    assert.equal(owner.role, 'admin');
    assert.equal(owner.isEmailVerified, true);
    assert.equal(owner.isPhoneVerified, false);
    assert.equal(owner.isBlocked, false);
    // Verify single bcrypt hash works properly (not double-hashed)
    assert.equal(await owner.comparePassword('OwnerSecret@2026'), true);

    // 2. Main /api/auth/login enforces MFA for admin accounts rather than issuing bypass JWT
    const mainLoginRes = await runExpressChain([authController.login], {
      body: { identifier: 'pranshurai846787@gmail.com', password: 'OwnerSecret@2026' }
    });
    assert.equal(mainLoginRes.statusCode, 200);
    assert.equal(mainLoginRes.body.mfaRequired, true);
    assert.equal(mainLoginRes.body.mfaSetupRequired, true);
    assert.equal(mainLoginRes.body.token, undefined);

    // 3. Prevents duplicate admin account for another email
    await assert.rejects(
      () => provisionOwnerAdmin({
        adminName: 'Another User',
        rawEmail: 'second@example.com',
        promptFn: async () => 'PROMOTE',
        otpService: mockOtpService
      }),
      /Duplicate admin prevented/
    );

    // 4. Existing verified user preserves original password & resumes when promoted cleanly
    await User.deleteMany({});
    const existingPasswordHash = await bcrypt.hash('ExistingPass@99', 10);
    const existingUser = await User.create({
      name: 'Pranshu Rai',
      email: 'pranshurai846787@gmail.com',
      password: existingPasswordHash,
      role: 'user',
      isEmailVerified: true,
      accountStatus: 'active',
      tokenVersion: 2
    });
    await Resume.create({ user: existingUser._id, title: 'My Original Resume', template: 'modern' });

    const promoteExisting = await provisionOwnerAdmin({
      adminName: 'Pranshu Rai',
      rawEmail: 'pranshurai846787@gmail.com',
      promptFn: async () => 'PROMOTE',
      otpService: mockOtpService
    });
    assert.equal(promoteExisting.status, 'promoted');

    const promotedReloaded = await User.findById(existingUser._id).select('+password');
    assert.equal(promotedReloaded.role, 'admin');
    assert.equal(promotedReloaded.tokenVersion, 3); // Invalidated prior sessions
    assert.equal(await promotedReloaded.comparePassword('ExistingPass@99'), true);
    assert.equal(await Resume.countDocuments({ user: existingUser._id }), 1);

    // 5. Audit log recorded promotion
    const promotionLogs = await AdminAuditLog.countDocuments({ actionType: 'ADMIN_PROMOTED' });
    assert.equal(promotionLogs, 2);
  });

  it('resets existing admin password via resetAdminPassword script without double-hashing, creating, promoting, or wiping MFA/resumes', async () => {
    const { normalUser, adminUser } = await createTestUsers();

    // 1. Missing account -> rejects without creating user
    await assert.rejects(
      () => resetAdminPassword({
        rawEmail: 'missing@resumeai.app',
        promptFn: async () => 'RESET-ADMIN-PASSWORD',
        hiddenPromptFn: async () => 'NewStrong@2026'
      }),
      /No account found/
    );
    assert.equal(await User.findOne({ email: 'missing@resumeai.app' }), null);

    // 2. Non-admin account -> rejects without promoting to admin
    await assert.rejects(
      () => resetAdminPassword({
        rawEmail: normalUser.email,
        promptFn: async () => 'RESET-ADMIN-PASSWORD',
        hiddenPromptFn: async () => 'NewStrong@2026'
      }),
      /exists with role "user"/
    );
    const unchangedUser = await User.findById(normalUser._id).lean();
    assert.equal(unchangedUser.role, 'user');

    // 3. Existing admin with MFA & resumes: rejects weak password first, preserves everything
    await User.updateOne(
      { _id: adminUser._id },
      {
        $set: {
          mfaEnabled: true,
          mfaSecretEncrypted: 'encrypted-secret-keep',
          mfaRecoveryCodeHashes: ['hash-keep-1']
        }
      }
    );
    await Resume.create({ user: adminUser._id, title: 'Admin Resume Keep', template: 'latex' });
    const oldAdminJwt = generateAccessToken(adminUser._id, adminUser.tokenVersion ?? 0, { mfaVerified: true });

    await assert.rejects(
      () => resetAdminPassword({
        rawEmail: adminUser.email,
        promptFn: async () => 'RESET-ADMIN-PASSWORD',
        hiddenPromptFn: async () => 'weak'
      }),
      /at least 8 characters/
    );

    // 4. Valid strong password resets hash once, invalidates prior JWT, preserves MFA & resumes
    const hiddenInputs = ['NewOwnerPass@2026', 'NewOwnerPass@2026'];
    const result = await resetAdminPassword({
      rawEmail: adminUser.email,
      promptFn: async () => 'RESET-ADMIN-PASSWORD',
      hiddenPromptFn: async () => hiddenInputs.shift()
    });
    assert.equal(result.status, 'reset');
    assert.equal(result.mfaEnabled, true);

    const updatedAdmin = await User.findById(adminUser._id).select('+password +mfaSecretEncrypted +mfaRecoveryCodeHashes');
    assert.equal(await updatedAdmin.comparePassword('NewOwnerPass@2026'), true);
    assert.equal(await updatedAdmin.comparePassword('StrongPass@123'), false);
    assert.equal(updatedAdmin.tokenVersion, 1);
    assert.equal(updatedAdmin.mfaEnabled, true);
    assert.equal(updatedAdmin.mfaSecretEncrypted, 'encrypted-secret-keep');
    assert.deepEqual(updatedAdmin.mfaRecoveryCodeHashes, ['hash-keep-1']);
    assert.equal(await Resume.countDocuments({ user: adminUser._id }), 1);

    // Old JWT is rejected immediately
    const oldJwtRes = await runExpressChain([authenticateUser, checkAccountStatus, authorizeAdmin, adminController.getDashboard], {
      headers: { authorization: `Bearer ${oldAdminJwt}` }
    });
    assert.equal(oldJwtRes.statusCode, 401);

    // Admin login accepts the new password and preserves mfaRequired (no MFA reset)
    const loginRes = await runExpressChain([adminAuthController.adminLogin], {
      body: { identifier: adminUser.email, password: 'NewOwnerPass@2026' }
    });
    assert.equal(loginRes.statusCode, 200);
    assert.equal(loginRes.body.mfaRequired, true);
    assert.equal(loginRes.body.mfaSetupRequired, false);

    // Audit log written
    const audit = await AdminAuditLog.findOne({ actionType: 'ADMIN_PASSWORD_RESET_CLI' }).lean();
    assert.ok(audit);
  });

  it('completes Admin Forgot Password -> Email OTP -> MFA Verification -> Reset Password cleanly and prevents MFA bypass', async () => {
    const { normalUser, adminUser } = await createTestUsers();

    const sentOtps = [];
    const sentPasswordNotices = [];
    const origSendOtp = emailService.sendOtpEmail;
    const origSendNotice = emailService.sendPasswordChangedEmail;
    emailService.sendOtpEmail = async ({ to, otp, purpose }) => {
      sentOtps.push({ to, otp, purpose });
      return { provider: 'mock', messageId: 'mock-id' };
    };
    emailService.sendPasswordChangedEmail = async (to, name) => {
      sentPasswordNotices.push({ to, name });
      return { provider: 'mock' };
    };

    try {
      // 1. Admin cannot use normal non-MFA user /api/auth/forgot-password to bypass MFA
      const normalFlowAttempt = await runExpressChain([authController.forgotPassword], {
        body: { identifier: adminUser.email }
      });
      assert.equal(normalFlowAttempt.statusCode, 200);
      assert.equal(sentOtps.length, 0); // Admin excluded from non-MFA recovery!

      // 2. Unknown or normal user email on admin forgot-password gets generic 200 without sending email (anti-enumeration)
      const userAttempt = await runExpressChain([adminAuthController.forgotAdminPassword], {
        body: { email: normalUser.email }
      });
      assert.equal(userAttempt.statusCode, 200);
      assert.equal(sentOtps.length, 0);

      // 3. Pending-MFA admin cannot reset web password without completing MFA enrollment first
      const unEnrolledStep1 = await runExpressChain([adminAuthController.forgotAdminPassword], {
        body: { email: adminUser.email }
      });
      assert.equal(unEnrolledStep1.statusCode, 200);
      assert.equal(sentOtps.length, 1);

      const unEnrolledOtpVerify = await runExpressChain([adminAuthController.verifyAdminResetOtp], {
        body: { challengeId: unEnrolledStep1.body.challengeId, otp: sentOtps[0].otp }
      });
      assert.equal(unEnrolledOtpVerify.statusCode, 403);
      assert.equal(unEnrolledOtpVerify.body.code, 'ADMIN_MFA_ENROLLMENT_REQUIRED');

      // 4. Enroll MFA on admin + create resume to verify preservation
      const totpSecret = generateTotpSecret();
      const recoveryCodes = generateRecoveryCodes(4);
      await User.updateOne(
        { _id: adminUser._id },
        {
          $set: {
            mfaEnabled: true,
            mfaSecretEncrypted: encryptSecret(totpSecret),
            mfaRecoveryCodeHashes: recoveryCodes.map(hashRecoveryCode)
          }
        }
      );
      await Resume.create({ user: adminUser._id, title: 'Admin Protected Resume', template: 'modern' });
      const oldAdminJwt = generateAccessToken(adminUser._id, 0, { mfaVerified: true });

      // Bypass resend cooldown in test by backdating resendAvailableAt on prior challenge
      await VerificationChallenge.updateMany({}, { $set: { resendAvailableAt: new Date(Date.now() - 1000) } });

      // 5. Eligible enrolled admin requests OTP -> verify OTP -> receives mfaStageToken (NOT raw resetToken)
      const step1 = await runExpressChain([adminAuthController.forgotAdminPassword], {
        body: { email: adminUser.email }
      });
      assert.equal(step1.statusCode, 200);
      assert.equal(sentOtps.length, 2);

      // Resend cooldown enforced immediately
      const immediateResend = await runExpressChain([adminAuthController.resendAdminResetOtp], {
        body: { challengeId: step1.body.challengeId }
      });
      assert.equal(immediateResend.statusCode, 429);

      const step2Otp = await runExpressChain([adminAuthController.verifyAdminResetOtp], {
        body: { challengeId: step1.body.challengeId, otp: sentOtps[1].otp }
      });
      assert.equal(step2Otp.statusCode, 200);
      assert.equal(step2Otp.body.mfaRequired, true);
      assert.ok(step2Otp.body.mfaStageToken);
      assert.equal(step2Otp.body.resetToken, undefined);

      // 6. Wrong MFA code is rejected cleanly
      const badMfa = await runExpressChain([adminAuthController.verifyAdminResetMfa], {
        body: { mfaStageToken: step2Otp.body.mfaStageToken, code: '000000' }
      });
      assert.equal(badMfa.statusCode, 401);

      // 7. Valid TOTP unlocks single-use resetToken
      const validTotp = computeTotpCode(totpSecret, Math.floor(Date.now() / 1000 / 30));
      const step2Mfa = await runExpressChain([adminAuthController.verifyAdminResetMfa], {
        body: { mfaStageToken: step2Otp.body.mfaStageToken, code: validTotp }
      });
      assert.equal(step2Mfa.statusCode, 200);
      assert.ok(step2Mfa.body.resetToken);

      // 8. Reset password -> updates password cleanly, revokes old sessions, preserves role/MFA/resumes
      const step3Reset = await runExpressChain([adminAuthController.resetAdminPassword], {
        body: {
          challengeId: step2Mfa.body.challengeId,
          resetToken: step2Mfa.body.resetToken,
          password: 'RecoveredAdmin@2026!',
          confirmPassword: 'RecoveredAdmin@2026!'
        }
      });
      assert.equal(step3Reset.statusCode, 200);
      assert.equal(step3Reset.body.message, 'Password reset successfully.');
      assert.equal(sentPasswordNotices.length, 1);

      // Cannot reuse single-use resetToken
      const replayReset = await runExpressChain([adminAuthController.resetAdminPassword], {
        body: {
          challengeId: step2Mfa.body.challengeId,
          resetToken: step2Mfa.body.resetToken,
          password: 'AnotherPass@2026!',
          confirmPassword: 'AnotherPass@2026!'
        }
      });
      assert.equal(replayReset.statusCode, 400);

      // Old JWT is rejected; old password is rejected; new password + MFA still required
      const oldSessionCheck = await runExpressChain([authenticateUser, checkAccountStatus, authorizeAdmin, adminController.getDashboard], {
        headers: { authorization: `Bearer ${oldAdminJwt}` }
      });
      assert.equal(oldSessionCheck.statusCode, 401);

      const oldPassLogin = await runExpressChain([adminAuthController.adminLogin], {
        body: { identifier: adminUser.email, password: 'StrongPass@123' }
      });
      assert.equal(oldPassLogin.statusCode, 401);

      const newPassLogin = await runExpressChain([adminAuthController.adminLogin], {
        body: { identifier: adminUser.email, password: 'RecoveredAdmin@2026!' }
      });
      assert.equal(newPassLogin.statusCode, 200);
      assert.equal(newPassLogin.body.mfaRequired, true);
      assert.equal(newPassLogin.body.mfaSetupRequired, false);

      const preservedUser = await User.findById(adminUser._id).select('+mfaSecretEncrypted').lean();
      assert.equal(preservedUser.role, 'admin');
      assert.equal(preservedUser.mfaEnabled, true);
      assert.ok(preservedUser.mfaSecretEncrypted);
      assert.equal(await Resume.countDocuments({ user: adminUser._id }), 1);
    } finally {
      emailService.sendOtpEmail = origSendOtp;
      emailService.sendPasswordChangedEmail = origSendNotice;
    }
  });
});
