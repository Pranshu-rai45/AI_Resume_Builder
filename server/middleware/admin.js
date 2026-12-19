const authorizeAdmin = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required.'
    });
  }

  if (req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Access denied. Admin privileges required.'
    });
  }

  if (req.user.isBlocked || req.user.deletedAt || !req.user.isActive) {
    return res.status(403).json({
      success: false,
      message: 'Administrator account is inactive.'
    });
  }

  // Enforce MFA verification for all administrator operations
  if (!req.user.mfaEnabled || !req.auth?.mfa) {
    return res.status(403).json({
      success: false,
      code: 'ADMIN_MFA_REQUIRED',
      message: 'Administrator multi-factor authentication is required.'
    });
  }

  next();
};

authorizeAdmin.authorizeAdmin = authorizeAdmin;
module.exports = authorizeAdmin;
