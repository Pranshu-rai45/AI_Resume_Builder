import { useState, useRef, useEffect } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard, Users, BarChart3, FileText, Layers, Sparkles,
  MessageSquare, Megaphone, History, Settings, ArrowLeft, LogOut,
  Menu, X, Bell, ShieldCheck, ChevronDown, Sun, Moon, PanelLeftClose, PanelLeftOpen
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';

const NAV_ITEMS = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'Users', icon: Users },
  { to: '/admin/analytics', label: 'Website Analytics', icon: BarChart3 },
  { to: '/admin/resume-analytics', label: 'Resume Analytics', icon: FileText },
  { to: '/admin/template-analytics', label: 'Template Analytics', icon: Layers },
  { to: '/admin/ai-usage', label: 'AI Usage', icon: Sparkles },
  { to: '/admin/feedback', label: 'Feedback', icon: MessageSquare },
  { to: '/admin/announcements', label: 'Announcements', icon: Megaphone },
  { to: '/admin/activity-logs', label: 'Activity Logs', icon: History },
  { to: '/admin/settings', label: 'Website Settings', icon: Settings }
];

const ROUTE_TITLES = {
  '/admin': 'Dashboard',
  '/admin/dashboard': 'Dashboard',
  '/admin/users': 'User Management',
  '/admin/analytics': 'Website Analytics',
  '/admin/resume-analytics': 'Resume Analytics',
  '/admin/template-analytics': 'Template Analytics',
  '/admin/ai-usage': 'AI Usage Management',
  '/admin/feedback': 'Feedback Management',
  '/admin/announcements': 'Announcements',
  '/admin/activity-logs': 'Activity Logs',
  '/admin/settings': 'Website Settings'
};

const AdminLayout = ({ children }) => {
  const { user, logout, platformStatus, announcements } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const profileRef = useRef(null);
  const notifRef = useRef(null);

  useEffect(() => {
    setMobileOpen(false);
    setProfileOpen(false);
    setNotifOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onDocClick = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const currentTitle = ROUTE_TITLES[location.pathname] || 'Admin Console';

  const handleLogout = async () => {
    await logout();
    navigate('/admin/login');
  };

  const renderNavContent = (isCompact = false) => (
    <div className="flex flex-col h-full">
      {/* Brand Header */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-[var(--color-border)] shrink-0">
        <Link to="/admin" className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#6B172B] to-[#521020] flex items-center justify-center text-white shadow-[0_4px_14px_rgba(107,23,43,0.25)] shrink-0">
            <ShieldCheck className="w-5 h-5 text-[#DFC690]" />
          </div>
          {!isCompact && (
            <div className="min-w-0">
              <div className="text-sm font-bold text-[var(--color-heading)] truncate tracking-tight">
                {platformStatus?.websiteName || 'ResumeAI'}
              </div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-secondary)]">
                Admin Suite
              </div>
            </div>
          )}
        </Link>
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="hidden lg:inline-flex p-1.5 rounded-lg text-[var(--color-body)] hover:bg-[var(--color-beige)] hover:text-[var(--color-heading)] transition-colors"
          title={isCompact ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {isCompact ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-[var(--color-body)] hover:bg-[var(--color-beige)]"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Main Nav Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            title={isCompact ? label : undefined}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
                isActive
                  ? 'bg-[#6B172B] text-white shadow-[0_4px_14px_rgba(107,23,43,0.22)]'
                  : 'text-[var(--color-body)] hover:bg-[var(--color-beige)] hover:text-[var(--color-heading)]'
              } ${isCompact ? 'justify-center px-2' : ''}`
            }
          >
            {({ isActive }) => (
              <>
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#DFC690]' : 'text-[var(--color-secondary)]'}`} />
                {!isCompact && <span className="truncate">{label}</span>}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Footer Actions */}
      <div className="p-3 border-t border-[var(--color-border)] space-y-1 shrink-0">
        <Link
          to="/dashboard"
          title={isCompact ? 'Back to Website' : undefined}
          className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-[var(--color-body)] hover:bg-[var(--color-beige)] hover:text-[var(--color-heading)] transition-colors ${
            isCompact ? 'justify-center px-2' : ''
          }`}
        >
          <ArrowLeft className="w-4 h-4 shrink-0 text-[var(--color-secondary)]" />
          {!isCompact && <span>Back to Website</span>}
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          title={isCompact ? 'Logout' : undefined}
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-[var(--color-rosewood)] hover:bg-[#6B172B]/10 transition-colors ${
            isCompact ? 'justify-center px-2' : ''
          }`}
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!isCompact && <span>Logout</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[var(--color-background)] text-[var(--color-body)]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 bg-[var(--color-surface)] border-r border-[var(--color-border)] transition-all duration-200 sticky top-0 h-screen ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        {renderNavContent(collapsed)}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs lg:hidden"
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              className="fixed inset-y-0 left-0 z-50 w-68 bg-[var(--color-surface)] border-r border-[var(--color-border)] lg:hidden"
            >
              {renderNavContent(false)}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="h-16 sticky top-0 z-30 bg-[var(--color-surface)]/95 backdrop-blur-md border-b border-[var(--color-border)] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-[var(--color-border)] text-[var(--color-heading)] hover:bg-[var(--color-beige)]"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Breadcrumbs */}
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
              <Link to="/admin" className="text-[var(--color-body)] hover:text-[var(--color-primary)] font-medium hidden sm:inline">
                Admin
              </Link>
              <span className="text-[var(--color-border)] hidden sm:inline">/</span>
              <span className="font-semibold text-[var(--color-heading)] truncate">{currentTitle}</span>
            </nav>

            {platformStatus?.maintenanceMode && (
              <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#C87D28]/15 text-[var(--color-warning)] border border-[#C87D28]/30">
                Maintenance Active
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] text-[var(--color-heading)] hover:border-[var(--color-secondary)] transition-colors"
              aria-label="Toggle color theme"
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {isDark ? <Sun className="w-4 h-4 text-[#DFC690]" /> : <Moon className="w-4 h-4 text-[#6B172B]" />}
            </button>

            {/* Notifications Dropdown */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className="relative p-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] text-[var(--color-heading)] hover:border-[var(--color-secondary)] transition-colors"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {(platformStatus?.maintenanceMode || announcements?.length > 0) && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[var(--color-secondary)]" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] shadow-[0_12px_36px_rgba(41,35,33,0.18)] p-3 z-50">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[var(--color-heading)] px-2 pb-2 border-b border-[var(--color-border)]">
                    System Alerts
                  </div>
                  <div className="py-2 space-y-2 max-h-60 overflow-y-auto">
                    {platformStatus?.maintenanceMode && (
                      <div className="p-2.5 rounded-xl bg-[#C87D28]/10 border border-[#C87D28]/30 text-xs">
                        <div className="font-semibold text-[var(--color-warning)]">Maintenance Mode On</div>
                        <div className="text-[var(--color-body)] mt-0.5">Public traffic sees maintenance page.</div>
                      </div>
                    )}
                    {announcements?.length ? (
                      announcements.slice(0, 3).map((a) => (
                        <div key={a._id} className="p-2.5 rounded-xl bg-[var(--color-background)] border border-[var(--color-border)] text-xs">
                          <div className="font-semibold text-[var(--color-heading)] truncate">{a.title}</div>
                          <div className="text-[var(--color-body)] line-clamp-2 mt-0.5">{a.message}</div>
                        </div>
                      ))
                    ) : (
                      !platformStatus?.maintenanceMode && (
                        <p className="text-xs text-[var(--color-body)] px-2 py-3 text-center">No active system alerts.</p>
                      )
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Admin Profile Dropdown */}
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => setProfileOpen((o) => !o)}
                className="flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] hover:border-[var(--color-secondary)] transition-colors"
              >
                <div className="w-7 h-7 rounded-lg bg-[#6B172B] text-white text-xs font-bold flex items-center justify-center">
                  {user?.name?.charAt(0)?.toUpperCase() || 'A'}
                </div>
                <div className="hidden md:block text-left leading-tight">
                  <div className="text-xs font-semibold text-[var(--color-heading)] max-w-[120px] truncate">
                    {user?.name || 'Admin'}
                  </div>
                  <div className="text-[10px] text-[var(--color-success)] font-medium flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" /> MFA Active
                  </div>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-[var(--color-body)]" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] shadow-[0_12px_36px_rgba(41,35,33,0.18)] p-2 z-50">
                  <div className="px-3 py-2 border-b border-[var(--color-border)] mb-1">
                    <div className="text-xs font-semibold text-[var(--color-heading)] truncate">{user?.name}</div>
                    <div className="text-[11px] text-[var(--color-body)] truncate">{user?.email}</div>
                  </div>
                  <Link
                    to="/admin/settings"
                    className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-[var(--color-heading)] hover:bg-[var(--color-beige)]"
                  >
                    <Settings className="w-3.5 h-3.5 text-[var(--color-secondary)]" />
                    Website Settings
                  </Link>
                  <Link
                    to="/dashboard"
                    className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-[var(--color-heading)] hover:bg-[var(--color-beige)]"
                  >
                    <ArrowLeft className="w-3.5 h-3.5 text-[var(--color-secondary)]" />
                    Back to Website
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-[var(--color-rosewood)] hover:bg-[#6B172B]/10 mt-1"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
          >
            {children}
          </motion.div>
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
