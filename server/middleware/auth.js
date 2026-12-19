const jwt = require('jsonwebtoken');
const User = require('../models/User');

const checkAccountStatus = (req, res, next) => {
  const user = req.user;
  if (!user) {
    return res.status(401).json({ success: false, message: 'Authentication required.' });
  }
  if (user.deletedAt) {
    return res.status(401).json({
      success: false,
      message: 'This account has been deleted. Please contact support to restore access.'
    });
  }
  if (user.isBlocked) {
    return res.status(403).json({
      success: false,
      message: 'Your account has been blocked by an administrator.',
      code: 'ACCOUNT_BLOCKED'
    });
  }
  if (!user.isActive || user.accountStatus === 'suspended') {
    return res.status(403).json({
      success: false,
      message: 'Your account has been deactivated. Please contact support.'
    });
  }
  next();
};

const authenticateUser = async (req, res, next) => {
  try {
    let token;

    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    } else if (req.cookies && req.cookies.token) {
      token = req.cookies.token;
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Access denied. No token provided.'
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (decoded.scope === 'admin_mfa') {
      return res.status(401).json({
        success: false,
        message: 'MFA verification is required to complete sign-in.'
      });
    }

    const user = await User.findById(decoded.id).select('-password');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Token is valid but user no longer exists.'
      });
    }

    // Enforce token revocation on password reset / block / force-logout
    const tokenVersion = decoded.tv ?? 0;
    const currentVersion = user.tokenVersion ?? 0;
    if (tokenVersion !== currentVersion) {
      return res.status(401).json({
        success: false,
        message: 'Session has been invalidated. Please sign in again.'
      });
    }

    req.user = user;
    req.auth = decoded;

    return checkAccountStatus(req, res, next);
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({ success: false, message: 'Invalid token.' });
    }
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ success: false, message: 'Token has expired. Please log in again.' });
    }
    next(error);
  }
};

const optionalAuth = async (req, res, next) => {
  try {
    let token;
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }
    if (token) {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      if (decoded.scope !== 'admin_mfa') {
        const user = await User.findById(decoded.id).select('-password');
        if (
          user &&
          user.isActive &&
          !user.isBlocked &&
          !user.deletedAt &&
          (decoded.tv ?? 0) === (user.tokenVersion ?? 0)
        ) {
          req.user = user;
          req.auth = decoded;
        }
      }
    }
    next();
  } catch {
    next();
  }
};

module.exports = {
  protect: authenticateUser,
  authenticateUser,
  checkAccountStatus,
  optionalAuth
};
