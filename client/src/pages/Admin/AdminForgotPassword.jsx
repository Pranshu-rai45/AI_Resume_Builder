import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Mail, ShieldCheck, ArrowLeft, Loader2, AlertCircle, Send, Sun, Moon } from 'lucide-react';
import toast from 'react-hot-toast';
import adminService from '../../services/adminService';
import { isValidEmailFormat } from '../../utils/contactValidation';
import { useTheme } from '../../context/ThemeContext';

const AdminForgotPassword = () => {
  const navigate = useNavigate();
  const { isDark, toggleTheme } = useTheme();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSendOtp = async (e) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!isValidEmailFormat(trimmed)) {
      setError('Please enter a valid registered administrator email address.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const res = await adminService.forgotPassword({ email: trimmed });
      const recoveryMeta = {
        challengeId: res.challengeId,
        maskedDestination: res.maskedDestination || trimmed,
        resendAfterSeconds: res.resendAfterSeconds || 60
      };
      try {
        sessionStorage.setItem('admin_recovery_session', JSON.stringify(recoveryMeta));
      } catch {
        // Ignore storage errors; state still passed via navigation
      }
      toast.success(res.message);
      navigate('/admin/verify-otp', { state: recoveryMeta });
    } catch (err) {
      setError(err.message || 'Unable to send verification code. Please try again.');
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
        <div className="text-center mb-6">
          <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-[#6B172B] to-[#521020] flex items-center justify-center text-[#DFC690] shadow-[0_4px_16px_rgba(107,23,43,0.28)]">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-bold text-[#6B172B] dark:text-[#F8F3EB]">
            Admin Password Recovery
          </h1>
          <p className="text-xs text-[var(--color-body)] mt-1.5">
            Enter your registered administrator email address to receive a 6-digit OTP.
          </p>
        </div>

        {error && (
          <div className="mb-5 p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 flex items-start gap-2.5 text-xs text-red-500">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSendOtp} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[var(--color-heading)] mb-1.5">
              Registered Administrator Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-secondary)]" />
              <input
                type="email"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setError(''); }}
                placeholder="admin@company.com"
                autoComplete="email"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] text-sm text-[var(--color-heading)] focus:outline-none focus:ring-2 focus:ring-[#6B172B]/40"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-[#6B172B] to-[#521020] text-white font-semibold text-sm shadow-[0_4px_14px_rgba(107,23,43,0.25)] hover:opacity-95 transition-opacity disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4 text-[#DFC690]" />}
            {loading ? 'Sending OTP...' : 'Send OTP'}
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-[var(--color-border)] text-center">
          <Link
            to="/admin/login"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6B172B] dark:text-[#DFC690] hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Admin Login
          </Link>
        </div>
      </motion.div>

      <div className="text-center text-xs text-[var(--color-body)] pb-4">
        OTP expires in 5 minutes and requires existing Authenticator MFA before password changes.
      </div>
    </div>
  );
};

export default AdminForgotPassword;
