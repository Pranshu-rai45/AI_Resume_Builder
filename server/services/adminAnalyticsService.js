const User = require('../models/User');
const Resume = require('../models/Resume');
const Analytics = require('../models/Analytics');
const Feedback = require('../models/Feedback');
const VisitorSession = require('../models/VisitorSession');
const { ALL_TEMPLATE_IDS } = require('../models/WebsiteSettings');
const { maskDestination } = require('../utils/contactUtils');
const {
  REPORT_TIMEZONE,
  getStartOfIstDayUtc,
  getStartOfIstMonthUtc,
  getIstDateString,
  resolveDateRange
} = require('../utils/timezoneUtils');

const computeDelta = (current, previous) => {
  if (!previous || previous === 0) {
    return current === 0 ? { percentChange: 0, hasHistoricalData: false } : { percentChange: null, hasHistoricalData: false };
  }
  const pct = ((current - previous) / previous) * 100;
  return {
    percentChange: Number(pct.toFixed(1)),
    hasHistoricalData: true
  };
};

const fillDailyBuckets = (rows, days = 7) => {
  const map = new Map(rows.map((r) => [r._id, r.count]));
  const result = [];
  const todayStart = getStartOfIstDayUtc(new Date());
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(todayStart.getTime() - i * 24 * 60 * 60 * 1000);
    const key = getIstDateString(d);
    result.push({ date: key, count: map.get(key) || 0 });
  }
  return result;
};

const getDashboardStats = async () => {
  const now = new Date();
  const todayStart = getStartOfIstDayUtc(now);
  const yesterdayStart = new Date(todayStart.getTime() - 24 * 60 * 60 * 1000);
  const monthStart = getStartOfIstMonthUtc(now);
  const prevMonthDate = new Date(monthStart.getTime() - 24 * 60 * 60 * 1000);
  const prevMonthStart = getStartOfIstMonthUtc(prevMonthDate);
  const twoMinutesAgo = new Date(now.getTime() - 2 * 60 * 1000);
  const sevenDaysAgo = new Date(todayStart.getTime() - 6 * 24 * 60 * 60 * 1000);

  const activeUserFilter = { deletedAt: null };

  const [
    totalUsers,
    onlineUsers,
    dailyActiveUsers,
    monthlyActiveUsers,
    newUsersToday,
    newUsersYesterday,
    newUsersThisMonth,
    newUsersPrevMonth,
    verifiedUsers,
    unverifiedUsers,
    blockedUsers,
    resumeAgg,
    resumesToday,
    resumesYesterday,
    totalAiRequests,
    aiRequestsToday,
    aiRequestsYesterday,
    failedAiRequests,
    failedAiToday,
    failedAiYesterday,
    totalFeedback,
    openFeedback,
    uniqueVisitorsTodayIds,
    uniqueVisitorsPrevIds,
    uniqueVisitorsTotalIds,
    regSparkRows,
    resumeSparkRows,
    aiSparkRows
  ] = await Promise.all([
    User.countDocuments(activeUserFilter),
    User.countDocuments({ ...activeUserFilter, isBlocked: { $ne: true }, isActive: true, lastActiveAt: { $gte: twoMinutesAgo } }),
    User.countDocuments({ ...activeUserFilter, lastActiveAt: { $gte: todayStart } }),
    User.countDocuments({ ...activeUserFilter, lastActiveAt: { $gte: monthStart } }),
    User.countDocuments({ ...activeUserFilter, createdAt: { $gte: todayStart } }),
    User.countDocuments({ ...activeUserFilter, createdAt: { $gte: yesterdayStart, $lt: todayStart } }),
    User.countDocuments({ ...activeUserFilter, createdAt: { $gte: monthStart } }),
    User.countDocuments({ ...activeUserFilter, createdAt: { $gte: prevMonthStart, $lt: monthStart } }),
    User.countDocuments({ ...activeUserFilter, isEmailVerified: true }),
    User.countDocuments({ ...activeUserFilter, isEmailVerified: { $ne: true } }),
    User.countDocuments({ ...activeUserFilter, isBlocked: true }),
    Resume.aggregate([{ $group: { _id: null, totalResumes: { $sum: 1 }, totalDownloads: { $sum: '$downloadCount' } } }]),
    Resume.countDocuments({ createdAt: { $gte: todayStart } }),
    Resume.countDocuments({ createdAt: { $gte: yesterdayStart, $lt: todayStart } }),
    Analytics.countDocuments({ event: { $in: ['ai_used', 'ai_failed'] } }),
    Analytics.countDocuments({ event: { $in: ['ai_used', 'ai_failed'] }, createdAt: { $gte: todayStart } }),
    Analytics.countDocuments({ event: { $in: ['ai_used', 'ai_failed'] }, createdAt: { $gte: yesterdayStart, $lt: todayStart } }),
    Analytics.countDocuments({ event: 'ai_failed' }),
    Analytics.countDocuments({ event: 'ai_failed', createdAt: { $gte: todayStart } }),
    Analytics.countDocuments({ event: 'ai_failed', createdAt: { $gte: yesterdayStart, $lt: todayStart } }),
    Feedback.countDocuments(),
    Feedback.countDocuments({ status: 'Open' }),
    VisitorSession.distinct('visitorId', { createdAt: { $gte: todayStart } }),
    VisitorSession.distinct('visitorId', { createdAt: { $gte: yesterdayStart, $lt: todayStart } }),
    VisitorSession.distinct('visitorId'),
    User.aggregate([
      { $match: { ...activeUserFilter, createdAt: { $gte: sevenDaysAgo } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: REPORT_TIMEZONE } }, count: { $sum: 1 } } }
    ]),
    Resume.aggregate([
      { $match: { createdAt: { $gte: sevenDaysAgo } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: REPORT_TIMEZONE } }, count: { $sum: 1 } } }
    ]),
    Analytics.aggregate([
      { $match: { event: { $in: ['ai_used', 'ai_failed'] }, createdAt: { $gte: sevenDaysAgo } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: REPORT_TIMEZONE } }, count: { $sum: 1 } } }
    ])
  ]);

  const totalResumes = resumeAgg[0]?.totalResumes || 0;
  const totalDownloads = resumeAgg[0]?.totalDownloads || 0;

  return {
    timezone: REPORT_TIMEZONE,
    updatedAt: now.toISOString(),
    openFeedbackCount: openFeedback,
    cards: [
      { id: 'totalUsers', label: 'Total Registered Users', value: totalUsers, ...computeDelta(newUsersThisMonth, newUsersPrevMonth), trend: fillDailyBuckets(regSparkRows) },
      { id: 'onlineUsers', label: 'Online Users (Est.)', value: onlineUsers, isEstimate: true, hasHistoricalData: false, percentChange: null, trend: [] },
      { id: 'dailyActiveUsers', label: 'Daily Active Users', value: dailyActiveUsers, hasHistoricalData: false, percentChange: null, trend: [] },
      { id: 'monthlyActiveUsers', label: 'Monthly Active Users', value: monthlyActiveUsers, hasHistoricalData: false, percentChange: null, trend: [] },
      { id: 'newUsersToday', label: 'New Users Today', value: newUsersToday, ...computeDelta(newUsersToday, newUsersYesterday), trend: fillDailyBuckets(regSparkRows) },
      { id: 'newUsersThisMonth', label: 'New Users This Month', value: newUsersThisMonth, ...computeDelta(newUsersThisMonth, newUsersPrevMonth), trend: fillDailyBuckets(regSparkRows) },
      { id: 'verifiedUsers', label: 'Verified Users', value: verifiedUsers, hasHistoricalData: totalUsers > 0, percentChange: totalUsers > 0 ? Number(((verifiedUsers / totalUsers) * 100).toFixed(1)) : 0, trend: [] },
      { id: 'unverifiedUsers', label: 'Unverified Users', value: unverifiedUsers, hasHistoricalData: totalUsers > 0, percentChange: totalUsers > 0 ? Number(((unverifiedUsers / totalUsers) * 100).toFixed(1)) : 0, trend: [] },
      { id: 'blockedUsers', label: 'Blocked Users', value: blockedUsers, hasHistoricalData: totalUsers > 0, percentChange: totalUsers > 0 ? Number(((blockedUsers / totalUsers) * 100).toFixed(1)) : 0, trend: [] },
      { id: 'totalResumes', label: 'Total Resumes Created', value: totalResumes, ...computeDelta(resumesToday, resumesYesterday), trend: fillDailyBuckets(resumeSparkRows) },
      { id: 'totalDownloads', label: 'Total Resume Downloads', value: totalDownloads, hasHistoricalData: false, percentChange: null, trend: [] },
      { id: 'totalAiRequests', label: 'Total Gemini AI Requests', value: totalAiRequests, ...computeDelta(aiRequestsToday, aiRequestsYesterday), trend: fillDailyBuckets(aiSparkRows) },
      { id: 'failedAiRequests', label: 'Failed AI Requests', value: failedAiRequests, ...computeDelta(failedAiToday, failedAiYesterday), trend: [] },
      { id: 'totalFeedback', label: 'Total Feedback Messages', value: totalFeedback, hasHistoricalData: false, percentChange: null, trend: [] },
      { id: 'uniqueVisitors', label: 'Unique Website Visitors', value: uniqueVisitorsTotalIds.length, ...computeDelta(uniqueVisitorsTodayIds.length, uniqueVisitorsPrevIds.length), trend: [] }
    ]
  };
};

const getChartsAnalytics = async (rangeParams) => {
  const { start, end } = resolveDateRange(rangeParams);
  const activeUserFilter = { deletedAt: null };

  const [
    dailyRegistrations,
    monthlyGrowth,
    dailyActiveUsers,
    verifiedCount,
    unverifiedCount,
    resumeTrends,
    popularTemplates,
    aiTrends,
    downloadTrends,
    blockedCount,
    activeCount
  ] = await Promise.all([
    User.aggregate([
      { $match: { ...activeUserFilter, createdAt: { $gte: start, $lte: end } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: REPORT_TIMEZONE } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, date: '$_id', count: 1 } }
    ]),
    User.aggregate([
      { $match: { ...activeUserFilter, createdAt: { $gte: start, $lte: end } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt', timezone: REPORT_TIMEZONE } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, month: '$_id', count: 1 } }
    ]),
    Analytics.aggregate([
      { $match: { user: { $ne: null }, createdAt: { $gte: start, $lte: end } } },
      { $group: { _id: { date: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: REPORT_TIMEZONE } }, user: '$user' } } },
      { $group: { _id: '$_id.date', count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, date: '$_id', count: 1 } }
    ]),
    User.countDocuments({ ...activeUserFilter, isEmailVerified: true }),
    User.countDocuments({ ...activeUserFilter, isEmailVerified: { $ne: true } }),
    Resume.aggregate([
      { $match: { createdAt: { $gte: start, $lte: end } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: REPORT_TIMEZONE } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, date: '$_id', count: 1 } }
    ]),
    Resume.aggregate([
      { $group: { _id: '$template', count: { $sum: 1 }, downloads: { $sum: '$downloadCount' } } },
      { $sort: { count: -1 } },
      { $project: { _id: 0, template: '$_id', count: 1, downloads: 1 } }
    ]),
    Analytics.aggregate([
      { $match: { event: { $in: ['ai_used', 'ai_failed'] }, createdAt: { $gte: start, $lte: end } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: REPORT_TIMEZONE } },
          success: { $sum: { $cond: [{ $eq: ['$event', 'ai_used'] }, 1, 0] } },
          failed: { $sum: { $cond: [{ $eq: ['$event', 'ai_failed'] }, 1, 0] } }
        }
      },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, date: '$_id', success: 1, failed: 1 } }
    ]),
    Analytics.aggregate([
      { $match: { event: 'resume_downloaded', createdAt: { $gte: start, $lte: end } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: REPORT_TIMEZONE } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, date: '$_id', count: 1 } }
    ]),
    User.countDocuments({ ...activeUserFilter, isBlocked: true }),
    User.countDocuments({ ...activeUserFilter, isBlocked: { $ne: true } })
  ]);

  return {
    timezone: REPORT_TIMEZONE,
    range: { start: start.toISOString(), end: end.toISOString() },
    dailyRegistrations,
    monthlyGrowth,
    dailyActiveUsers,
    verifiedVsUnverified: [
      { name: 'Verified', value: verifiedCount },
      { name: 'Unverified', value: unverifiedCount }
    ],
    resumeTrends,
    popularTemplates,
    aiTrends,
    downloadTrends,
    blockedVsActive: [
      { name: 'Active', value: activeCount },
      { name: 'Blocked', value: blockedCount }
    ]
  };
};

const getResumeAndTemplateStats = async () => {
  const now = new Date();
  const todayStart = getStartOfIstDayUtc(now);
  const monthStart = getStartOfIstMonthUtc(now);

  const [
    totalUsers,
    summaryAgg,
    resumesToday,
    resumesThisMonth,
    templateAgg,
    recentCreationTrend
  ] = await Promise.all([
    User.countDocuments({ deletedAt: null }),
    Resume.aggregate([{ $group: { _id: null, totalResumes: { $sum: 1 }, totalDownloads: { $sum: '$downloadCount' } } }]),
    Resume.countDocuments({ createdAt: { $gte: todayStart } }),
    Resume.countDocuments({ createdAt: { $gte: monthStart } }),
    Resume.aggregate([
      { $group: { _id: '$template', count: { $sum: 1 }, downloads: { $sum: '$downloadCount' } } }
    ]),
    Resume.aggregate([
      { $match: { createdAt: { $gte: new Date(todayStart.getTime() - 29 * 24 * 60 * 60 * 1000) } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: REPORT_TIMEZONE } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, date: '$_id', count: 1 } }
    ])
  ]);

  const totalResumes = summaryAgg[0]?.totalResumes || 0;
  const totalDownloads = summaryAgg[0]?.totalDownloads || 0;
  const avgResumesPerUser = totalUsers > 0 ? Number((totalResumes / totalUsers).toFixed(2)) : 0;

  const tplMap = new Map(templateAgg.map((t) => [t._id, { count: t.count, downloads: t.downloads }]));
  const distribution = ALL_TEMPLATE_IDS.map((id) => {
    const entry = tplMap.get(id) || { count: 0, downloads: 0 };
    return {
      template: id,
      count: entry.count,
      downloads: entry.downloads,
      sharePercent: totalResumes > 0 ? Number(((entry.count / totalResumes) * 100).toFixed(1)) : 0
    };
  }).sort((a, b) => b.count - a.count);

  const usedTemplates = distribution.filter((d) => d.count > 0);
  const mostPopularTemplate = usedTemplates.length > 0 ? usedTemplates[0] : null;
  const leastUsedTemplate = distribution.length > 0 ? distribution[distribution.length - 1] : null;

  return {
    timezone: REPORT_TIMEZONE,
    totalResumes,
    resumesToday,
    resumesThisMonth,
    avgResumesPerUser,
    totalDownloads,
    mostPopularTemplate,
    leastUsedTemplate,
    distribution,
    creationTrend: recentCreationTrend
  };
};

const getAiUsageStats = async (rangeParams) => {
  const now = new Date();
  const todayStart = getStartOfIstDayUtc(now);
  const monthStart = getStartOfIstMonthUtc(now);
  const { start, end } = resolveDateRange(rangeParams);

  const [
    totalsAgg,
    dailyCount,
    monthlyCount,
    byFeature,
    trend,
    topUsers
  ] = await Promise.all([
    Analytics.aggregate([
      { $match: { event: { $in: ['ai_used', 'ai_failed'] } } },
      {
        $group: {
          _id: null,
          totalRequests: { $sum: 1 },
          successfulRequests: { $sum: { $cond: [{ $eq: ['$event', 'ai_used'] }, 1, 0] } },
          failedRequests: { $sum: { $cond: [{ $eq: ['$event', 'ai_failed'] }, 1, 0] } },
          avgResponseMs: { $avg: '$metadata.durationMs' },
          totalTokens: { $sum: { $ifNull: ['$metadata.totalTokens', 0] } }
        }
      }
    ]),
    Analytics.countDocuments({ event: { $in: ['ai_used', 'ai_failed'] }, createdAt: { $gte: todayStart } }),
    Analytics.countDocuments({ event: { $in: ['ai_used', 'ai_failed'] }, createdAt: { $gte: monthStart } }),
    Analytics.aggregate([
      { $match: { event: { $in: ['ai_used', 'ai_failed'] }, createdAt: { $gte: start, $lte: end } } },
      {
        $group: {
          _id: { $ifNull: ['$metadata.action', 'unknown'] },
          total: { $sum: 1 },
          success: { $sum: { $cond: [{ $eq: ['$event', 'ai_used'] }, 1, 0] } },
          failed: { $sum: { $cond: [{ $eq: ['$event', 'ai_failed'] }, 1, 0] } },
          avgMs: { $avg: '$metadata.durationMs' },
          tokens: { $sum: { $ifNull: ['$metadata.totalTokens', 0] } }
        }
      },
      { $sort: { total: -1 } },
      { $project: { _id: 0, feature: '$_id', total: 1, success: 1, failed: 1, avgMs: { $round: [{ $ifNull: ['$avgMs', 0] }, 0] }, tokens: 1 } }
    ]),
    Analytics.aggregate([
      { $match: { event: { $in: ['ai_used', 'ai_failed'] }, createdAt: { $gte: start, $lte: end } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: REPORT_TIMEZONE } },
          success: { $sum: { $cond: [{ $eq: ['$event', 'ai_used'] }, 1, 0] } },
          failed: { $sum: { $cond: [{ $eq: ['$event', 'ai_failed'] }, 1, 0] } }
        }
      },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, date: '$_id', success: 1, failed: 1 } }
    ]),
    User.find({ deletedAt: null, aiUsageCount: { $gt: 0 } })
      .sort({ aiUsageCount: -1 })
      .limit(15)
      .select('name email aiUsageCount dailyAiUsageCount dailyAiUsageDate plan')
      .lean()
  ]);

  const totals = totalsAgg[0] || {};
  return {
    timezone: REPORT_TIMEZONE,
    totalRequests: totals.totalRequests || 0,
    successfulRequests: totals.successfulRequests || 0,
    failedRequests: totals.failedRequests || 0,
    dailyUsage: dailyCount,
    monthlyUsage: monthlyCount,
    avgResponseMs: Math.round(totals.avgResponseMs || 0),
    totalTokens: totals.totalTokens || 0,
    byFeature,
    trend,
    topUsers: topUsers.map((u) => ({
      _id: u._id,
      name: u.name,
      maskedEmail: maskDestination(u.email, 'email'),
      aiUsageCount: u.aiUsageCount || 0,
      dailyAiUsageCount: u.dailyAiUsageCount || 0,
      dailyAiUsageDate: u.dailyAiUsageDate || null,
      plan: u.plan
    }))
  };
};

module.exports = {
  getDashboardStats,
  getChartsAnalytics,
  getResumeAndTemplateStats,
  getAiUsageStats
};
