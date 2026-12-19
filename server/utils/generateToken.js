const jwt = require('jsonwebtoken');

const generateAccessToken = (userId, tokenVersion = 0, { mfaVerified = false } = {}) => {
  return jwt.sign(
    { id: userId, tv: tokenVersion, mfa: Boolean(mfaVerified) },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
};

const generateMfaChallengeToken = (userId, tokenVersion = 0) => {
  return jwt.sign(
    { id: userId, tv: tokenVersion, scope: 'admin_mfa' },
    process.env.JWT_SECRET,
    { expiresIn: '10m' }
  );
};

const generateRefreshToken = (userId, tokenVersion = 0) => {
  return jwt.sign(
    { id: userId, tv: tokenVersion },
    process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '30d' }
  );
};

const verifyToken = (token, secret = process.env.JWT_SECRET) => {
  return jwt.verify(token, secret);
};

const generateResetToken = () => {
  const crypto = require('crypto');
  const token = crypto.randomBytes(32).toString('hex');
  const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
  return { token, hashedToken };
};

const sendTokenResponse = (user, statusCode, res, { mfaVerified = false } = {}) => {
  const token = generateAccessToken(user._id, user.tokenVersion ?? 0, { mfaVerified });

  const cookieOptions = {
    expires: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax'
  };

  res.cookie('token', token, cookieOptions);

  res.status(statusCode).json({
    success: true,
    token,
    user: {
      _id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone || null,
      isEmailVerified: Boolean(user.isEmailVerified),
      isPhoneVerified: Boolean(user.isPhoneVerified),
      accountStatus: user.accountStatus || 'active',
      mfaEnabled: Boolean(user.mfaEnabled),
      mfaVerified: Boolean(mfaVerified),
      avatar: user.avatar,
      role: user.role,
      plan: user.plan,
      theme: user.theme,
      aiUsageCount: user.aiUsageCount,
      aiUsageLimit: user.aiUsageLimit,
      dailyAiUsageCount: user.dailyAiUsageCount || 0
    }
  });
};

module.exports = {
  generateAccessToken,
  generateMfaChallengeToken,
  generateRefreshToken,
  verifyToken,
  generateResetToken,
  sendTokenResponse
};
