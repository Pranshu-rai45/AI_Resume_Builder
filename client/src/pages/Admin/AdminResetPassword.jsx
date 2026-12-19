import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Lock, Eye, EyeOff, ShieldCheck, CheckCircle2, ArrowLeft,
  Loader2, AlertCircle, Sun, Moon
} from 'lucide-react';
import toast from 'react-hot-toast';
import adminService from '../../services/adminService';
import { evaluatePasswordStrength } from '../../utils/contactValidation';
import { useTheme } from '../../context/ThemeContext';

const AdminResetPassword = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { isDark, toggleTheme } = useTheme();

  const { challengeId = '', resetToken = '' } = location.state || {};
  const hasValidToken = Boolean(challengeId && resetToken);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const strength = evaluatePasswordStrength(password);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await adminService.resetPassword({
        challengeId,
        resetToken,
        password,
        confirmPassword
      });
      try {
        sessionStorage.removeItem('admin_recovery_session');
      } catch {
        // Ignore storage errors
      }
      setDone(true);
      toast.success(res.message || 'Password reset successfully.');
      setTimeout(() => {
        navigate('/admin/login', { replace: true });
      }, 1500);
    } catch (err) {
      setError(err.message || 'Unable to reset administrator password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-[var(--color-background)] text-[var(--color-body)] p-4 sm:p-6">
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between pt-2">
        <Link
          to="/admin/login"
          className="inline-flex items-center gap-2 text-sm font-medium text-[var(--color-body)] hover:text-[var(--color-primary)] dark:hover:text-[#DFC690] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Admin Login
        </Link>
        <button
          type="button"
          onClick={toggleTheme}
          className="p-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-heading)] hover:border-[var(--color-secondary)] transition-colors"
          aria-label="Toggle theme"
        >
          {isDark ? <Sun className="w-4 h-4 text-[#DFC690]" /> : <Moon className="w-4 h-4 text-[#6B172B]" />}
        </button>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md w-full mx-auto my-8 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-3xl p-7 sm:p-8 shadow-[0_12px_40px_rgba(41,35,33,0.1)]"
      >
        {!hasValidToken ? (
          <div className="text-center space-y-4">
            <AlertCircle className="w-10 h-10 mx-auto text-[#C87D28]" />
            <h1 className="text-xl font-bold text-[var(--color-heading)]">Reset Session Expired</h1>
            <p className="text-xs text-[var(--color-body)]">
              For your security, administrator password resets require completed Email OTP and MFA verification.
            </p>
            <Link
              to="/admin/forgot-password"
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#6B172B] text-white text-xs font-semibold"
            >
              Restart Admin Recovery
            </Link>
          </div>
        ) : done ? (
          <div className="text-center space-y-4 py-4">
            <div className="w-14 h-14 mx-auto rounded-full bg-[#1F4B3C]/15 border border-[#1F4B3C]/40 flex items-center justify-center text-[var(--color-success)]">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h1 className="text-2xl font-bold text-[#6B172B] dark:text-[#F8F3EB]">
              Password reset successfully.
            </h1>
            <p className="text-xs text-[var(--color-body)]">
              Redirecting you to Administrator Sign In...
            </p>
            <Link
              to="/admin/login"
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#6B172B] text-white text-xs font-semibold"
            >
              Go to Admin Login
            </Link>
          </div>
        ) : (
          <>
            <div className="text-center mb-6">
              <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-[#6B172B] to-[#521020] flex items-center justify-center text-[#DFC690] shadow-[0_4px_16px_rgba(107,23,43,0.28)]">
                <ShieldCheck className="w-7 h-7" />
              </div>
              <h1 className="text-2xl font-bold text-[#6B172B] dark:text-[#F8F3EB]">
                Set New Admin Password
              </h1>
              <p className="text-xs text-[var(--color-body)] mt-1.5">
                Choose a strong password (uppercase, lowercase, number &amp; special character).
              </p>
            </div>

            {error && (
              <div className="mb-5 p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 flex items-start gap-2.5 text-xs text-red-500">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[var(--color-heading)] mb-1.5">
                  New Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-secondary)]" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); setError(''); }}
                    placeholder="Enter strong password"
                    autoComplete="new-password"
                    className="w-full pl-10 pr-11 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] text-sm text-[var(--color-heading)] focus:outline-none focus:ring-2 focus:ring-[#6B172B]/40"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-body)] hover:text-[var(--color-heading)]"
                    aria-label="Toggle new password visibility"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {password && (
                  <div className="mt-2">
                    <div className="flex gap-1 h-1.5 mb-1">
                      {[1, 2, 3, 4].map((lvl) => (
                        <div
                          key={lvl}
                          className="flex-1 rounded-full transition-colors"
                          style={{
                            backgroundColor: strength.score >= lvl ? strength.color : 'var(--color-border)'
                          }}
                        />
                      ))}
                    </div>
                    <div className="text-[11px] font-semibold" style={{ color: strength.color }}>
                      Strength: {strength.label}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--color-heading)] mb-1.5">
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-secondary)]" />
                  <input
                    type={showConfirm ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => { setConfirmPassword(e.target.value); setError(''); }}
                    placeholder="Re-enter new password"
                    autoComplete="new-password"
                    className="w-full pl-10 pr-11 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] text-sm text-[var(--color-heading)] focus:outline-none focus:ring-2 focus:ring-[#6B172B]/40"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-body)] hover:text-[var(--color-heading)]"
                    aria-label="Toggle confirm password visibility"
                  >
                    {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-[#6B172B] to-[#521020] text-white font-semibold text-sm shadow-[0_4px_14px_rgba(107,23,43,0.25)] hover:opacity-95 disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                {loading ? 'Updating Password...' : 'Reset Password'}
              </button>
            </form>
          </>
        )}
      </motion.div>

      <div className="text-center text-xs text-[var(--color-body)] pb-4">
        All previous sessions are revoked immediately upon password reset. MFA remains enabled.
      </div>
    </div>
  );
};

export default AdminResetPassword;
