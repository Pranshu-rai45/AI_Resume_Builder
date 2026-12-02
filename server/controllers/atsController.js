const Resume = require('../models/Resume');
const { calculateATSScore } = require('../services/atsService');
const { trackEvent } = require('../utils/analyticsTracker');

// @desc    Check ATS score for a resume
// @route   POST /api/ats/check/:resumeId
// @access  Private
const checkATS = async (req, res, next) => {
  try {
    const resume = await Resume.findOne({ _id: req.params.resumeId, user: req.user._id }).lean();
    if (!resume) {
      return res.status(404).json({ success: false, message: 'Resume not found.' });
    }

    const atsResult = calculateATSScore(resume);

    await Resume.updateOne(
      { _id: resume._id, user: req.user._id },
      { $set: { atsScore: atsResult.score, atsDetails: atsResult } }
    );

    trackEvent(req.user._id, 'ats_checked', { resumeId: resume._id, score: atsResult.score });

    res.json({ success: true, data: atsResult });
  } catch (error) {
    next(error);
  }
};

// @desc    Check ATS score for raw resume data (without saving)
// @route   POST /api/ats/analyze
// @access  Private
const analyzeATS = async (req, res, next) => {
  try {
    const atsResult = calculateATSScore(req.body);
    res.json({ success: true, data: atsResult });
  } catch (error) {
    next(error);
  }
};

module.exports = { checkATS, analyzeATS };
