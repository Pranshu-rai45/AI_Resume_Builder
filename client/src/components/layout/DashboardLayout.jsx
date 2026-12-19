import { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Menu, Megaphone, X, User, Settings, ShieldCheck, LogOut, ChevronDown } from 'lucide-react';
import Sidebar from './Sidebar';
import ThemeToggle from '../ui/ThemeToggle';
import { useAuth } from '../../context/AuthContext';

const BANNER_STYLES = {
  info: 'bg-[#6B172B]/10 border-[#6B172B]/25 text-[var(--color-heading)]',
  success: 'bg-[#1F4B3C]/12 border-[#1F4B3C]/30 text-[var(--color-success)]',
  warning: 'bg-[#C87D28]/12 border-[#C87D28]/30 text-[var(--color-warning)]',
  maintenance: 'bg-red-500/12 border-red-500/30 text-red-500',
  new_feature: 'bg-[#C6A15B]/15 border-[#C6A15B]/35 text-[var(--color-heading)]'
};

const DashboardLayout = ({ children, title, subtitle, actions }) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [dismissedIds, setDismissedIds] = useState([]);
  const profileRef = useRef(null);
  const navigate = useNavigate();
  const { user, isAdmin, logout, platformStatus, announcements } = useAuth();

  useEffect(() => {
    const onDocClick = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const handleLogout = async () => {
    setProfileOpen(false);
    await logout();
    navigate('/');
  };

  const banner = platformStatus?.announcementBanner;
  const visibleAnnouncements = (announcements || []).filter((a) => !dismissedIds.includes(a._id));

  return (
    <div className="app-shell flex h-screen overflow-hidden">
      <Sidebar
        mobileOpen={mobileOpen}
        onMobileToggle={() => setMobileOpen(v => !v)}
      />

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        {/* Top bar */}
        <header className="app-header flex-shrink-0 h-16 border-b border-[var(--color-border)] px-4 lg:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl text-[var(--color-body)] hover:text-[var(--color-primary)] hover:bg-[var(--color-primary-soft)] transition-all cursor-pointer"
            >
              <Menu size={20} />
            </button>
            <div className="min-w-0">
              {title && <h1 className="text-lg font-bold text-[var(--color-heading)] truncate">{title}</h1>}
              {subtitle && <p className="text-xs text-[var(--color-body)] truncate hidden sm:block">{subtitle}</p>}
            </div>
          </div>

          <div className="flex items-center gap-3 flex-shrink-0">
            {actions}
            <ThemeToggle />

            {/* Interactive Profile Dropdown */}
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => setProfileOpen((o) => !o)}
                className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-full hover:bg-[var(--color-beige)]/60 transition-colors cursor-pointer"
                aria-label="Open profile menu"
                aria-expanded={profileOpen}
              >
                <div className="w-8 h-8 rounded-full bg-[var(--gradient-primary)] flex items-center justify-center text-white font-semibold text-xs border border-[var(--color-secondary)]/50 shadow-sm">
                  {user?.name?.charAt(0)?.toUpperCase() || 'U'}
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-[var(--color-body)] hidden sm:block" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] shadow-[0_12px_36px_rgba(41,35,33,0.18)] p-2 z-50">
                  <div className="px-3 py-2 border-b border-[var(--color-border)] mb-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[var(--color-heading)] truncate">{user?.name}</span>
                      {isAdmin && (
                        <span className="px-1.5 py-0.5 rounded bg-[#6B172B] text-[#DFC690] text-[10px] font-bold">
                          Admin
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[var(--color-body)] truncate mt-0.5">{user?.email}</div>
                  </div>

                  {isAdmin && (
                    <Link
                      to="/admin/dashboard"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#6B172B] dark:text-[#DFC690] bg-[var(--color-beige)]/70 hover:bg-[var(--color-beige)] mb-1 transition-colors"
                    >
                      <ShieldCheck className="w-4 h-4 text-[var(--color-secondary)]" />
                      Admin Panel
                    </Link>
                  )}

                  <Link
                    to="/profile"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[var(--color-heading)] hover:bg-[var(--color-beige)]/60 transition-colors"
                  >
                    <User className="w-3.5 h-3.5 text-[var(--color-secondary)]" />
                    My Profile
                  </Link>

                  <Link
                    to="/settings"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[var(--color-heading)] hover:bg-[var(--color-beige)]/60 transition-colors"
                  >
                    <Settings className="w-3.5 h-3.5 text-[var(--color-secondary)]" />
                    Settings
                  </Link>

                  <div className="border-t border-[var(--color-border)] mt-1 pt-1">
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[var(--color-rosewood)] hover:bg-[#6B172B]/10 transition-colors cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Safe Plain-Text Admin Banners & Announcements */}
        {(banner?.enabled && banner?.text) || platformStatus?.websiteNotification || visibleAnnouncements.length > 0 ? (
          <div className="px-4 lg:px-6 pt-3 space-y-2 flex-shrink-0">
            {banner?.enabled && banner?.text && (
              <div className={`px-4 py-2.5 rounded-xl border text-xs font-medium flex items-center gap-2 ${BANNER_STYLES[banner.type] || BANNER_STYLES.info}`}>
                <Megaphone className="w-4 h-4 text-[var(--color-secondary)] shrink-0" />
                <span>{banner.text}</span>
              </div>
            )}
            {platformStatus?.websiteNotification && (
              <div className="px-4 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-beige)]/60 text-xs text-[var(--color-heading)]">
                {platformStatus.websiteNotification}
              </div>
            )}
            {visibleAnnouncements.slice(0, 2).map((a) => (
              <div
                key={a._id}
                className={`px-4 py-2.5 rounded-xl border text-xs flex items-center justify-between gap-3 ${BANNER_STYLES[a.type] || BANNER_STYLES.info}`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Megaphone className="w-3.5 h-3.5 text-[var(--color-secondary)] shrink-0" />
                  <span className="font-semibold">{a.title}:</span>
                  <span className="truncate">{a.message}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setDismissedIds((ids) => [...ids, a._id])}
                  className="p-0.5 rounded hover:bg-black/10 shrink-0"
                  aria-label="Dismiss announcement"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        ) : null}

        {/* Page content */}
        <main className="flex-1 overflow-y-auto">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="h-full"
          >
            {children}
          </motion.div>
        </main>
      </div>
    </div>
  );
};

export default DashboardLayout;
