const express = require('express');
const router = express.Router();
const {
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
} = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const rateLimiter = require('../middleware/rateLimiter');

// Registration with dual Email + SMS OTP verification
router.post('/register', rateLimiter.otpSend, register);
router.post('/verify-email', rateLimiter.otpVerify, verifyEmailOtp);
router.post('/send-phone-otp', rateLimiter.otpSend, sendPhoneOtp);
router.post('/verify-phone', rateLimiter.otpVerify, verifyPhoneOtp);
router.post('/resend-otp', rateLimiter.otpSend, resendOtp);

// Login (Email or Mobile Number)
router.post('/login', rateLimiter.auth, login);
router.get('/me', protect, getMe);
router.post('/logout', protect, logout);

// Password Recovery with OTP
router.post('/forgot-password', rateLimiter.passwordReset, forgotPassword);
router.post('/verify-reset-otp', rateLimiter.otpVerify, verifyResetOtp);
router.post('/reset-password', rateLimiter.passwordReset, resetPassword);

// Authenticated password update
router.put('/change-password', protect, changePassword);

module.exports = router;
