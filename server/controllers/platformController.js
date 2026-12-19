const crypto = require('crypto');
const Announcement = require('../models/Announcement');
const Analytics = require('../models/Analytics');
const VisitorSession = require('../models/VisitorSession');
const { getWebsiteSettings } = require('../middleware/maintenance');
const { getIstDateString } = require('../utils/timezoneUtils');

/**
 * GET /api/platform/status
 * Public platform status + active announcements + public template availability.
 * Never returns internal secrets or admin config.
 */
const getPlatformStatus = async (req, res, next) => {
  try {
    const settings = await getWebsiteSettings();
    const now = new Date();

    const activeAnnouncements = await Announcement.find({
      isPublished: true,
      $and: [
        { $or: [{ scheduledAt: null }, { scheduledAt: { $lte: now } }] },
        { $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }] }
      ]
    })
      .select('title message type scheduledAt expiresAt createdAt')
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();

    res.json({
      success: true,
      status: {
        websiteName: settings.websiteName || 'ResumeAI',
        supportEmail: settings.supportEmail || '',
        registrationEnabled: settings.registrationEnabled !== false,
        maintenanceMode: Boolean(settings.maintenanceMode),
        maintenanceMessage: settings.maintenanceMessage || 'ResumeAI is undergoing scheduled maintenance. Please check back shortly.',
        aiEnabled: settings.aiEnabled !== false,
        resumeDownloadEnabled: settings.resumeDownloadEnabled !== false,
        dailyAiLimit: Number(settings.dailyAiLimit || 0),
        announcementBanner: {
          enabled: Boolean(settings.announcementBanner?.enabled),
          text: settings.announcementBanner?.text || '',
          type: settings.announcementBanner?.type || 'info'
        },
        websiteNotification: settings.websiteNotification || '',
        disabledTemplates: Array.isArray(settings.disabledTemplates) ? settings.disabledTemplates : []
      },
      announcements: activeAnnouncements
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/platform/visit
 * Privacy-conscious anonymous visitor session tracking (no browser fingerprinting).
 */
const recordWebsiteVisit = async (req, res, next) => {
  try {
    const rawSessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId.trim() : '';
    const sessionKey = rawSessionId && /^[a-zA-Z0-9_-]{12,80}$/.test(rawSessionId)
      ? rawSessionId
      : crypto.randomUUID();

    const secret = process.env.OTP_SECRET || process.env.JWT_SECRET || 'resumeai-visitor-salt';
    const visitorId = crypto.createHmac('sha256', secret).update(sessionKey).digest('hex').slice(0, 48);
    const visitDate = getIstDateString();
    const visitPath = typeof req.body?.path === 'string' ? req.body.path.slice(0, 180) : '/';

    const existing = await VisitorSession.findOne({ visitDate, visitorId }).select('_id').lean();
    if (!existing) {
      await VisitorSession.create({
        visitorId,
        visitDate,
        path: visitPath
      });
      await Analytics.create({
        event: 'website_visit',
        metadata: { type: 'unique_daily_session', visitDate }
      });
    }

    res.json({ success: true });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getPlatformStatus,
  recordWebsiteVisit
};
