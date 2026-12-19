import { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ShieldCheck, ArrowLeft, Loader2, AlertCircle, RefreshCw,
  Smartphone, KeyRound, Sun, Moon, Terminal
} from 'lucide-react';
import toast from 'react-hot-toast';
import adminService from '../../services/adminService';
import OtpInputGroup from '../../components/ui/OtpInputGroup';
import { useTheme } from '../../context/ThemeContext';

const loadRecoverySession = (locState) => {
  if (locState?.challengeId) return locState;
  try {
    const raw = sessionStorage.getItem('admin_recovery_session');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const AdminVerifyOtp = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { isDark, toggleTheme } = useTheme();

  const initialMeta = loadRecoverySession(location.state);
  const [challengeId, setChallengeId] = useState(initialMeta?.challengeId || '');
  const [maskedDestination, setMaskedDestination] = useState(initialMeta?.maskedDestination || '');
  const [countdown, setCountdown] = useState(initialMeta?.resendAfterSeconds ?? 60);

  // stage: 'otp' | 'mfa' | 'mfa_pending'
  const [stage, setStage] = useState('otp');
  const [otp, setOtp] = useState('');
  const [mfaStageToken, setMfaStageToken] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [useRecovery, setUseRecovery] = useState(false);
  const [pendingMessage, setPendingMessage] = useState('');

  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (countdown <= 0) return;
    const t = setInterval(() => setCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [countdown]);

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (otp.length !== 6) {
      setError('Please enter the 6-digit OTP sent to your administrator email.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const res = await adminService.verifyResetOtp({ challengeId, otp });
      if (res.mfaRequired && res.mfaStageToken) {
        setMfaStageToken(res.mfaStageToken);
        setMfaCode('');
        setUseRecovery(false);
        setStage('mfa');
        toast.success('Email OTP verified. Complete Authenticator MFA.');
      }
    } catch (err) {
      if (err.code === 'ADMIN_MFA_ENROLLMENT_REQUIRED' || err.data?.mfaPendingEnrollment) {
        setPendingMessage(err.message);
        setStage('mfa_pending');
      } else {
        setError(err.message || 'Invalid or expired verification code.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (countdown > 0 || !challengeId) return;
    setResending(true);
    setError('');
    try {
      const res = await adminService.resendResetOtp({ challengeId });
      setChallengeId(res.challengeId);
      setMaskedDestination(res.maskedDestination || maskedDestination);
      setCountdown(res.resendAfterSeconds || 60);
      setOtp('');
      try {
        sessionStorage.setItem('admin_recovery_session', JSON.stringify({
          challengeId: res.challengeId,
          maskedDestination: res.maskedDestination || maskedDestination,
          resendAfterSeconds: res.resendAfterSeconds || 60
        }));
      } catch {
        // Ignore storage issues
      }
      toast.success('A new verification code has been sent.');
    } catch (err) {
      setError(err.message || 'Could not resend OTP.');
    } finally {
      setResending(false);
    }
  };

  const handleVerifyMfa = async (e) => {
    e.preventDefault();
    if (!mfaCode.trim()) {
      setError(useRecovery ? 'Enter one of your recovery codes.' : 'Enter your 6-digit Authenticator code.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const payload = useRecovery
        ? { mfaStageToken, recoveryCode: mfaCode.trim() }
        : { mfaStageToken, code: mfaCode.trim() };

      const res = await adminService.verifyResetMfa(payload);
      toast.success('MFA verified. Create your new administrator password.');
      navigate('/admin/reset-password', {
        replace: true,
        state: { challengeId: res.challengeId, resetToken: res.resetToken }
      });
    } catch (err) {
      setError(err.message || 'MFA verification failed.');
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
        {!challengeId ? (
          <div className="text-center space-y-4">
            <AlertCircle className="w-10 h-10 mx-auto text-[#C87D28]" />
            <h1 className="text-xl font-bold text-[var(--color-heading)]">Recovery Session Missing</h1>
            <p className="text-xs text-[var(--color-body)]">
              Please request a new administrator verification code to continue.
            </p>
            <Link
              to="/admin/forgot-password"
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#6B172B] text-white text-xs font-semibold"
            >
              Go to Forgot Password
            </Link>
          </div>
        ) : (
          <>
            <div className="text-center mb-6">
              <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-[#6B172B] to-[#521020] flex items-center justify-center text-[#DFC690] shadow-[0_4px_16px_rgba(107,23,43,0.28)]">
                {stage === 'mfa' ? <Smartphone className="w-7 h-7" /> : <ShieldCheck className="w-7 h-7" />}
              </div>
              <h1 className="text-2xl font-bold text-[#6B172B] dark:text-[#F8F3EB]">
                {stage === 'otp' && 'Verify Email OTP'}
                {stage === 'mfa' && 'Verify Authenticator MFA'}
                {stage === 'mfa_pending' && 'Owner MFA Enrollment Required'}
              </h1>
              <p className="text-xs text-[var(--color-body)] mt-1.5">
                {stage === 'otp' && (
                  <>Enter the 6-digit OTP sent to <span className="font-semibold text-[var(--color-heading)]">{maskedDestination}</span>.</>
                )}
                {stage === 'mfa' && (
                  useRecovery
                    ? 'Enter one of your single-use 8-character recovery codes.'
                    : 'Enter the 6-digit code from your Authenticator app.'
                )}
                {stage === 'mfa_pending' && 'Authenticator MFA cannot be bypassed during password recovery.'}
              </p>
            </div>

            {error && (
              <div className="mb-5 p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 flex items-start gap-2.5 text-xs text-red-500">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {stage === 'otp' && (
              <form onSubmit={handleVerifyOtp} className="space-y-5">
                <OtpInputGroup value={otp} onChange={(val) => { setOtp(val); setError(''); }} disabled={loading} />

                <button
                  type="submit"
                  disabled={loading || otp.length !== 6}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-[#6B172B] to-[#521020] text-white font-semibold text-sm shadow-[0_4px_14px_rgba(107,23,43,0.25)] hover:opacity-95 disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  {loading ? 'Verifying OTP...' : 'Verify OTP'}
                </button>

                <div className="flex items-center justify-between text-xs pt-1">
                  <button
                    type="button"
                    disabled={countdown > 0 || resending}
                    onClick={handleResendOtp}
                    className="inline-flex items-center gap-1.5 font-semibold text-[#6B172B] dark:text-[#DFC690] disabled:opacity-50 hover:underline cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
                    {countdown > 0 ? `Resend in ${countdown}s` : 'Resend OTP'}
                  </button>
                  <Link to="/admin/forgot-password" className="text-[var(--color-body)] hover:underline">
                    Change email
                  </Link>
                </div>
              </form>
            )}

            {stage === 'mfa' && (
              <form onSubmit={handleVerifyMfa} className="space-y-4">
                <input
                  type="text"
                  inputMode={useRecovery ? 'text' : 'numeric'}
                  value={mfaCode}
                  onChange={(e) => { setMfaCode(e.target.value); setError(''); }}
                  placeholder={useRecovery ? 'ABCD-1234' : '123456'}
                  className="w-full px-4 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] text-center tracking-[0.25em] font-mono text-lg text-[var(--color-heading)] focus:outline-none focus:ring-2 focus:ring-[#6B172B]/40"
                />

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-[#6B172B] to-[#521020] text-white font-semibold text-sm shadow-[0_4px_14px_rgba(107,23,43,0.25)] hover:opacity-95 disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  {loading ? 'Verifying MFA...' : 'Verify MFA & Continue'}
                </button>

                <div className="flex items-center justify-between text-xs pt-1">
                  <button
                    type="button"
                    onClick={() => { setUseRecovery((r) => !r); setMfaCode(''); setError(''); }}
                    className="inline-flex items-center gap-1 font-medium text-[#6B172B] dark:text-[#DFC690] hover:underline cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    {useRecovery ? 'Use authenticator code' : 'Use recovery code'}
                  </button>
                  <Link to="/admin/login" className="text-[var(--color-body)] hover:underline">
                    Cancel
                  </Link>
                </div>
              </form>
            )}

            {stage === 'mfa_pending' && (
              <div className="space-y-4 text-xs">
                <div className="p-4 rounded-2xl bg-[var(--color-beige)] border border-[#C6A15B]/50 text-[var(--color-heading)] space-y-2">
                  <p className="font-semibold flex items-center gap-1.5 text-[#6B172B] dark:text-[#DFC690]">
                    <Terminal className="w-4 h-4" /> Authorized Owner Recovery Required
                  </p>
                  <p className="leading-relaxed text-[var(--color-body)]">
                    {pendingMessage || 'MFA enrollment is pending. Reset via the authorized backend CLI and enroll Authenticator MFA at /admin/login.'}
                  </p>
                  <code className="block p-2.5 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] font-mono text-[11px] text-[var(--color-heading)]">
                    npm run reset-admin-password
                  </code>
                </div>
                <Link
                  to="/admin/login"
                  className="w-full py-2.5 rounded-xl bg-[#6B172B] hover:bg-[#521020] text-white font-semibold flex items-center justify-center"
                >
                  Return to Admin Login
                </Link>
              </div>
            )}
          </>
        )}
      </motion.div>

      <div className="text-center text-xs text-[var(--color-body)] pb-4">
        Single-use OTP expires in 5 minutes (maximum 5 attempts).
      </div>
    </div>
  );
};

export default AdminVerifyOtp;
