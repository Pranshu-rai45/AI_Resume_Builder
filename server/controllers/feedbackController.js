const Feedback = require('../models/Feedback');

const VALID_CATEGORIES = ['Bug Report', 'Feature Request', 'Technical Issue', 'General Feedback'];

/**
 * POST /api/feedback
 * Authenticated user submits feedback.
 */
const submitFeedback = async (req, res, next) => {
  try {
    const category = typeof req.body?.category === 'string' ? req.body.category.trim() : '';
    const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim() : '';
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';

    if (!VALID_CATEGORIES.includes(category)) {
      return res.status(400).json({
        success: false,
        message: 'Please select a valid feedback category.'
      });
    }

    if (subject.length < 3 || subject.length > 160) {
      return res.status(400).json({
        success: false,
        message: 'Subject must be between 3 and 160 characters.'
      });
    }

    if (message.length < 10 || message.length > 2000) {
      return res.status(400).json({
        success: false,
        message: 'Message must be between 10 and 2000 characters.'
      });
    }

    const feedback = await Feedback.create({
      user: req.user._id,
      category,
      subject,
      message,
      status: 'Open'
    });

    res.status(201).json({
      success: true,
      message: 'Thank you for your feedback! Our team will review it shortly.',
      feedback: {
        _id: feedback._id,
        category: feedback.category,
        subject: feedback.subject,
        message: feedback.message,
        status: feedback.status,
        createdAt: feedback.createdAt
      }
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/feedback/my
 * Returns current user's submitted feedback (excludes adminNotes).
 */
const getMyFeedback = async (req, res, next) => {
  try {
    const items = await Feedback.find({ user: req.user._id })
      .select('category subject message status createdAt updatedAt')
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    res.json({ success: true, feedback: items });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  submitFeedback,
  getMyFeedback
};
