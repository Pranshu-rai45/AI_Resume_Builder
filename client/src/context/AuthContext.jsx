import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { authService } from '../services/authService';
import adminService from '../services/adminService';
import toast from 'react-hot-toast';

const AuthContext = createContext(null);

const getOrCreateSessionId = () => {
  try {
    let sid = sessionStorage.getItem('resumeai_visit_sid');
    if (!sid) {
      sid = typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `sid_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
      sessionStorage.setItem('resumeai_visit_sid', sid);
    }
    return sid;
  } catch {
    return null;
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState(() => localStorage.getItem('token'));
  const [platformStatus, setPlatformStatus] = useState({
    websiteName: 'ResumeAI',
    registrationEnabled: true,
    maintenanceMode: false,
    maintenanceMessage: '',
    aiEnabled: true,
    resumeDownloadEnabled: true,
    dailyAiLimit: 20,
    announcementBanner: { enabled: false, text: '', type: 'info' },
    websiteNotification: '',
    disabledTemplates: []
  });
  const [announcements, setAnnouncements] = useState([]);
  const visitSentRef = useRef(false);

  const refreshPlatformStatus = useCallback(async () => {
    try {
      const res = await adminService.getPlatformStatus();
      if (res?.status) setPlatformStatus(res.status);
      if (Array.isArray(res?.announcements)) setAnnouncements(res.announcements);
    } catch {
      // Fail open on transient status fetch errors; backend still enforces settings authoritatively
    }
  }, []);

  useEffect(() => {
    refreshPlatformStatus();
  }, [refreshPlatformStatus]);

  // Privacy-conscious anonymous visitor ping once per session
  useEffect(() => {
    if (visitSentRef.current) return;
    visitSentRef.current = true;
    const sid = getOrCreateSessionId();
    if (sid) {
      adminService.recordVisit(sid).catch(() => {});
    }
  }, []);

  useEffect(() => {
    const loadUser = async () => {
      if (token) {
        try {
          const data = await authService.getMe();
          setUser(data.user);
        } catch {
          localStorage.removeItem('token');
          setToken(null);
          setUser(null);
        }
      }
      setLoading(false);
    };
    loadUser();
  }, [token]);

  // Listen for blocked/maintenance global interceptor events
  useEffect(() => {
    const onBlocked = (e) => {
      localStorage.removeItem('token');
      setToken(null);
      setUser(null);
      toast.error(e.detail?.message || 'Your account is blocked or deactivated.');
    };
    const onMaintenance = () => {
      refreshPlatformStatus();
    };
    window.addEventListener('resumeai:blocked', onBlocked);
    window.addEventListener('resumeai:maintenance', onMaintenance);
    return () => {
      window.removeEventListener('resumeai:blocked', onBlocked);
      window.removeEventListener('resumeai:maintenance', onMaintenance);
    };
  }, [refreshPlatformStatus]);

  // Lightweight 60s authenticated presence heartbeat (paused when tab hidden or logged out)
  useEffect(() => {
    if (!token || !user?._id) return undefined;

    let intervalId = null;

    const ping = () => {
      if (document.visibilityState === 'visible') {
        adminService.sendHeartbeat().catch(() => {});
      }
    };

    const startTimer = () => {
      if (!intervalId) {
        intervalId = setInterval(ping, 60 * 1000);
      }
    };

    const stopTimer = () => {
      if (intervalId) {
        clearInterval(intervalId);
        intervalId = null;
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        ping();
        startTimer();
      } else {
        stopTimer();
      }
    };

    if (document.visibilityState === 'visible') {
      ping();
      startTimer();
    }
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      stopTimer();
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [token, user?._id]);

  const completeAuth = useCallback((data) => {
    if (data?.token && data?.user) {
      localStorage.setItem('token', data.token);
      setToken(data.token);
      setUser(data.user);
    }
    return data;
  }, []);

  const login = useCallback(async (credentials) => {
    const data = await authService.login(credentials);
    return completeAuth(data);
  }, [completeAuth]);

  const register = useCallback(async (userData) => {
    const data = await authService.register(userData);
    if (data?.token && data?.user) {
      return completeAuth(data);
    }
    return data;
  }, [completeAuth]);

  const verifyPhoneRegistration = useCallback(async (payload) => {
    const data = await authService.verifyPhone(payload);
    return completeAuth(data);
  }, [completeAuth]);

  const adminLogin = useCallback((credentials) => adminService.login(credentials), []);
  const adminSetupMfa = useCallback((mfaToken) => adminService.setupMfa(mfaToken), []);
  const adminVerifyMfaSetup = useCallback((payload) => adminService.verifyMfaSetup(payload), []);
  const adminVerifyMfa = useCallback(async (payload) => {
    const data = await adminService.verifyMfa(payload);
    return completeAuth(data);
  }, [completeAuth]);

  const logout = useCallback(async () => {
    try { await authService.logout(); } catch { /* ignore */ }
    localStorage.removeItem('token');
    setToken(null);
    setUser(null);
    toast.success('Logged out successfully');
  }, []);

  const updateUser = useCallback((updatedUser) => {
    setUser(prev => ({ ...prev, ...updatedUser }));
  }, []);

  return (
    <AuthContext.Provider value={{
      user,
      loading,
      token,
      isAuthenticated: !!user,
      isAdmin: user?.role === 'admin',
      isAdminVerified: user?.role === 'admin' && Boolean(user?.mfaVerified),
      platformStatus,
      announcements,
      refreshPlatformStatus,
      login,
      register,
      verifyPhoneRegistration,
      completeAuth,
      adminLogin,
      adminSetupMfa,
      adminVerifyMfaSetup,
      adminVerifyMfa,
      logout,
      updateUser
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};

export default AuthContext;
