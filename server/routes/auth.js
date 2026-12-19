const express = require('express');
const router = express.Router();
const {
  register,
  verifyEmailOtp,
  resendOtp,
  login,
  getMe,
  logout,
  forgotPassword,
  verifyResetOtp,
  resetPassword,
  changePassword
} = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const rateLimiter = require('../middleware/rateLimiter');

// Registration with Email OTP verification (User Details -> Email OTP -> Account Created)
router.post('/register', rateLimiter.otpSend, register);
router.post('/verify-email', rateLimiter.otpVerify, verifyEmailOtp);
router.post('/resend-otp', rateLimiter.otpSend, resendOtp);

// Login (Email or verified Mobile Number for legacy/verified accounts)
router.post('/login', rateLimiter.auth, login);
router.get('/me', protect, getMe);
router.post('/logout', protect, logout);

// Password Recovery with Email OTP
router.post('/forgot-password', rateLimiter.passwordReset, forgotPassword);
router.post('/verify-reset-otp', rateLimiter.otpVerify, verifyResetOtp);
router.post('/reset-password', rateLimiter.passwordReset, resetPassword);

// Authenticated password update
router.put('/change-password', protect, changePassword);

module.exports = router;
