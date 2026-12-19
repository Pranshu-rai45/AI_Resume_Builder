const { v4: uuidv4 } = require('uuid');
const Resume = require('../models/Resume');
const { trackEvent } = require('../utils/analyticsTracker');
const { getWebsiteSettings } = require('../middleware/maintenance');

const recentExportIds = new Map();
const isDuplicateExport = (exportId) => {
  if (!exportId || typeof exportId !== 'string') return false;
  const now = Date.now();
  for (const [k, ts] of recentExportIds.entries()) {
    if (now - ts > 30000) recentExportIds.delete(k);
  }
  if (recentExportIds.has(exportId)) return true;
  recentExportIds.set(exportId, now);
  return false;
};

// @desc    Get all resumes for user
// @route   GET /api/resumes
// @access  Private
const getResumes = async (req, res, next) => {
  try {
    const { search, sort = '-updatedAt' } = req.query;
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);

    const query = { user: req.user._id };
    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { 'personalDetails.jobTitle': { $regex: search, $options: 'i' } }
      ];
    }

    const [resumes, total] = await Promise.all([
      Resume.find(query)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .select('-__v')
        .lean(),
      Resume.countDocuments(query)
    ]);

    res.json({
      success: true,
      data: resumes,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single resume
// @route   GET /api/resumes/:id
// @access  Private
const getResume = async (req, res, next) => {
  try {
    const resume = await Resume.findOne({ _id: req.params.id, user: req.user._id })
      .select('-__v')
      .lean();
    if (!resume) {
      return res.status(404).json({ success: false, message: 'Resume not found.' });
    }
    res.json({ success: true, data: resume });
  } catch (error) {
    next(error);
  }
};

// @desc    Get shared resume (public)
// @route   GET /api/resumes/share/:token
// @access  Public
const getSharedResume = async (req, res, next) => {
  try {
    const resume = await Resume.findOne({ shareToken: req.params.token, isPublic: true })
      .select('-__v')
      .lean();
    if (!resume) {
      return res.status(404).json({ success: false, message: 'Resume not found or not public.' });
    }
    res.json({ success: true, data: resume });
  } catch (error) {
    next(error);
  }
};

// @desc    Create resume
// @route   POST /api/resumes
// @access  Private
const createResume = async (req, res, next) => {
  try {
    const { title, template, colorScheme, fontFamily } = req.body;
    const targetTemplate = template || 'modern';

    const settings = await getWebsiteSettings();
    if (req.user.role !== 'admin' && Array.isArray(settings.disabledTemplates) && settings.disabledTemplates.includes(targetTemplate)) {
      return res.status(403).json({
        success: false,
        code: 'TEMPLATE_DISABLED',
        message: 'This resume template is currently unavailable. Please choose another template.'
      });
    }

    // Check free plan limit
    if (req.user.plan === 'free') {
      const count = await Resume.countDocuments({ user: req.user._id });
      if (count >= 3) {
        return res.status(403).json({
          success: false,
          message: 'Free plan allows maximum 3 resumes. Upgrade to Pro for unlimited resumes.'
        });
      }
    }

    const resumeData = {
      user: req.user._id,
      title: title || 'My Resume',
      template: targetTemplate
    };
    if (colorScheme) resumeData.colorScheme = colorScheme;
    if (fontFamily) resumeData.fontFamily = fontFamily;

    const resume = await Resume.create(resumeData);
    trackEvent(req.user._id, 'resume_created', {
      resumeId: resume._id,
      title,
      template: resume.template
    });

    res.status(201).json({ success: true, data: resume });
  } catch (error) {
    next(error);
  }
};

// @desc    Update resume
// @route   PUT /api/resumes/:id
// @access  Private
const updateResume = async (req, res, next) => {
  try {
    const allowedFields = [
      'title', 'template', 'colorScheme', 'fontFamily', 'personalDetails',
      'education', 'experience', 'projects', 'skills', 'achievements',
      'certifications', 'languages', 'interests', 'customSections',
      'sectionOrder', 'isDraft', 'isPublic'
    ];

    const updates = { lastModified: new Date() };
    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    });

    if (updates.template && req.user.role !== 'admin') {
      const settings = await getWebsiteSettings();
      if (Array.isArray(settings.disabledTemplates) && settings.disabledTemplates.includes(updates.template)) {
        return res.status(403).json({
          success: false,
          code: 'TEMPLATE_DISABLED',
          message: 'This resume template is currently unavailable. Please choose another template.'
        });
      }
    }

    const resume = await Resume.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { $set: updates },
      { new: true, runValidators: true }
    )
      .select('-__v')
      .lean();

    if (!resume) {
      return res.status(404).json({ success: false, message: 'Resume not found.' });
    }

    trackEvent(req.user._id, 'resume_updated', {
      resumeId: resume._id,
      template: resume.template
    });

    res.json({ success: true, data: resume });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete resume
// @route   DELETE /api/resumes/:id
// @access  Private
const deleteResume = async (req, res, next) => {
  try {
    const resume = await Resume.findOneAndDelete({ _id: req.params.id, user: req.user._id }).select('_id').lean();
    if (!resume) {
      return res.status(404).json({ success: false, message: 'Resume not found.' });
    }

    trackEvent(req.user._id, 'resume_deleted', { resumeId: req.params.id });

    res.json({ success: true, message: 'Resume deleted successfully.' });
  } catch (error) {
    next(error);
  }
};

// @desc    Duplicate resume
// @route   POST /api/resumes/:id/duplicate
// @access  Private
const duplicateResume = async (req, res, next) => {
  try {
    const resume = await Resume.findOne({ _id: req.params.id, user: req.user._id }).lean();
    if (!resume) {
      return res.status(404).json({ success: false, message: 'Resume not found.' });
    }

    const duplicateData = { ...resume };
    delete duplicateData._id;
    delete duplicateData.__v;
    delete duplicateData.createdAt;
    delete duplicateData.updatedAt;
    delete duplicateData.shareToken;
    duplicateData.title = `${resume.title} (Copy)`;
    duplicateData.isPublic = false;
    duplicateData.downloadCount = 0;

    const duplicate = await Resume.create(duplicateData);

    res.status(201).json({ success: true, data: duplicate, message: 'Resume duplicated successfully.' });
  } catch (error) {
    next(error);
  }
};

// @desc    Generate share link
// @route   POST /api/resumes/:id/share
// @access  Private
const shareResume = async (req, res, next) => {
  try {
    const resume = await Resume.findOne({ _id: req.params.id, user: req.user._id });
    if (!resume) {
      return res.status(404).json({ success: false, message: 'Resume not found.' });
    }

    if (!resume.shareToken) {
      resume.shareToken = uuidv4();
    }
    resume.isPublic = true;
    await resume.save();

    const shareUrl = `${process.env.CLIENT_URL}/resume/share/${resume.shareToken}`;
    trackEvent(req.user._id, 'resume_shared', { resumeId: resume._id });

    res.json({ success: true, shareUrl, shareToken: resume.shareToken });
  } catch (error) {
    next(error);
  }
};

// @desc    Track download
// @route   POST /api/resumes/:id/download
// @access  Private
const trackDownload = async (req, res, next) => {
  try {
    const settings = await getWebsiteSettings();
    if (req.user.role !== 'admin' && settings.resumeDownloadEnabled === false) {
      return res.status(503).json({
        success: false,
        code: 'FEATURE_DISABLED',
        message: 'Resume downloading is temporarily disabled by the administrator.'
      });
    }

    const exportId = req.body?.exportId;
    if (isDuplicateExport(`${req.user._id}:${req.params.id}:${exportId || ''}`)) {
      return res.json({ success: true, deduplicated: true, message: 'Download already tracked.' });
    }

    const resume = await Resume.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { $inc: { downloadCount: 1 } },
      { new: true }
    ).select('template').lean();

    if (!resume) {
      return res.status(404).json({ success: false, message: 'Resume not found.' });
    }

    trackEvent(req.user._id, 'resume_downloaded', {
      resumeId: req.params.id,
      template: resume.template || 'modern'
    });

    res.json({ success: true, message: 'Download tracked.' });
  } catch (error) {
    next(error);
  }
};

// @desc    Get resume stats for dashboard
// @route   GET /api/resumes/stats
// @access  Private
const getStats = async (req, res, next) => {
  try {
    const [summaryAgg, lastResume] = await Promise.all([
      Resume.aggregate([
        { $match: { user: req.user._id } },
        {
          $group: {
            _id: null,
            totalResumes: { $sum: 1 },
            totalDownloads: { $sum: '$downloadCount' },
            avgAtsScore: { $avg: '$atsScore' }
          }
        }
      ]),
      Resume.findOne({ user: req.user._id })
        .sort('-updatedAt')
        .select('title updatedAt atsScore')
        .lean()
    ]);

    const stats = summaryAgg[0] || {};

    res.json({
      success: true,
      data: {
        totalResumes: stats.totalResumes || 0,
        totalDownloads: stats.totalDownloads || 0,
        avgAtsScore: Math.round(stats.avgAtsScore || 0),
        lastUpdated: lastResume?.updatedAt || null,
        lastResumeTitle: lastResume?.title || null
      }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { getResumes, getResume, getSharedResume, createResume, updateResume, deleteResume, duplicateResume, shareResume, trackDownload, getStats };
