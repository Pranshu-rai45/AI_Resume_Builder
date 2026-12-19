const rateLimit = require('express-rate-limit');

const general = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS, 10) || 15 * 60 * 1000, // 15 minutes
  max: parseInt(process.env.RATE_LIMIT_MAX, 10) || 300,
  skip: (req) => req.path === '/health',
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again after 15 minutes.'
  },
  standardHeaders: true,
  legacyHeaders: false
});

const auth = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: {
    success: false,
    message: 'Too many authentication attempts, please try again after 15 minutes.'
  },
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false
});

const ai = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: parseInt(process.env.AI_RATE_LIMIT_MAX, 10) || 20,
  message: {
    success: false,
    message: 'Too many AI requests, please slow down.'
  },
  standardHeaders: true,
  legacyHeaders: false
});

const passwordReset = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: {
    success: false,
    message: 'Too many password recovery requests from this IP. Please try again later.'
  },
  standardHeaders: true,
  legacyHeaders: false
});

const otpSend = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: {
    success: false,
    message: 'Too many verification code requests from this IP. Please wait 15 minutes.'
  },
  standardHeaders: true,
  legacyHeaders: false
});

const otpVerify = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: {
    success: false,
    message: 'Too many verification attempts from this IP. Please wait 15 minutes.'
  },
  standardHeaders: true,
  legacyHeaders: false
});

const feedback = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: {
    success: false,
    message: 'Too many feedback submissions. Please try again later.'
  },
  standardHeaders: true,
  legacyHeaders: false
});

const adminAuth = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: {
    success: false,
    message: 'Too many administrator authentication attempts. Please wait 15 minutes.'
  },
  standardHeaders: true,
  legacyHeaders: false
});

module.exports = { general, auth, ai, passwordReset, otpSend, otpVerify, feedback, adminAuth };
