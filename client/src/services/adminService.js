import api from './api';

export const adminService = {
  // Admin Auth & MFA
  login: (payload) => api.post('/admin/auth/login', payload),
  setupMfa: (mfaToken) => api.post('/admin/auth/mfa/setup', { mfaToken }),
  verifyMfaSetup: (payload) => api.post('/admin/auth/mfa/verify-setup', payload),
  verifyMfa: (payload) => api.post('/admin/auth/mfa/verify', payload),

  // Admin Password Recovery (Email OTP + MFA)
  forgotPassword: (payload) => api.post('/admin/auth/forgot-password', payload),
  resendResetOtp: (payload) => api.post('/admin/auth/resend-reset-otp', payload),
  verifyResetOtp: (payload) => api.post('/admin/auth/verify-reset-otp', payload),
  verifyResetMfa: (payload) => api.post('/admin/auth/verify-reset-mfa', payload),
  resetPassword: (payload) => api.post('/admin/auth/reset-password', payload),

  // Dashboard
  getDashboard: () => api.get('/admin/dashboard'),

  // Users
  getUsers: (params) => api.get('/admin/users', { params }),
  getUserById: (id) => api.get(`/admin/users/${id}`),
  blockUser: (id, reason) => api.patch(`/admin/users/${id}/block`, { reason }),
  unblockUser: (id, reason) => api.patch(`/admin/users/${id}/unblock`, { reason }),
  forceLogoutUser: (id, reason) => api.post(`/admin/users/${id}/force-logout`, { reason }),
  softDeleteUser: (id, reason) => api.patch(`/admin/users/${id}/soft-delete`, { reason }),
  restoreUser: (id, reason) => api.patch(`/admin/users/${id}/restore`, { reason }),
  resetUserAiQuota: (id, reason) => api.post(`/admin/users/${id}/reset-ai-quota`, { reason }),

  // Analytics & Stats
  getAnalytics: (params) => api.get('/admin/analytics', { params }),
  getResumeStats: (params) => api.get('/admin/resume-stats', { params }),
  getTemplateStats: (params) => api.get('/admin/template-stats', { params }),
  getAiUsage: (params) => api.get('/admin/ai-usage', { params }),

  // Website Settings
  getSettings: () => api.get('/admin/settings'),
  updateSettings: (payload) => api.patch('/admin/settings', payload),

  // Feedback Management
  getFeedbackList: (params) => api.get('/admin/feedback', { params }),
  updateFeedback: (id, payload) => api.patch(`/admin/feedback/${id}`, payload),

  // Announcements Management
  getAnnouncements: (params) => api.get('/admin/announcements', { params }),
  createAnnouncement: (payload) => api.post('/admin/announcements', payload),
  updateAnnouncement: (id, payload) => api.patch(`/admin/announcements/${id}`, payload),
  deleteAnnouncement: (id) => api.delete(`/admin/announcements/${id}`),

  // Activity Logs (read-only)
  getActivityLogs: (params) => api.get('/admin/activity-logs', { params }),

  // Public Platform Status, Presence Heartbeat, Anonymous Visit, User Feedback
  getPlatformStatus: () => api.get('/platform/status'),
  recordVisit: (sessionId) => api.post('/platform/visit', { sessionId }),
  sendHeartbeat: () => api.post('/users/heartbeat'),
  submitFeedback: (payload) => api.post('/feedback', payload),
  getMyFeedback: () => api.get('/feedback/my')
};

export default adminService;
