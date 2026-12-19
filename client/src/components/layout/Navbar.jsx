import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Menu, X, Zap, ShieldCheck, LayoutDashboard, User, Settings, LogOut, ChevronDown } from 'lucide-react';
import Button from '../ui/Button';
import ThemeToggle from '../ui/ThemeToggle';
import { useAuth } from '../../context/AuthContext';

const navLinks = [
  { label: 'Features', href: '#features' },
  { label: 'Templates', href: '#templates' },
  { label: 'Pricing', href: '#pricing' },
  { label: 'FAQ', href: '#faq' },
];

const Navbar = () => {
  const [scrolled, setScrolled] = useState(false);
  const [activeLink, setActiveLink] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef(null);
  const navigate = useNavigate();
  const { isAuthenticated, isAdmin, user, logout } = useAuth();

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const onDocClick = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const scrollTo = (href, label) => {
    if (href.startsWith('#')) {
      setActiveLink(label);
      document.querySelector(href)?.scrollIntoView({ behavior: 'smooth' });
      setMobileOpen(false);
    }
  };

  const handleLogout = async () => {
    setProfileOpen(false);
    setMobileOpen(false);
    await logout();
    navigate('/');
  };

  return (
    <motion.nav
      initial={{ y: -100 }}
      animate={{ y: 0 }}
      transition={{ duration: 0.6, ease: 'easeOut' }}
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 border-b ${
        scrolled
          ? 'app-header border-[var(--color-border)] shadow-[var(--shadow-card)]'
          : 'bg-[var(--color-navbar)]/75 backdrop-blur-md border-[var(--color-border)]/60'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 md:h-20">
          {/* Logo: Royal Maroon in light mode, Soft Champagne in dark mode */}
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-xl bg-[var(--gradient-primary)] flex items-center justify-center shadow-[var(--shadow-button)] group-hover:scale-105 transition-transform border border-[var(--color-secondary)]/40">
              <Zap size={18} className="text-[var(--color-secondary-soft)] fill-[var(--color-secondary-soft)]" />
            </div>
            <span className="font-bold text-lg text-[#6B172B] dark:text-[#DFC690] tracking-tight transition-colors">
              ResumeAI
            </span>
          </Link>

          {/* Desktop Nav */}
          <div className="hidden md:flex items-center gap-1">
            {navLinks.map(link => {
              const isActive = activeLink === link.label;
              return (
                <button
                  key={link.label}
                  onClick={() => scrollTo(link.href, link.label)}
                  data-active={isActive}
                  className={`nav-link-underline px-4 py-2 text-sm font-medium rounded-xl transition-all cursor-pointer ${
                    isActive
                      ? 'text-[#6B172B] dark:text-[#DFC690]'
                      : 'text-[var(--color-body)] hover:text-[#6B172B] dark:hover:text-[#DFC690]'
                  }`}
                >
                  {link.label}
                </button>
              );
            })}
          </div>

          {/* Desktop CTA & Profile Dropdown */}
          <div className="hidden md:flex items-center gap-3">
            <ThemeToggle />
            {isAuthenticated ? (
              <div className="flex items-center gap-2.5">
                <Link to="/dashboard">
                  <Button variant="primary" size="sm">Dashboard</Button>
                </Link>

                <div className="relative" ref={profileRef}>
                  <button
                    type="button"
                    onClick={() => setProfileOpen(o => !o)}
                    aria-label="Open profile menu"
                    aria-expanded={profileOpen}
                    className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-secondary)] transition-colors cursor-pointer"
                  >
                    <div className="w-7 h-7 rounded-full bg-[var(--gradient-primary)] flex items-center justify-center text-white font-semibold text-xs border border-[var(--color-secondary)]/50">
                      {user?.name?.charAt(0)?.toUpperCase() || 'U'}
                    </div>
                    <ChevronDown size={14} className="text-[var(--color-body)]" />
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
                        to="/dashboard"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[var(--color-heading)] hover:bg-[var(--color-beige)]/60 transition-colors"
                      >
                        <LayoutDashboard className="w-3.5 h-3.5 text-[var(--color-secondary)]" />
                        Dashboard
                      </Link>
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
            ) : (
              <>
                <Link to="/login">
                  <Button variant="outline" size="sm">Sign In</Button>
                </Link>
                <Link to="/register">
                  <Button variant="primary" size="sm">Get Started Free</Button>
                </Link>
              </>
            )}
          </div>

          {/* Mobile menu button */}
          <div className="md:hidden flex items-center gap-2">
            <ThemeToggle />
            <button
              onClick={() => setMobileOpen(v => !v)}
              className="p-2 rounded-xl text-[var(--color-heading)] hover:text-[var(--color-primary)] hover:bg-[var(--color-primary-soft)] transition-all cursor-pointer"
              aria-label="Toggle navigation menu"
            >
              {mobileOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden app-header border-b border-[var(--color-border)]"
          >
            <div className="px-4 py-4 space-y-1">
              {navLinks.map(link => (
                <button
                  key={link.label}
                  onClick={() => scrollTo(link.href, link.label)}
                  className="w-full text-left px-4 py-3 text-[var(--color-heading)] hover:text-[var(--color-primary)] dark:hover:text-[var(--color-secondary-soft)] hover:bg-[var(--color-primary-soft)] rounded-xl transition-all font-medium cursor-pointer"
                >
                  {link.label}
                </button>
              ))}
              <div className="pt-3 flex flex-col gap-2">
                {isAuthenticated ? (
                  <>
                    <Link to="/dashboard" onClick={() => setMobileOpen(false)}>
                      <Button variant="primary" className="w-full">Dashboard</Button>
                    </Link>
                    {isAdmin && (
                      <Link to="/admin/dashboard" onClick={() => setMobileOpen(false)}>
                        <Button variant="secondary" className="w-full" icon={<ShieldCheck size={16} />}>
                          Admin Panel
                        </Button>
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full py-2.5 text-xs font-semibold text-[var(--color-rosewood)] hover:bg-[#6B172B]/10 rounded-xl"
                    >
                      Sign Out
                    </button>
                  </>
                ) : (
                  <>
                    <Link to="/login" onClick={() => setMobileOpen(false)}>
                      <Button variant="secondary" className="w-full">Sign In</Button>
                    </Link>
                    <Link to="/register" onClick={() => setMobileOpen(false)}>
                      <Button variant="primary" className="w-full">Get Started Free</Button>
                    </Link>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.nav>
  );
};

export default Navbar;
