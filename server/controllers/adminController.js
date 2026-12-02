const User = require('../models/User');
const Resume = require('../models/Resume');
const Analytics = require('../models/Analytics');

// @desc    Admin dashboard stats
// @route   GET /api/admin/stats
// @access  Admin
const getStats = async (req, res, next) => {
  try {
    const last30Days = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const [
      totalUsers,
      totalResumes,
      totalDownloads,
      recentUsers,
      aiUsage,
      newUsersThisMonth,
      activeUsers
    ] = await Promise.all([
      User.countDocuments(),
      Resume.countDocuments(),
      Resume.aggregate([{ $group: { _id: null, total: { $sum: '$downloadCount' } } }]),
      User.find().sort('-createdAt').limit(5).select('name email plan createdAt').lean(),
      Analytics.countDocuments({ event: 'ai_used' }),
      User.countDocuments({ createdAt: { $gte: last30Days } }),
      Analytics.distinct('user', { createdAt: { $gte: last30Days } })
    ]);

    res.json({
      success: true,
      data: {
        totalUsers,
        totalResumes,
        totalDownloads: totalDownloads[0]?.total || 0,
        totalAIUsage: aiUsage,
        newUsersThisMonth,
        activeUsersThisMonth: activeUsers.length,
        recentUsers
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all users
// @route   GET /api/admin/users
// @access  Admin
const getUsers = async (req, res, next) => {
  try {
    const { search, plan, role } = req.query;
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);

    const query = {};
    if (search) query.$or = [{ name: { $regex: search, $options: 'i' } }, { email: { $regex: search, $options: 'i' } }];
    if (plan) query.plan = plan;
    if (role) query.role = role;

    const [users, total] = await Promise.all([
      User.find(query)
        .sort('-createdAt')
        .skip((page - 1) * limit)
        .limit(limit)
        .select('-password -resetPasswordToken -resetPasswordExpires -emailVerificationToken')
        .lean(),
      User.countDocuments(query)
    ]);

    res.json({ success: true, data: users, pagination: { page, limit, total } });
  } catch (error) {
    next(error);
  }
};

// @desc    Update user (admin)
// @route   PUT /api/admin/users/:id
// @access  Admin
const updateUser = async (req, res, next) => {
  try {
    const allowedFields = ['name', 'role', 'plan', 'isActive', 'aiUsageLimit'];
    const updates = {};
    allowedFields.forEach(f => { if (req.body[f] !== undefined) updates[f] = req.body[f]; });

    const user = await User.findByIdAndUpdate(req.params.id, updates, { new: true });
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });

    res.json({ success: true, data: user });
  } catch (error) {
    next(error);
  }
};

// @desc    Get analytics data
// @route   GET /api/admin/analytics
// @access  Admin
const getAnalytics = async (req, res, next) => {
  try {
    const days = Math.min(Math.max(parseInt(req.query.days, 10) || 30, 1), 365);
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const [eventStats, dailyRegistrations] = await Promise.all([
      Analytics.aggregate([
        { $match: { createdAt: { $gte: since } } },
        { $group: { _id: '$event', count: { $sum: 1 } } },
        { $sort: { count: -1 } }
      ]),
      User.aggregate([
        { $match: { createdAt: { $gte: since } } },
        { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } },
        { $sort: { _id: 1 } }
      ])
    ]);

    res.json({ success: true, data: { eventStats, dailyRegistrations } });
  } catch (error) {
    next(error);
  }
};

module.exports = { getStats, getUsers, updateUser, getAnalytics };
