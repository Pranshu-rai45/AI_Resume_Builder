const geminiService = require('../services/geminiService');
const User = require('../models/User');
const { trackEvent } = require('../utils/analyticsTracker');
const { getWebsiteSettings } = require('../middleware/maintenance');
const { getIstDateString } = require('../utils/timezoneUtils');

const recordAiSuccess = async (userId, action, durationMs, tokenUsage) => {
  const todayIst = getIstDateString();
  try {
    const user = await User.findById(userId).select('dailyAiUsageDate dailyAiUsageCount').lean();
    const isSameDay = user?.dailyAiUsageDate === todayIst;
    await User.updateOne(
      { _id: userId },
      {
        $inc: {
          aiUsageCount: 1,
          ...(isSameDay ? { dailyAiUsageCount: 1 } : {})
        },
        $set: {
          dailyAiUsageDate: todayIst,
          ...(isSameDay ? {} : { dailyAiUsageCount: 1 })
        }
      }
    );
  } catch {
    // Non-blocking usage update
  }
  // Never store raw prompts, resume contents, or personal information
  trackEvent(userId, 'ai_used', {
    action,
    durationMs,
    totalTokens: Number(tokenUsage?.totalTokens || 0),
    tokenUsage: tokenUsage || null
  });
};

const recordAiFailure = (userId, action, durationMs, error) => {
  trackEvent(userId, 'ai_failed', {
    action,
    durationMs,
    errorCode: error?.status || error?.code || 'AI_ERROR'
  });
};

const checkAILimit = async (req, res, next) => {
  try {
    const settings = await getWebsiteSettings();
    if (req.user.role !== 'admin' && settings.aiEnabled === false) {
      return res.status(503).json({
        success: false,
        code: 'FEATURE_DISABLED',
        message: 'AI content generation is temporarily disabled by the administrator.'
      });
    }

    const dailyLimit = Number(settings.dailyAiLimit || 0);
    if (req.user.role !== 'admin' && dailyLimit > 0) {
      const todayIst = getIstDateString();
      const usedToday = req.user.dailyAiUsageDate === todayIst ? (req.user.dailyAiUsageCount || 0) : 0;
      if (usedToday >= dailyLimit) {
        return res.status(429).json({
          success: false,
          code: 'DAILY_AI_LIMIT_REACHED',
          message: `Daily AI request limit reached (${dailyLimit} requests/day). Please try again tomorrow.`
        });
      }
    }

    if (!req.user.canUseAI()) {
      return res.status(429).json({
        success: false,
        message: `AI usage limit reached (${req.user.aiUsageLimit}/month on free plan). Upgrade to Pro for unlimited AI.`,
        upgradeRequired: true
      });
    }
    next();
  } catch (err) {
    next(err);
  }
};

const runTrackedAi = async (req, res, next, action, fn) => {
  const startMs = Date.now();
  const metrics = { tokenUsage: null, model: null };
  try {
    const result = await geminiService.aiMetricsStorage.run(metrics, fn);
    const durationMs = Date.now() - startMs;
    await recordAiSuccess(req.user._id, action, durationMs, metrics.tokenUsage);
    res.json({ success: true, data: result });
  } catch (error) {
    const durationMs = Date.now() - startMs;
    recordAiFailure(req.user._id, action, durationMs, error);
    if (error.message?.includes('GEMINI_API_KEY')) {
      return res.status(503).json({ success: false, message: error.message });
    }
    next(error);
  }
};

// @desc    Generate professional summary
// @route   POST /api/ai/summary
const generateSummary = (req, res, next) =>
  runTrackedAi(req, res, next, 'summary', () => geminiService.generateSummary(req.body));

// @desc    Generate experience description
// @route   POST /api/ai/experience
const generateExperience = (req, res, next) =>
  runTrackedAi(req, res, next, 'experience', () => geminiService.generateExperienceDescription(req.body));

// @desc    Generate project description
// @route   POST /api/ai/project
const generateProject = (req, res, next) =>
  runTrackedAi(req, res, next, 'project', () => geminiService.generateProjectDescription(req.body));

// @desc    Suggest skills
// @route   POST /api/ai/skills
const suggestSkills = (req, res, next) =>
  runTrackedAi(req, res, next, 'skills', () => geminiService.suggestSkills(req.body));

// @desc    Generate career objective
// @route   POST /api/ai/objective
const generateObjective = (req, res, next) =>
  runTrackedAi(req, res, next, 'objective', () => geminiService.generateObjective(req.body));

// @desc    Generate achievements
// @route   POST /api/ai/achievements
const generateAchievements = (req, res, next) =>
  runTrackedAi(req, res, next, 'achievements', () => geminiService.generateAchievements(req.body));

// @desc    Generate cover letter
// @route   POST /api/ai/cover-letter
const generateCoverLetter = (req, res, next) =>
  runTrackedAi(req, res, next, 'cover_letter', () => geminiService.generateCoverLetter(req.body));

// @desc    Generate LinkedIn about
// @route   POST /api/ai/linkedin
const generateLinkedIn = (req, res, next) =>
  runTrackedAi(req, res, next, 'linkedin', () => geminiService.generateLinkedInAbout(req.body));

// @desc    Improve grammar
// @route   POST /api/ai/improve-grammar
const improveGrammar = (req, res, next) => {
  if (!req.body.text) {
    return res.status(400).json({ success: false, message: 'Text is required.' });
  }
  return runTrackedAi(req, res, next, 'grammar', () => geminiService.improveGrammar(req.body.text));
};

// @desc    Rewrite content
// @route   POST /api/ai/rewrite
const rewriteContent = (req, res, next) => {
  if (!req.body.text) {
    return res.status(400).json({ success: false, message: 'Text is required.' });
  }
  return runTrackedAi(req, res, next, 'rewrite', () => geminiService.rewriteContent(req.body.text, req.body.style));
};

// @desc    Get ATS AI suggestions
// @route   POST /api/ai/ats-suggestions
const getATSSuggestions = (req, res, next) =>
  runTrackedAi(req, res, next, 'ats_suggestions', () => geminiService.getATSSuggestions(req.body));

// @desc    Get AI usage stats
// @route   GET /api/ai/usage
const getUsage = async (req, res) => {
  const settings = await getWebsiteSettings();
  const todayIst = getIstDateString();
  const dailyUsed = req.user.dailyAiUsageDate === todayIst ? (req.user.dailyAiUsageCount || 0) : 0;

  res.json({
    success: true,
    data: {
      used: req.user.aiUsageCount,
      limit: req.user.aiUsageLimit,
      dailyUsed,
      dailyLimit: Number(settings.dailyAiLimit || 0),
      aiEnabled: settings.aiEnabled !== false,
      plan: req.user.plan,
      resetDate: req.user.aiUsageResetDate,
      canUse: req.user.canUseAI()
    }
  });
};

module.exports = {
  checkAILimit, generateSummary, generateExperience, generateProject,
  suggestSkills, generateObjective, generateAchievements, generateCoverLetter,
  generateLinkedIn, improveGrammar, rewriteContent, getATSSuggestions, getUsage
};
