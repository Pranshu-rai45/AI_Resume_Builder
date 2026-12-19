const WebsiteSettings = require('../models/WebsiteSettings');

let settingsCache = { data: null, expiresAt: 0 };
const CACHE_TTL_MS = 10000;

const invalidateSettingsCache = () => {
  settingsCache = { data: null, expiresAt: 0 };
};

const getWebsiteSettings = async () => {
  const now = Date.now();
  if (settingsCache.data && now < settingsCache.expiresAt) {
    return settingsCache.data;
  }

  let settings = await WebsiteSettings.findOne({ key: 'global' }).lean();
  if (!settings) {
    const created = await WebsiteSettings.create({ key: 'global' });
    settings = created.toObject();
  }

  settingsCache = { data: settings, expiresAt: now + CACHE_TTL_MS };
  return settings;
};

/**
 * Blocks normal users when maintenance mode is enabled, while keeping
 * health checks, admin auth/routes, and authenticated admins accessible.
 */
const checkMaintenanceMode = async (req, res, next) => {
  try {
    const settings = await getWebsiteSettings();
    if (!settings.maintenanceMode) return next();

    if (req.user && req.user.role === 'admin') return next();

    return res.status(503).json({
      success: false,
      code: 'MAINTENANCE_MODE',
      message: settings.maintenanceMessage || 'ResumeAI is undergoing scheduled maintenance. Please check back shortly.'
    });
  } catch (err) {
    next(err);
  }
};

const requireFeatureEnabled = (settingField, message) => async (req, res, next) => {
  try {
    if (req.user && req.user.role === 'admin') return next();
    const settings = await getWebsiteSettings();
    if (settings[settingField] === false) {
      return res.status(503).json({
        success: false,
        code: 'FEATURE_DISABLED',
        message: message || 'This feature is temporarily disabled by the administrator.'
      });
    }
    next();
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getWebsiteSettings,
  invalidateSettingsCache,
  checkMaintenanceMode,
  requireFeatureEnabled
};
