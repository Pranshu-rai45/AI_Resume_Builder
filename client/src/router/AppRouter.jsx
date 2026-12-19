import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// Pages
import Landing from '../pages/Landing';
import Login from '../pages/Login';
import Register from '../pages/Register';
import ForgotPassword from '../pages/ForgotPassword';
import ResetPassword from '../pages/ResetPassword';
import Dashboard from '../pages/Dashboard';
import MyResumes from '../pages/MyResumes';
import ResumeBuilder from '../pages/ResumeBuilder';
import Templates from '../pages/Templates';
import AIAssistant from '../pages/AIAssistant';
import Profile from '../pages/Profile';
import Settings from '../pages/Settings';
import ATSChecker from '../pages/ATSChecker';
import Feedback from '../pages/Feedback';

// Admin Pages
import AdminLogin from '../pages/Admin/AdminLogin';
import AdminForgotPassword from '../pages/Admin/AdminForgotPassword';
import AdminVerifyOtp from '../pages/Admin/AdminVerifyOtp';
import AdminResetPassword from '../pages/Admin/AdminResetPassword';
import AdminDashboard from '../pages/Admin/AdminDashboard';
import AdminUsers from '../pages/Admin/AdminUsers';
import AdminAnalytics from '../pages/Admin/AdminAnalytics';
import AdminResumeAnalytics from '../pages/Admin/AdminResumeAnalytics';
import AdminTemplateAnalytics from '../pages/Admin/AdminTemplateAnalytics';
import AdminAIUsage from '../pages/Admin/AdminAIUsage';
import AdminFeedback from '../pages/Admin/AdminFeedback';
import AdminAnnouncements from '../pages/Admin/AdminAnnouncements';
import AdminActivityLogs from '../pages/Admin/AdminActivityLogs';
import AdminSettings from '../pages/Admin/AdminSettings';

import NotFound from '../pages/NotFound';
import LoadingScreen from '../components/ui/LoadingScreen';

const ProtectedRoute = ({ children, adminOnly = false }) => {
  const { isAuthenticated, isAdmin, isAdminVerified, loading } = useAuth();
  if (loading) return <LoadingScreen />;

  if (!isAuthenticated) {
    return <Navigate to={adminOnly ? '/admin/login' : '/login'} replace />;
  }

  if (adminOnly) {
    if (!isAdmin) return <Navigate to="/dashboard" replace />;
    if (!isAdminVerified) return <Navigate to="/admin/login" replace />;
  }

  return children;
};

const PublicOnlyRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (isAuthenticated) return <Navigate to="/dashboard" replace />;
  return children;
};

const AppRouter = () => {
  return (
    <Routes>
      {/* Public */}
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<PublicOnlyRoute><Login /></PublicOnlyRoute>} />
      <Route path="/register" element={<PublicOnlyRoute><Register /></PublicOnlyRoute>} />
      <Route path="/forgot-password" element={<PublicOnlyRoute><ForgotPassword /></PublicOnlyRoute>} />
      <Route path="/reset-password/:token" element={<PublicOnlyRoute><ResetPassword /></PublicOnlyRoute>} />

      {/* Protected User Routes */}
      <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
      <Route path="/resumes" element={<ProtectedRoute><MyResumes /></ProtectedRoute>} />
      <Route path="/resume/new" element={<ProtectedRoute><ResumeBuilder /></ProtectedRoute>} />
      <Route path="/resume/:id" element={<ProtectedRoute><ResumeBuilder /></ProtectedRoute>} />
      <Route path="/templates" element={<ProtectedRoute><Templates /></ProtectedRoute>} />
      <Route path="/ai-assistant" element={<ProtectedRoute><AIAssistant /></ProtectedRoute>} />
      <Route path="/ats-checker" element={<ProtectedRoute><ATSChecker /></ProtectedRoute>} />
      <Route path="/feedback" element={<ProtectedRoute><Feedback /></ProtectedRoute>} />
      <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
      <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />

      {/* Admin Authentication, Recovery & Protected Console Routes */}
      <Route path="/admin/login" element={<AdminLogin />} />
      <Route path="/admin/forgot-password" element={<AdminForgotPassword />} />
      <Route path="/admin/verify-otp" element={<AdminVerifyOtp />} />
      <Route path="/admin/reset-password" element={<AdminResetPassword />} />
      <Route path="/admin" element={<ProtectedRoute adminOnly><AdminDashboard /></ProtectedRoute>} />
      <Route path="/admin/dashboard" element={<ProtectedRoute adminOnly><AdminDashboard /></ProtectedRoute>} />
      <Route path="/admin/users" element={<ProtectedRoute adminOnly><AdminUsers /></ProtectedRoute>} />
      <Route path="/admin/analytics" element={<ProtectedRoute adminOnly><AdminAnalytics /></ProtectedRoute>} />
      <Route path="/admin/resume-analytics" element={<ProtectedRoute adminOnly><AdminResumeAnalytics /></ProtectedRoute>} />
      <Route path="/admin/template-analytics" element={<ProtectedRoute adminOnly><AdminTemplateAnalytics /></ProtectedRoute>} />
      <Route path="/admin/ai-usage" element={<ProtectedRoute adminOnly><AdminAIUsage /></ProtectedRoute>} />
      <Route path="/admin/feedback" element={<ProtectedRoute adminOnly><AdminFeedback /></ProtectedRoute>} />
      <Route path="/admin/announcements" element={<ProtectedRoute adminOnly><AdminAnnouncements /></ProtectedRoute>} />
      <Route path="/admin/activity-logs" element={<ProtectedRoute adminOnly><AdminActivityLogs /></ProtectedRoute>} />
      <Route path="/admin/settings" element={<ProtectedRoute adminOnly><AdminSettings /></ProtectedRoute>} />

      {/* 404 */}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
};

export default AppRouter;
