import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Mail, Phone, Lock, Zap, ArrowLeft, CheckCircle2,
  ShieldCheck, RefreshCw, KeyRound
} from 'lucide-react';
import { authService } from '../services/authService';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import OtpInputGroup from '../components/ui/OtpInputGroup';
import ThemeToggle from '../components/ui/ThemeToggle';
import {
  COUNTRY_CODES,
  validateIdentifierInput,
  evaluatePasswordStrength
} from '../utils/contactValidation';
import toast from 'react-hot-toast';

const ForgotPassword = () => {
  const [step, setStep] = useState(1); // 1: identifier, 2: verify OTP, 3: reset password, 4: success
  const [identifier, setIdentifier] = useState('');
  const [countryCode, setCountryCode] = useState('IN');
  const [identifierError, setIdentifierError] = useState('');

  const [challengeId, setChallengeId] = useState('');
  const [maskedDestination, setMaskedDestination] = useState('');
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState('');
  const [countdown, setCountdown] = useState(0);

  const [resetToken, setResetToken] = useState('');
  const [passwordForm, setPasswordForm] = useState({ password: '', confirmPassword: '' });
  const [passwordErrors, setPasswordErrors] = useState({});

  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setInterval(() => setCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  const looksLikePhone = Boolean(
    identifier.trim() &&
    !identifier.includes('@') &&
    !/[a-zA-Z]/.test(identifier)
  );

  const strength = evaluatePasswordStrength(passwordForm.password);

  // Step 1: Request OTP
  const handleSendOtp = async (e) => {
    e.preventDefault();
    const check = validateIdentifierInput(identifier, countryCode);
    if (!check.valid) {
      setIdentifierError(check.error);
      return;
    }

    try {
      setLoading(true);
      setIdentifierError('');
      const data = await authService.forgotPassword({
        identifier: identifier.trim(),
        countryCode
      });
      setChallengeId(data.challengeId);
      setMaskedDestination(data.maskedDestination || identifier.trim());
      setCountdown(data.resendAfterSeconds || 60);
      setOtp('');
      setOtpError('');
      setStep(2);
      toast.success(data.message);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Verify 6-digit OTP
  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (otp.length !== 6) {
      setOtpError('Please enter the 6-digit verification code');
      return;
    }
    try {
      setLoading(true);
      setOtpError('');
      const data = await authService.verifyResetOtp({ challengeId, otp });
      setResetToken(data.resetToken);
      setPasswordForm({ password: '', confirmPassword: '' });
      setPasswordErrors({});
      setStep(3);
      toast.success('OTP verified! Create your new password.');
    } catch (err) {
      setOtpError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (countdown > 0 || resending) return;
    try {
      setResending(true);
      setOtpError('');
      const data = await authService.resendOtp({ challengeId, purpose: 'RESET_PASSWORD' });
      if (data.challengeId) setChallengeId(data.challengeId);
      if (data.maskedDestination) setMaskedDestination(data.maskedDestination);
      setCountdown(data.resendAfterSeconds || 60);
      setOtp('');
      toast.success('Verification code resent.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setResending(false);
    }
  };

  // Step 3: Reset Password
  const handleResetPassword = async (e) => {
    e.preventDefault();
    const errObj = {};
    if (!passwordForm.password) errObj.password = 'New password is required';
    else if (passwordForm.password.length < 8) errObj.password = 'Password must be at least 8 characters';
    if (!passwordForm.confirmPassword) errObj.confirmPassword = 'Please confirm your password';
    else if (passwordForm.password !== passwordForm.confirmPassword) errObj.confirmPassword = 'Passwords do not match';

    setPasswordErrors(errObj);
    if (Object.keys(errObj).length > 0) return;

    try {
      setLoading(true);
      await authService.resetPassword({
        challengeId,
        resetToken,
        password: passwordForm.password,
        confirmPassword: passwordForm.confirmPassword
      });
      setStep(4);
      toast.success('Password reset successfully!');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app-shell min-h-screen flex items-center justify-center px-4 relative overflow-hidden">
      <div className="bg-orb w-80 h-80 bg-[#6B172B] top-1/4 -left-32" />
      <div className="bg-orb w-80 h-80 bg-[#C6A15B] bottom-1/4 -right-32" />

      <div className="fixed top-4 right-4 z-20">
        <ThemeToggle />
      </div>

      <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md relative z-10">
        <Link to="/" className="flex items-center justify-center gap-2 mb-8">
          <div className="w-10 h-10 rounded-xl bg-[var(--gradient-primary)] border border-[var(--color-secondary)]/40 flex items-center justify-center shadow-[var(--shadow-button)]">
            <Zap size={20} className="text-[var(--color-secondary-soft)] fill-[var(--color-secondary-soft)]" />
          </div>
          <span className="text-xl font-bold text-[#6B172B] dark:text-[#DFC690]">ResumeAI</span>
        </Link>

        <div className="glass rounded-2xl border border-[var(--color-border)] p-6 sm:p-8 shadow-[var(--shadow-card)]">
          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div
                key="step1"
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.25 }}
              >
                <h1 className="text-2xl font-bold text-[#6B172B] dark:text-[#F8F3EB] mb-1">Forgot Password?</h1>
                <p className="text-[var(--color-body)] text-sm mb-6">
                  Enter your registered email or mobile number.
                </p>

                <form onSubmit={handleSendOtp} className="space-y-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-sm font-medium text-[var(--color-heading)]">
                      Email or Mobile Number <span className="text-[var(--color-danger)]">*</span>
                    </label>
                    <div className="flex gap-2">
                      {looksLikePhone && (
                        <select
                          aria-label="Country code"
                          value={countryCode}
                          onChange={e => setCountryCode(e.target.value)}
                          className="form-input !w-[106px] flex-shrink-0 text-sm cursor-pointer"
                        >
                          {COUNTRY_CODES.map(c => (
                            <option key={c.code} value={c.code}>{c.code} {c.dial}</option>
                          ))}
                        </select>
                      )}
                      <div className="relative flex-1">
                        <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-rosewood)] w-4 h-4 flex items-center justify-center pointer-events-none z-10">
                          {looksLikePhone ? <Phone size={15} /> : <Mail size={16} />}
                        </div>
                        <input
                          type="text"
                          placeholder="you@example.com or 9876543210"
                          value={identifier}
                          onChange={e => { setIdentifier(e.target.value); setIdentifierError(''); }}
                          className={`form-input has-left-icon !pl-11 ${identifierError ? 'form-input-error' : ''}`}
                          required
                        />
                      </div>
                    </div>
                    {identifierError && (
                      <p className="text-xs text-[var(--color-danger)]">{identifierError}</p>
                    )}
                  </div>

                  <Button type="submit" variant="primary" className="w-full" size="lg" loading={loading}>
                    Send OTP
                  </Button>
                </form>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div
                key="step2"
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.25 }}
              >
                <div className="w-12 h-12 rounded-2xl bg-[var(--color-beige)] border border-[var(--color-secondary-border)] flex items-center justify-center mb-4">
                  <ShieldCheck size={22} className="text-[#6B172B] dark:text-[#DFC690]" />
                </div>
                <h1 className="text-2xl font-bold text-[#6B172B] dark:text-[#F8F3EB] mb-1">Enter Verification Code</h1>
                <p className="text-[var(--color-body)] text-sm mb-5">
                  If an eligible account exists, a 6-digit code was sent to{' '}
                  <strong className="text-[#292321] dark:text-[#DFC690]">{maskedDestination}</strong>.
                </p>

                <form onSubmit={handleVerifyOtp} className="space-y-5">
                  <OtpInputGroup
                    value={otp}
                    onChange={(val) => { setOtp(val); setOtpError(''); }}
                    disabled={loading}
                    error={otpError}
                  />
                  <Button
                    type="submit"
                    variant="primary"
                    className="w-full"
                    size="lg"
                    loading={loading}
                    disabled={otp.length !== 6}
                  >
                    Verify OTP
                  </Button>
                </form>

                <div className="mt-5 flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => { setStep(1); setOtp(''); setOtpError(''); }}
                    className="text-[var(--color-body)] hover:text-[#6B172B] dark:hover:text-[#DFC690] font-medium cursor-pointer"
                  >
                    Change email or mobile
                  </button>

                  <button
                    type="button"
                    onClick={handleResendOtp}
                    disabled={countdown > 0 || resending}
                    className="inline-flex items-center gap-1 font-semibold text-[#6B172B] dark:text-[#DFC690] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <RefreshCw size={12} className={resending ? 'animate-spin' : ''} />
                    {countdown > 0 ? `Resend in ${countdown}s` : 'Resend OTP'}
                  </button>
                </div>
              </motion.div>
            )}

            {step === 3 && (
              <motion.div
                key="step3"
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.25 }}
              >
                <div className="w-12 h-12 rounded-2xl bg-[var(--color-beige)] border border-[var(--color-secondary-border)] flex items-center justify-center mb-4">
                  <KeyRound size={22} className="text-[#6B172B] dark:text-[#DFC690]" />
                </div>
                <h1 className="text-2xl font-bold text-[#6B172B] dark:text-[#F8F3EB] mb-1">Reset Password</h1>
                <p className="text-[var(--color-body)] text-sm mb-5">Create a strong new password for your account.</p>

                <form onSubmit={handleResetPassword} className="space-y-4">
                  <div>
                    <Input
                      label="New Password"
                      type="password"
                      placeholder="Min. 8 characters"
                      icon={<Lock size={16} />}
                      value={passwordForm.password}
                      onChange={e => {
                        setPasswordForm(p => ({ ...p, password: e.target.value }));
                        setPasswordErrors(er => ({ ...er, password: '' }));
                      }}
                      error={passwordErrors.password}
                      required
                    />
                    {passwordForm.password && (
                      <div className="mt-2 space-y-1">
                        <div className="flex gap-1">
                          {[1, 2, 3, 4].map((lvl) => (
                            <div
                              key={lvl}
                              className="h-1 flex-1 rounded-full transition-colors"
                              style={{
                                backgroundColor: lvl <= strength.score ? strength.color : 'var(--color-border)'
                              }}
                            />
                          ))}
                        </div>
                        <p className="text-xs font-medium" style={{ color: strength.color }}>
                          Password strength: {strength.label}
                        </p>
                      </div>
                    )}
                  </div>

                  <Input
                    label="Confirm Password"
                    type="password"
                    placeholder="Repeat new password"
                    icon={<Lock size={16} />}
                    value={passwordForm.confirmPassword}
                    onChange={e => {
                      setPasswordForm(p => ({ ...p, confirmPassword: e.target.value }));
                      setPasswordErrors(er => ({ ...er, confirmPassword: '' }));
                    }}
                    error={passwordErrors.confirmPassword}
                    required
                  />

                  <Button type="submit" variant="primary" className="w-full" size="lg" loading={loading}>
                    Reset Password
                  </Button>
                </form>
              </motion.div>
            )}

            {step === 4 && (
              <motion.div
                key="step4"
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: 'spring', stiffness: 260, damping: 20 }}
                className="text-center py-4"
              >
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 18, delay: 0.1 }}
                  className="w-16 h-16 rounded-full bg-[var(--color-success-soft)] border-2 border-[var(--color-success)] flex items-center justify-center mx-auto mb-5"
                >
                  <CheckCircle2 size={32} className="text-[var(--color-success)]" />
                </motion.div>
                <h2 className="text-xl font-bold text-[#292321] dark:text-[#F8F3EB] mb-2">
                  Password Reset Complete
                </h2>
                <p className="text-[var(--color-body)] text-sm mb-6">
                  Your password has been reset successfully.
                </p>
                <Link to="/login">
                  <Button variant="primary" className="w-full" size="lg">
                    Back to Login
                  </Button>
                </Link>
              </motion.div>
            )}
          </AnimatePresence>

          {step < 4 && (
            <div className="mt-6 text-center">
              <Link to="/login" className="inline-flex items-center gap-1.5 text-sm text-[var(--color-body)] hover:text-[#6B172B] dark:hover:text-[#DFC690] transition-colors font-medium">
                <ArrowLeft size={14} />
                Back to Sign In
              </Link>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};

export default ForgotPassword;
