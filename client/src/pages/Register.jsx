import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Mail, Lock, User, Phone, Zap, ArrowRight, CheckCircle2,
  ShieldCheck, RefreshCw, ArrowLeft, Smartphone
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { authService } from '../services/authService';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import OtpInputGroup from '../components/ui/OtpInputGroup';
import ThemeToggle from '../components/ui/ThemeToggle';
import {
  COUNTRY_CODES,
  isValidEmailFormat,
  validatePhoneFormat,
  evaluatePasswordStrength
} from '../utils/contactValidation';
import toast from 'react-hot-toast';

const Register = () => {
  const [step, setStep] = useState('details'); // 'details' | 'verify-email' | 'verify-phone'
  const [form, setForm] = useState({
    name: '',
    email: '',
    countryCode: 'IN',
    phone: '',
    password: '',
    confirmPassword: ''
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  // OTP Challenge State (never stores plaintext OTP)
  const [challengeId, setChallengeId] = useState('');
  const [maskedDestination, setMaskedDestination] = useState('');
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState('');
  const [countdown, setCountdown] = useState(0);
  const [resending, setResending] = useState(false);

  const { register, verifyPhoneRegistration, completeAuth } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setInterval(() => setCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  const strength = evaluatePasswordStrength(form.password);

  const validateDetails = () => {
    const e = {};
    if (!form.name.trim()) e.name = 'Full name is required';
    if (!form.email.trim()) e.email = 'Email address is required';
    else if (!isValidEmailFormat(form.email)) e.email = 'Enter a valid email address';

    const phoneCheck = validatePhoneFormat(form.phone, form.countryCode);
    if (!phoneCheck.valid) e.phone = phoneCheck.error;

    if (!form.password) e.password = 'Password is required';
    else if (form.password.length < 8) e.password = 'Password must be at least 8 characters';

    if (!form.confirmPassword) e.confirmPassword = 'Confirm your password';
    else if (form.password !== form.confirmPassword) e.confirmPassword = 'Passwords do not match';

    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    if (!validateDetails()) return;
    try {
      setLoading(true);
      const data = await register({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        countryCode: form.countryCode,
        password: form.password,
        confirmPassword: form.confirmPassword
      });

      setChallengeId(data.challengeId);
      setMaskedDestination(data.maskedDestination);
      setCountdown(data.resendAfterSeconds || 60);
      setOtp('');
      setOtpError('');
      setStep('verify-email');
      toast.success('Verification code sent to your email!');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyEmail = async (e) => {
    e.preventDefault();
    if (otp.length !== 6) {
      setOtpError('Please enter the 6-digit verification code');
      return;
    }
    try {
      setLoading(true);
      setOtpError('');
      const data = await authService.verifyEmail({ challengeId, otp });
      if (data?.token && data?.user) {
        completeAuth(data);
        toast.success('Email verified & account created! Welcome to ResumeAI!');
        navigate('/dashboard');
        return;
      }
      setChallengeId(data.challengeId);
      setMaskedDestination(data.maskedDestination);
      setCountdown(data.resendAfterSeconds || 60);
      setOtp('');
      setStep('verify-phone');
      toast.success('Email verified! SMS verification code sent.');
    } catch (err) {
      setOtpError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyPhone = async (e) => {
    e.preventDefault();
    if (otp.length !== 6) {
      setOtpError('Please enter the 6-digit verification code');
      return;
    }
    try {
      setLoading(true);
      setOtpError('');
      await verifyPhoneRegistration({ challengeId, otp });
      toast.success('Account verified & created! Welcome to ResumeAI!');
      navigate('/dashboard');
    } catch (err) {
      setOtpError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (countdown > 0 || resending) return;
    const purpose = step === 'verify-email' ? 'REGISTER_EMAIL' : 'REGISTER_PHONE';
    try {
      setResending(true);
      setOtpError('');
      const data = await authService.resendOtp({ challengeId, purpose });
      setChallengeId(data.challengeId);
      if (data.maskedDestination) setMaskedDestination(data.maskedDestination);
      setCountdown(data.resendAfterSeconds || 60);
      setOtp('');
      toast.success('A new verification code has been sent.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setResending(false);
    }
  };

  const benefits = [
    '3 free resumes to get started',
    '10 AI generations per month',
    'All 10 professional templates',
    'Verified dual-channel account security',
    'PDF export included',
  ];

  return (
    <div className="app-shell min-h-screen flex items-center justify-center px-4 py-12 relative overflow-hidden">
      <div className="bg-orb w-80 h-80 bg-[#6B172B] top-1/4 -left-32" />
      <div className="bg-orb w-80 h-80 bg-[#C6A15B] bottom-1/4 -right-32" />

      <div className="fixed top-4 right-4 z-20">
        <ThemeToggle />
      </div>

      <div className="w-full max-w-4xl grid md:grid-cols-2 gap-8 items-center relative z-10">
        {/* Left - Benefits */}
        <motion.div initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.6 }}>
          <Link to="/" className="flex items-center gap-2 mb-8">
            <div className="w-10 h-10 rounded-xl bg-[var(--gradient-primary)] border border-[var(--color-secondary)]/40 flex items-center justify-center shadow-[var(--shadow-button)]">
              <Zap size={20} className="text-[var(--color-secondary-soft)] fill-[var(--color-secondary-soft)]" />
            </div>
            <span className="text-xl font-bold text-[#6B172B] dark:text-[#DFC690]">ResumeAI</span>
          </Link>
          <h1 className="text-3xl md:text-4xl font-bold text-[#292321] dark:text-[#F8F3EB] mb-4">
            Start Building Your{' '}
            <span className="text-[#6B172B] dark:text-[#DFC690]">Dream Resume</span>
          </h1>
          <p className="text-[var(--color-body)] mb-6">Join 50,000+ professionals who've landed their dream jobs with AI-powered resumes.</p>
          <div className="space-y-3">
            {benefits.map(b => (
              <div key={b} className="flex items-center gap-3">
                <div className="w-5 h-5 rounded-full bg-[var(--color-success-soft)] border border-[var(--color-success)]/40 flex items-center justify-center flex-shrink-0">
                  <CheckCircle2 size={11} className="text-[var(--color-success)]" />
                </div>
                <span className="text-[#292321] dark:text-[#F8F3EB] text-sm">{b}</span>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Right - Multi-step Registration Card */}
        <motion.div initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.6 }}>
          <div className="glass rounded-2xl border border-[var(--color-border)] p-6 sm:p-8 shadow-[var(--shadow-card)]">
            {/* Progress Stepper */}
            <div className="flex items-center justify-between gap-2 mb-6 pb-4 border-b border-[var(--color-border)]">
              {[
                { key: 'details', label: '1. Details' },
                { key: 'verify-email', label: '2. Email OTP' },
                { key: 'verify-phone', label: '3. Mobile OTP' },
              ].map((item, idx) => {
                const currentIdx = step === 'details' ? 0 : step === 'verify-email' ? 1 : 2;
                const isDone = idx < currentIdx;
                const isActive = idx === currentIdx;
                return (
                  <div key={item.key} className="flex items-center gap-1.5 text-xs font-semibold">
                    <span className={`w-2 h-2 rounded-full ${
                      isDone ? 'bg-[var(--color-success)]' : isActive ? 'bg-[var(--color-primary)] dark:bg-[#DFC690]' : 'bg-[var(--color-border)]'
                    }`} />
                    <span className={
                      isDone
                        ? 'text-[var(--color-success)]'
                        : isActive
                        ? 'text-[#6B172B] dark:text-[#DFC690]'
                        : 'text-[var(--color-body)]'
                    }>
                      {item.label}
                    </span>
                  </div>
                );
              })}
            </div>

            <AnimatePresence mode="wait">
              {step === 'details' && (
                <motion.div
                  key="details"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.25 }}
                >
                  <h2 className="text-xl font-bold text-[#6B172B] dark:text-[#F8F3EB] mb-1">Create your account</h2>
                  <p className="text-[var(--color-body)] text-sm mb-5">Verify your email & mobile number to activate your account.</p>

                  <form onSubmit={handleRegisterSubmit} className="space-y-4">
                    <Input
                      label="Full Name"
                      type="text"
                      placeholder="John Doe"
                      icon={<User size={16} />}
                      value={form.name}
                      onChange={e => { setForm(p => ({ ...p, name: e.target.value })); setErrors(er => ({ ...er, name: '' })); }}
                      error={errors.name}
                      required
                    />

                    <Input
                      label="Email Address"
                      type="email"
                      placeholder="you@example.com"
                      icon={<Mail size={16} />}
                      value={form.email}
                      onChange={e => { setForm(p => ({ ...p, email: e.target.value })); setErrors(er => ({ ...er, email: '' })); }}
                      error={errors.email}
                      required
                    />

                    {/* Mobile Number with Country Code Selector (default +91) */}
                    <div className="flex flex-col gap-1.5">
                      <label className="text-sm font-medium text-[var(--color-heading)]">
                        Mobile Number <span className="text-[var(--color-danger)]">*</span>
                      </label>
                      <div className="flex gap-2">
                        <select
                          aria-label="Country code"
                          value={form.countryCode}
                          onChange={e => { setForm(p => ({ ...p, countryCode: e.target.value })); setErrors(er => ({ ...er, phone: '' })); }}
                          className="form-input !w-[130px] flex-shrink-0 text-sm cursor-pointer"
                        >
                          {COUNTRY_CODES.map(c => (
                            <option key={c.code} value={c.code}>{c.code} ({c.dial})</option>
                          ))}
                        </select>
                        <div className="relative flex-1">
                          <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-rosewood)] w-4 h-4 flex items-center justify-center pointer-events-none">
                            <Phone size={15} />
                          </div>
                          <input
                            type="tel"
                            inputMode="tel"
                            placeholder={form.countryCode === 'IN' ? '9876543210' : 'Mobile number'}
                            value={form.phone}
                            onChange={e => { setForm(p => ({ ...p, phone: e.target.value })); setErrors(er => ({ ...er, phone: '' })); }}
                            className={`form-input has-left-icon !pl-10 ${errors.phone ? 'form-input-error' : ''}`}
                            required
                          />
                        </div>
                      </div>
                      {errors.phone && (
                        <p className="text-xs text-[var(--color-danger)]">{errors.phone}</p>
                      )}
                    </div>

                    <div>
                      <Input
                        label="Password"
                        type="password"
                        placeholder="Min. 8 characters"
                        icon={<Lock size={16} />}
                        value={form.password}
                        onChange={e => { setForm(p => ({ ...p, password: e.target.value })); setErrors(er => ({ ...er, password: '' })); }}
                        error={errors.password}
                        required
                      />
                      {form.password && (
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
                      placeholder="Repeat your password"
                      icon={<Lock size={16} />}
                      value={form.confirmPassword}
                      onChange={e => { setForm(p => ({ ...p, confirmPassword: e.target.value })); setErrors(er => ({ ...er, confirmPassword: '' })); }}
                      error={errors.confirmPassword}
                      required
                    />

                    <Button type="submit" variant="primary" className="w-full" size="lg" loading={loading}>
                      Create Account
                      {!loading && <ArrowRight size={16} />}
                    </Button>
                  </form>
                </motion.div>
              )}

              {(step === 'verify-email' || step === 'verify-phone') && (
                <motion.div
                  key={step}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.25 }}
                >
                  <div className="w-12 h-12 rounded-2xl bg-[var(--color-beige)] border border-[var(--color-secondary-border)] flex items-center justify-center mb-4">
                    {step === 'verify-email'
                      ? <ShieldCheck size={22} className="text-[#6B172B] dark:text-[#DFC690]" />
                      : <Smartphone size={22} className="text-[#6B172B] dark:text-[#DFC690]" />}
                  </div>

                  <h2 className="text-xl font-bold text-[#6B172B] dark:text-[#F8F3EB] mb-1">
                    {step === 'verify-email' ? 'Verify your email' : 'Verify your mobile number'}
                  </h2>
                  <p className="text-[var(--color-body)] text-sm mb-5">
                    Enter the 6-digit verification code sent to{' '}
                    <strong className="text-[#292321] dark:text-[#DFC690]">{maskedDestination}</strong>.
                  </p>

                  <form
                    onSubmit={step === 'verify-email' ? handleVerifyEmail : handleVerifyPhone}
                    className="space-y-5"
                  >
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
                      {step === 'verify-email' ? 'Verify Email & Continue' : 'Verify Mobile & Activate Account'}
                    </Button>
                  </form>

                  <div className="mt-5 flex items-center justify-between text-xs">
                    <button
                      type="button"
                      onClick={() => { setStep('details'); setOtp(''); setOtpError(''); }}
                      className="inline-flex items-center gap-1 text-[var(--color-body)] hover:text-[#6B172B] dark:hover:text-[#DFC690] cursor-pointer font-medium"
                    >
                      <ArrowLeft size={13} /> Change details
                    </button>

                    <button
                      type="button"
                      onClick={handleResend}
                      disabled={countdown > 0 || resending}
                      className="inline-flex items-center gap-1 font-semibold text-[#6B172B] dark:text-[#DFC690] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <RefreshCw size={12} className={resending ? 'animate-spin' : ''} />
                      {countdown > 0 ? `Resend in ${countdown}s` : 'Resend OTP'}
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <p className="text-center text-[var(--color-body)] text-xs mt-5">
              Already have an account?{' '}
              <Link to="/login" className="text-[#6B172B] dark:text-[#DFC690] hover:underline font-semibold">Sign in</Link>
            </p>
            <p className="text-center text-[var(--color-body)] opacity-80 text-xs mt-2">
              By creating an account, you agree to our Terms of Service and Privacy Policy.
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default Register;
