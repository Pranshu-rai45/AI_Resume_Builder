const express = require('express');
const router = express.Router();
const { authenticateUser, checkAccountStatus } = require('../middleware/auth');
const authorizeAdmin = require('../middleware/admin');
const rateLimiter = require('../middleware/rateLimiter');
const {
  adminLogin,
  setupAdminMfa,
  verifyAdminMfaSetup,
  verifyAdminMfa,
  forgotAdminPassword,
  resendAdminResetOtp,
  verifyAdminResetOtp,
  verifyAdminResetMfa,
  resetAdminPassword
} = require('../controllers/adminAuthController');
const {
  getDashboard,
  getUsers,
  getUserById,
  blockUser,
  unblockUser,
  forceLogoutUser,
  softDeleteUser,
  restoreUser,
  resetUserAiQuota,
  getAnalytics,
  getResumeStats,
  getTemplateStats,
  getAiUsage,
  getSettings,
  updateSettings,
  getFeedbackList,
  updateFeedback,
  getAnnouncements,
  createAnnouncement,
  updateAnnouncement,
  deleteAnnouncement,
  getActivityLogs
} = require('../controllers/adminController');

// Admin authentication, MFA & OTP Password Recovery routes (available even during maintenance mode)
router.post('/auth/login', rateLimiter.adminAuth, adminLogin);
router.post('/auth/mfa/setup', rateLimiter.adminAuth, setupAdminMfa);
router.post('/auth/mfa/verify-setup', rateLimiter.adminAuth, verifyAdminMfaSetup);
router.post('/auth/mfa/verify', rateLimiter.adminAuth, verifyAdminMfa);
router.post('/auth/forgot-password', rateLimiter.adminAuth, rateLimiter.passwordReset, forgotAdminPassword);
router.post('/auth/resend-reset-otp', rateLimiter.adminAuth, rateLimiter.otpSend, resendAdminResetOtp);
router.post('/auth/verify-reset-otp', rateLimiter.adminAuth, rateLimiter.otpVerify, verifyAdminResetOtp);
router.post('/auth/verify-reset-mfa', rateLimiter.adminAuth, rateLimiter.otpVerify, verifyAdminResetMfa);
router.post('/auth/reset-password', rateLimiter.adminAuth, rateLimiter.passwordReset, resetAdminPassword);

// All routes below require an authenticated, active, MFA-verified admin account
router.use(authenticateUser, checkAccountStatus, authorizeAdmin);

router.get('/dashboard', getDashboard);
router.get('/stats', getDashboard); // Backward-compatible alias

// User management
router.get('/users', getUsers);
router.get('/users/:id', getUserById);
router.patch('/users/:id/block', blockUser);
router.patch('/users/:id/unblock', unblockUser);
router.post('/users/:id/force-logout', forceLogoutUser);
router.patch('/users/:id/soft-delete', softDeleteUser);
router.patch('/users/:id/restore', restoreUser);
router.post('/users/:id/reset-ai-quota', resetUserAiQuota);

// Analytics & stats
router.get('/analytics', getAnalytics);
router.get('/resume-stats', getResumeStats);
router.get('/template-stats', getTemplateStats);
router.get('/ai-usage', getAiUsage);

// Settings
router.get('/settings', getSettings);
router.patch('/settings', updateSettings);

// Feedback
router.get('/feedback', getFeedbackList);
router.patch('/feedback/:id', updateFeedback);

// Announcements
router.get('/announcements', getAnnouncements);
router.post('/announcements', createAnnouncement);
router.patch('/announcements/:id', updateAnnouncement);
router.delete('/announcements/:id', deleteAnnouncement);

// Activity logs (read-only)
router.get('/activity-logs', getActivityLogs);

module.exports = router;
