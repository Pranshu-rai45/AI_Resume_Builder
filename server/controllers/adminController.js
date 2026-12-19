const mongoose = require('mongoose');
const User = require('../models/User');
const Resume = require('../models/Resume');
const Analytics = require('../models/Analytics');
const Feedback = require('../models/Feedback');
const Announcement = require('../models/Announcement');
const WebsiteSettings = require('../models/WebsiteSettings');
const AdminAuditLog = require('../models/AdminAuditLog');
const { maskDestination } = require('../utils/contactUtils');
const { invalidateSettingsCache, getWebsiteSettings } = require('../middleware/maintenance');
const { recordAuditLog } = require('../services/adminAuditService');
const adminAnalyticsService = require('../services/adminAnalyticsService');

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const assertValidObjectId = (id, res) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    res.status(400).json({ success: false, message: 'Invalid resource ID.' });
    return false;
  }
  return true;
};

const loadTargetUserForMutation = async (req, res, { forbidSelf = true, forbidOtherAdmins = true } = {}) => {
  const { id } = req.params;
  if (!assertValidObjectId(id, res)) return null;

  if (forbidSelf && String(req.user._id) === String(id)) {
    res.status(400).json({ success: false, message: 'Administrators cannot perform this action on their own account.' });
    return null;
  }

  const target = await User.findById(id).select('-password -mfaSecretEncrypted -mfaPendingSecretEncrypted -mfaRecoveryCodeHashes');
  if (!target) {
    res.status(404).json({ success: false, message: 'User not found.' });
    return null;
  }

  if (forbidOtherAdmins && target.role === 'admin') {
    res.status(403).json({ success: false, message: 'Administrators cannot manage other administrator accounts.' });
    return null;
  }

  return target;
};

// @desc    Real Dashboard Statistics
// @route   GET /api/admin/dashboard
const getDashboard = async (req, res, next) => {
  try {
    const data = await adminAnalyticsService.getDashboardStats();
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

// @desc    Paginated, searchable, filterable User Management list (masked contacts, zero secrets)
// @route   GET /api/admin/users
const getUsers = async (req, res, next) => {
  try {
    const {
      search = '',
      status = 'all', // all | active | blocked | deleted
      verification = 'all', // all | verified | unverified | email_verified | phone_verified
      registeredFrom,
      registeredTo,
      activeFrom,
      activeTo,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 15, 1), 50);

    const query = {};

    if (search && String(search).trim()) {
      const rx = new RegExp(escapeRegex(String(search).trim()), 'i');
      query.$or = [{ name: rx }, { email: rx }, { phone: rx }];
    }

    if (status === 'blocked') {
      query.isBlocked = true;
      query.deletedAt = null;
    } else if (status === 'deleted') {
      query.deletedAt = { $ne: null };
    } else if (status === 'active') {
      query.isBlocked = { $ne: true };
      query.deletedAt = null;
      query.isActive = true;
    }

    if (verification === 'verified') {
      query.isEmailVerified = true;
      query.isPhoneVerified = true;
    } else if (verification === 'unverified') {
      query.$and = [...(query.$and || []), { $or: [{ isEmailVerified: { $ne: true } }, { isPhoneVerified: { $ne: true } }] }];
    } else if (verification === 'email_verified') {
      query.isEmailVerified = true;
    } else if (verification === 'phone_verified') {
      query.isPhoneVerified = true;
    }

    if (registeredFrom || registeredTo) {
      query.createdAt = {};
      if (registeredFrom) query.createdAt.$gte = new Date(`${registeredFrom}T00:00:00.000+05:30`);
      if (registeredTo) query.createdAt.$lte = new Date(`${registeredTo}T23:59:59.999+05:30`);
    }

    if (activeFrom || activeTo) {
      query.lastActiveAt = {};
      if (activeFrom) query.lastActiveAt.$gte = new Date(`${activeFrom}T00:00:00.000+05:30`);
      if (activeTo) query.lastActiveAt.$lte = new Date(`${activeTo}T23:59:59.999+05:30`);
    }

    const allowedSortFields = ['createdAt', 'lastLogin', 'lastActiveAt', 'aiUsageCount', 'name'];
    const safeSortField = allowedSortFields.includes(sortBy) ? sortBy : 'createdAt';
    const safeOrder = sortOrder === 'asc' ? 1 : -1;

    const [users, total] = await Promise.all([
      User.find(query)
        .sort({ [safeSortField]: safeOrder })
        .skip((page - 1) * limit)
        .limit(limit)
        .select('name email phone avatar role plan isEmailVerified isPhoneVerified isBlocked blockedAt blockReason deletedAt isActive accountStatus lastLogin lastActiveAt aiUsageCount dailyAiUsageCount createdAt')
        .lean(),
      User.countDocuments(query)
    ]);

    const userIds = users.map((u) => u._id);
    const resumeCounts = userIds.length > 0
      ? await Resume.aggregate([
          { $match: { user: { $in: userIds } } },
          { $group: { _id: '$user', count: { $sum: 1 } } }
        ])
      : [];
    const countMap = new Map(resumeCounts.map((r) => [String(r._id), r.count]));

    const formatted = users.map((u) => ({
      _id: u._id,
      name: u.name,
      maskedEmail: maskDestination(u.email, 'email'),
      maskedPhone: u.phone ? maskDestination(u.phone, 'sms') : null,
      avatar: u.avatar,
      role: u.role,
      plan: u.plan,
      isEmailVerified: Boolean(u.isEmailVerified),
      isPhoneVerified: Boolean(u.isPhoneVerified),
      isBlocked: Boolean(u.isBlocked),
      blockedAt: u.blockedAt,
      blockReason: u.blockReason,
      deletedAt: u.deletedAt,
      isActive: u.isActive,
      accountStatus: u.deletedAt ? 'deleted' : u.isBlocked ? 'blocked' : u.accountStatus || 'active',
      lastLogin: u.lastLogin,
      lastActiveAt: u.lastActiveAt,
      resumeCount: countMap.get(String(u._id)) || 0,
      aiUsageCount: u.aiUsageCount || 0,
      dailyAiUsageCount: u.dailyAiUsageCount || 0,
      createdAt: u.createdAt
    }));

    res.json({
      success: true,
      data: formatted,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    View safe user details (no secrets, no private resume contents)
// @route   GET /api/admin/users/:id
const getUserById = async (req, res, next) => {
  try {
    if (!assertValidObjectId(req.params.id, res)) return;

    const [user, resumeAgg, aiCount] = await Promise.all([
      User.findById(req.params.id)
        .select('name email phone avatar role plan isEmailVerified isPhoneVerified emailVerifiedAt phoneVerifiedAt isBlocked blockedAt blockReason deletedAt isActive accountStatus lastLogin lastActiveAt aiUsageCount aiUsageLimit dailyAiUsageCount dailyAiUsageDate createdAt updatedAt')
        .lean(),
      Resume.aggregate([
        { $match: { user: new mongoose.Types.ObjectId(req.params.id) } },
        { $group: { _id: null, count: { $sum: 1 }, downloads: { $sum: '$downloadCount' } } }
      ]),
      Analytics.countDocuments({ user: req.params.id, event: 'ai_used' })
    ]);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    res.json({
      success: true,
      data: {
        _id: user._id,
        name: user.name,
        maskedEmail: maskDestination(user.email, 'email'),
        maskedPhone: user.phone ? maskDestination(user.phone, 'sms') : null,
        avatar: user.avatar,
        role: user.role,
        plan: user.plan,
        isEmailVerified: Boolean(user.isEmailVerified),
        isPhoneVerified: Boolean(user.isPhoneVerified),
        emailVerifiedAt: user.emailVerifiedAt,
        phoneVerifiedAt: user.phoneVerifiedAt,
        isBlocked: Boolean(user.isBlocked),
        blockedAt: user.blockedAt,
        blockReason: user.blockReason,
        deletedAt: user.deletedAt,
        isActive: user.isActive,
        accountStatus: user.deletedAt ? 'deleted' : user.isBlocked ? 'blocked' : user.accountStatus || 'active',
        lastLogin: user.lastLogin,
        lastActiveAt: user.lastActiveAt,
        resumeCount: resumeAgg[0]?.count || 0,
        totalDownloads: resumeAgg[0]?.downloads || 0,
        aiUsageCount: user.aiUsageCount || 0,
        aiUsageLimit: user.aiUsageLimit,
        dailyAiUsageCount: user.dailyAiUsageCount || 0,
        totalAiEvents: aiCount,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Block user & revoke active sessions
// @route   PATCH /api/admin/users/:id/block
const blockUser = async (req, res, next) => {
  try {
    const reason = String(req.body.reason || '').trim();
    if (!reason || reason.length < 3) {
      return res.status(400).json({ success: false, message: 'A reason is required to block a user.' });
    }

    const target = await loadTargetUserForMutation(req, res);
    if (!target) return;

    await User.updateOne(
      { _id: target._id },
      {
        $set: {
          isBlocked: true,
          blockedAt: new Date(),
          blockReason: reason.slice(0, 500),
          accountStatus: 'suspended'
        },
        $inc: { tokenVersion: 1 }
      }
    );

    await recordAuditLog({
      adminId: req.user._id,
      actionType: 'USER_BLOCKED',
      targetResourceId: target._id,
      targetResourceType: 'User',
      summary: `Blocked user ${maskDestination(target.email, 'email')}`,
      reason,
      result: 'success',
      ipAddress: req.ip
    });

    res.json({ success: true, message: 'User blocked and active sessions invalidated.' });
  } catch (error) {
    next(error);
  }
};

// @desc    Unblock user
// @route   PATCH /api/admin/users/:id/unblock
const unblockUser = async (req, res, next) => {
  try {
    const target = await loadTargetUserForMutation(req, res);
    if (!target) return;

    await User.updateOne(
      { _id: target._id },
      {
        $set: {
          isBlocked: false,
          blockedAt: null,
          blockReason: null,
          accountStatus: target.deletedAt ? 'suspended' : 'active'
        }
      }
    );

    await recordAuditLog({
      adminId: req.user._id,
      actionType: 'USER_UNBLOCKED',
      targetResourceId: target._id,
      targetResourceType: 'User',
      summary: `Unblocked user ${maskDestination(target.email, 'email')}`,
      reason: req.body.reason || 'Administrative unblock',
      result: 'success',
      ipAddress: req.ip
    });

    res.json({ success: true, message: 'User unblocked successfully.' });
  } catch (error) {
    next(error);
  }
};

// @desc    Force logout user across all devices
// @route   POST /api/admin/users/:id/force-logout
const forceLogoutUser = async (req, res, next) => {
  try {
    const target = await loadTargetUserForMutation(req, res, { forbidSelf: true, forbidOtherAdmins: true });
    if (!target) return;

    await User.updateOne({ _id: target._id }, { $inc: { tokenVersion: 1 } });

    await recordAuditLog({
      adminId: req.user._id,
      actionType: 'USER_FORCE_LOGOUT',
      targetResourceId: target._id,
      targetResourceType: 'User',
      summary: `Forced logout for ${maskDestination(target.email, 'email')}`,
      reason: req.body.reason || 'Administrative session revocation',
      result: 'success',
      ipAddress: req.ip
    });

    res.json({ success: true, message: 'User sessions revoked.' });
  } catch (error) {
    next(error);
  }
};

// @desc    Soft delete user account
// @route   PATCH /api/admin/users/:id/soft-delete
const softDeleteUser = async (req, res, next) => {
  try {
    const reason = String(req.body.reason || '').trim();
    if (!reason || reason.length < 3) {
      return res.status(400).json({ success: false, message: 'A reason is required to soft-delete a user.' });
    }

    const target = await loadTargetUserForMutation(req, res);
    if (!target) return;

    await User.updateOne(
      { _id: target._id },
      {
        $set: {
          deletedAt: new Date(),
          isActive: false,
          accountStatus: 'suspended'
        },
        $inc: { tokenVersion: 1 }
      }
    );

    await recordAuditLog({
      adminId: req.user._id,
      actionType: 'USER_SOFT_DELETED',
      targetResourceId: target._id,
      targetResourceType: 'User',
      summary: `Soft-deleted user ${maskDestination(target.email, 'email')}`,
      reason,
      result: 'success',
      ipAddress: req.ip
    });

    res.json({ success: true, message: 'Account soft-deleted and sessions invalidated.' });
  } catch (error) {
    next(error);
  }
};

// @desc    Restore soft-deleted user account
// @route   PATCH /api/admin/users/:id/restore
const restoreUser = async (req, res, next) => {
  try {
    const target = await loadTargetUserForMutation(req, res);
    if (!target) return;

    await User.updateOne(
      { _id: target._id },
      {
        $set: {
          deletedAt: null,
          isActive: true,
          accountStatus: target.isBlocked ? 'suspended' : 'active'
        }
      }
    );

    await recordAuditLog({
      adminId: req.user._id,
      actionType: 'USER_RESTORED',
      targetResourceId: target._id,
      targetResourceType: 'User',
      summary: `Restored soft-deleted user ${maskDestination(target.email, 'email')}`,
      reason: req.body.reason || 'Administrative account restoration',
      result: 'success',
      ipAddress: req.ip
    });

    res.json({ success: true, message: 'User account restored successfully.' });
  } catch (error) {
    next(error);
  }
};

// @desc    Reset individual user's AI usage quota with audit log
// @route   POST /api/admin/users/:id/reset-ai-quota
const resetUserAiQuota = async (req, res, next) => {
  try {
    const target = await loadTargetUserForMutation(req, res, { forbidSelf: false, forbidOtherAdmins: false });
    if (!target) return;

    await User.updateOne(
      { _id: target._id },
      { $set: { aiUsageCount: 0, dailyAiUsageCount: 0 } }
    );

    await recordAuditLog({
      adminId: req.user._id,
      actionType: 'AI_QUOTA_RESET',
      targetResourceId: target._id,
      targetResourceType: 'User',
      summary: `Reset AI usage quota for ${maskDestination(target.email, 'email')}`,
      reason: req.body.reason || 'Manual AI quota reset',
      result: 'success',
      ipAddress: req.ip
    });

    res.json({ success: true, message: 'User AI quota reset.' });
  } catch (error) {
    next(error);
  }
};

// @desc    Comprehensive Analytics & Charts
// @route   GET /api/admin/analytics
const getAnalytics = async (req, res, next) => {
  try {
    const data = await adminAnalyticsService.getChartsAnalytics(req.query);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

// @desc    Resume Analytics
// @route   GET /api/admin/resume-stats
const getResumeStats = async (req, res, next) => {
  try {
    const data = await adminAnalyticsService.getResumeAndTemplateStats();
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

// @desc    Template Analytics
// @route   GET /api/admin/template-stats
const getTemplateStats = async (req, res, next) => {
  try {
    const data = await adminAnalyticsService.getResumeAndTemplateStats();
    res.json({
      success: true,
      data: {
        timezone: data.timezone,
        totalResumes: data.totalResumes,
        totalDownloads: data.totalDownloads,
        mostPopularTemplate: data.mostPopularTemplate,
        leastUsedTemplate: data.leastUsedTemplate,
        distribution: data.distribution
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Gemini AI Usage Management Stats
// @route   GET /api/admin/ai-usage
const getAiUsage = async (req, res, next) => {
  try {
    const [stats, settings] = await Promise.all([
      adminAnalyticsService.getAiUsageStats(req.query),
      getWebsiteSettings()
    ]);

    res.json({
      success: true,
      data: {
        ...stats,
        aiEnabled: settings.aiEnabled,
        dailyAiLimit: settings.dailyAiLimit,
        topUsers: stats.topUsers.map((u) => ({
          _id: u._id,
          name: u.name,
          maskedEmail: maskDestination(u.email, 'email'),
          aiUsageCount: u.aiUsageCount,
          dailyAiUsageCount: u.dailyAiUsageCount || 0,
          dailyAiUsageDate: u.dailyAiUsageDate,
          plan: u.plan
        }))
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get Website Settings
// @route   GET /api/admin/settings
const getSettings = async (req, res, next) => {
  try {
    const settings = await getWebsiteSettings();
    res.json({ success: true, data: settings });
  } catch (error) {
    next(error);
  }
};

// @desc    Update Website Settings (strict allowlist + audit log)
// @route   PATCH /api/admin/settings
const updateSettings = async (req, res, next) => {
  try {
    const allowedFields = [
      'websiteName',
      'supportEmail',
      'registrationEnabled',
      'maintenanceMode',
      'maintenanceMessage',
      'aiEnabled',
      'resumeDownloadEnabled',
      'dailyAiLimit',
      'announcementBanner',
      'websiteNotification',
      'disabledTemplates'
    ];

    const updates = { updatedBy: req.user._id };
    const changedKeys = [];

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
        changedKeys.push(field);
      }
    });

    if (updates.dailyAiLimit !== undefined) {
      const n = Number(updates.dailyAiLimit);
      if (!Number.isFinite(n) || n < 0 || n > 10000) {
        return res.status(400).json({ success: false, message: 'Daily AI limit must be between 0 and 10000.' });
      }
      updates.dailyAiLimit = Math.floor(n);
    }

    const settings = await WebsiteSettings.findOneAndUpdate(
      { key: 'global' },
      { $set: updates },
      { new: true, upsert: true, runValidators: true }
    ).lean();

    invalidateSettingsCache();

    await recordAuditLog({
      adminId: req.user._id,
      actionType: changedKeys.includes('dailyAiLimit') || changedKeys.includes('aiEnabled')
        ? 'AI_SETTINGS_UPDATED'
        : 'WEBSITE_SETTINGS_UPDATED',
      targetResourceId: settings._id,
      targetResourceType: 'WebsiteSettings',
      summary: `Updated settings: ${changedKeys.join(', ') || 'none'}`,
      reason: req.body.reason || null,
      result: 'success',
      ipAddress: req.ip
    });

    res.json({ success: true, data: settings, message: 'Website settings updated.' });
  } catch (error) {
    next(error);
  }
};

// @desc    Get Feedback list (with search & filters)
// @route   GET /api/admin/feedback
const getFeedbackList = async (req, res, next) => {
  try {
    const { search = '', status = 'all', category = 'all' } = req.query;
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 50);

    const query = {};
    if (status !== 'all') query.status = status;
    if (category !== 'all') query.category = category;
    if (search && String(search).trim()) {
      const rx = new RegExp(escapeRegex(String(search).trim()), 'i');
      query.$or = [{ subject: rx }, { message: rx }];
    }

    const [items, total] = await Promise.all([
      Feedback.find(query)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('user', 'name email')
        .lean(),
      Feedback.countDocuments(query)
    ]);

    const formatted = items.map((item) => ({
      ...item,
      user: item.user
        ? { _id: item.user._id, name: item.user.name, maskedEmail: maskDestination(item.user.email, 'email') }
        : null
    }));

    res.json({
      success: true,
      data: formatted,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update feedback status / internal notes
// @route   PATCH /api/admin/feedback/:id
const updateFeedback = async (req, res, next) => {
  try {
    if (!assertValidObjectId(req.params.id, res)) return;
    const { status, internalNotes } = req.body;

    const updates = {};
    if (status !== undefined) {
      if (!['Open', 'In Progress', 'Resolved'].includes(status)) {
        return res.status(400).json({ success: false, message: 'Invalid feedback status.' });
      }
      updates.status = status;
      if (status === 'Resolved') {
        updates.resolvedBy = req.user._id;
        updates.resolvedAt = new Date();
      }
    }
    if (internalNotes !== undefined) {
      updates.internalNotes = String(internalNotes).slice(0, 2000);
    }

    const item = await Feedback.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true }
    ).lean();

    if (!item) {
      return res.status(404).json({ success: false, message: 'Feedback item not found.' });
    }

    await recordAuditLog({
      adminId: req.user._id,
      actionType: 'FEEDBACK_UPDATED',
      targetResourceId: item._id,
      targetResourceType: 'Feedback',
      summary: `Updated feedback status to ${item.status}`,
      result: 'success',
      ipAddress: req.ip
    });

    res.json({ success: true, data: item });
  } catch (error) {
    next(error);
  }
};

// @desc    List Announcements
// @route   GET /api/admin/announcements
const getAnnouncements = async (req, res, next) => {
  try {
    const items = await Announcement.find()
      .sort({ createdAt: -1 })
      .populate('createdBy', 'name')
      .lean();
    res.json({ success: true, data: items });
  } catch (error) {
    next(error);
  }
};

// @desc    Create Announcement
// @route   POST /api/admin/announcements
const createAnnouncement = async (req, res, next) => {
  try {
    const { title, message, type = 'info', isPublished = false, scheduledAt = null, expiresAt = null } = req.body;
    if (!title || !message) {
      return res.status(400).json({ success: false, message: 'Title and message are required.' });
    }

    const doc = await Announcement.create({
      title: String(title).trim().slice(0, 140),
      message: String(message).trim().slice(0, 1000),
      type,
      isPublished: Boolean(isPublished),
      scheduledAt: scheduledAt ? new Date(scheduledAt) : null,
      expiresAt: expiresAt ? new Date(expiresAt) : null,
      createdBy: req.user._id,
      updatedBy: req.user._id
    });

    await recordAuditLog({
      adminId: req.user._id,
      actionType: isPublished ? 'ANNOUNCEMENT_PUBLISHED' : 'ANNOUNCEMENT_CREATED',
      targetResourceId: doc._id,
      targetResourceType: 'Announcement',
      summary: `Created announcement "${doc.title}"`,
      result: 'success',
      ipAddress: req.ip
    });

    res.status(201).json({ success: true, data: doc });
  } catch (error) {
    next(error);
  }
};

// @desc    Edit / Publish / Unpublish Announcement
// @route   PATCH /api/admin/announcements/:id
const updateAnnouncement = async (req, res, next) => {
  try {
    if (!assertValidObjectId(req.params.id, res)) return;
    const allowed = ['title', 'message', 'type', 'isPublished', 'scheduledAt', 'expiresAt'];
    const updates = { updatedBy: req.user._id };
    allowed.forEach((f) => {
      if (req.body[f] !== undefined) updates[f] = req.body[f];
    });

    const doc = await Announcement.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true }
    ).lean();

    if (!doc) {
      return res.status(404).json({ success: false, message: 'Announcement not found.' });
    }

    await recordAuditLog({
      adminId: req.user._id,
      actionType: updates.isPublished === true ? 'ANNOUNCEMENT_PUBLISHED' : 'ANNOUNCEMENT_UPDATED',
      targetResourceId: doc._id,
      targetResourceType: 'Announcement',
      summary: `Updated announcement "${doc.title}" (published: ${doc.isPublished})`,
      result: 'success',
      ipAddress: req.ip
    });

    res.json({ success: true, data: doc });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete Announcement
// @route   DELETE /api/admin/announcements/:id
const deleteAnnouncement = async (req, res, next) => {
  try {
    if (!assertValidObjectId(req.params.id, res)) return;
    const doc = await Announcement.findByIdAndDelete(req.params.id).lean();
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Announcement not found.' });
    }

    await recordAuditLog({
      adminId: req.user._id,
      actionType: 'ANNOUNCEMENT_DELETED',
      targetResourceId: req.params.id,
      targetResourceType: 'Announcement',
      summary: `Deleted announcement "${doc.title}"`,
      result: 'success',
      ipAddress: req.ip
    });

    res.json({ success: true, message: 'Announcement deleted.' });
  } catch (error) {
    next(error);
  }
};

// @desc    Read-only Admin Activity Logs
// @route   GET /api/admin/activity-logs
const getActivityLogs = async (req, res, next) => {
  try {
    const { actionType = 'all' } = req.query;
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 25, 1), 100);

    const query = {};
    if (actionType !== 'all') query.actionType = actionType;

    const [logs, total] = await Promise.all([
      AdminAuditLog.find(query)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('adminId', 'name email')
        .lean(),
      AdminAuditLog.countDocuments(query)
    ]);

    const formatted = logs.map((l) => ({
      ...l,
      admin: l.adminId
        ? { _id: l.adminId._id, name: l.adminId.name, maskedEmail: maskDestination(l.adminId.email, 'email') }
        : null
    }));

    res.json({
      success: true,
      data: formatted,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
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
};
