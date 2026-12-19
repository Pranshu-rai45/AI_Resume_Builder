import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ShieldCheck, Lock, Eye, EyeOff, KeyRound, Copy, Check,
  Smartphone, AlertCircle, ArrowLeft, Sun, Moon, Loader2
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';

const AdminLogin = () => {
  const navigate = useNavigate();
  const { isAdminVerified, adminLogin, adminSetupMfa, adminVerifyMfaSetup, adminVerifyMfa, completeAuth } = useAuth();
  const { isDark, toggleTheme } = useTheme();

  // step: 'credentials' | 'mfa_setup' | 'recovery_codes' | 'mfa_verify'
  const [step, setStep] = useState('credentials');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [mfaToken, setMfaToken] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [manualSecret, setManualSecret] = useState('');
  const [code, setCode] = useState('');
  const [useRecovery, setUseRecovery] = useState(false);
  const [recoveryCodes, setRecoveryCodes] = useState([]);
  const [finalAuthPayload, setFinalAuthPayload] = useState(null);
  const [copiedKey, setCopiedKey] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isAdminVerified) {
      navigate('/admin/dashboard', { replace: true });
    }
  }, [isAdminVerified, navigate]);

  const handleCopy = (text, label) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(label);
    toast.success(`${label} copied`);
    setTimeout(() => setCopiedKey(''), 2000);
  };

  const handleCredentialsSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!identifier.trim() || !password) {
      setError('Please enter your administrator email/mobile and password.');
      return;
    }

    setLoading(true);
    try {
      const res = await adminLogin({ identifier: identifier.trim(), password });
      setMfaToken(res.mfaToken);

      if (res.mfaSetupRequired) {
        const setupData = await adminSetupMfa(res.mfaToken);
        setQrDataUrl(setupData.qrDataUrl);
        setManualSecret(setupData.manualKey || '');
        setRecoveryCodes(setupData.recoveryCodes || []);
        setCode('');
        setStep('mfa_setup');
      } else {
        setCode('');
        setUseRecovery(false);
        setStep('mfa_verify');
      }
    } catch (err) {
      setError(err.message || 'Invalid administrator credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleMfaSetupVerify = async (e) => {
    e.preventDefault();
    setError('');
    if (!/^\d{6}$/.test(code.trim())) {
      setError('Enter the 6-digit code from your authenticator app.');
      return;
    }

    setLoading(true);
    try {
      const res = await adminVerifyMfaSetup({ mfaToken, code: code.trim() });
      setFinalAuthPayload(res);
      toast.success('Authenticator MFA enrolled successfully');
      setStep('recovery_codes');
    } catch (err) {
      setError(err.message || 'Invalid verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleMfaVerify = async (e) => {
    e.preventDefault();
    setError('');
    if (!code.trim()) {
      setError(useRecovery ? 'Enter one of your recovery codes.' : 'Enter the 6-digit authenticator code.');
      return;
    }

    setLoading(true);
    try {
      const payload = useRecovery
        ? { mfaToken, recoveryCode: code.trim() }
        : { mfaToken, code: code.trim() };
      await adminVerifyMfa(payload);
      toast.success('Welcome to the Admin Console');
      navigate('/admin/dashboard', { replace: true });
    } catch (err) {
      setError(err.message || 'Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleFinishEnrollment = () => {
    if (finalAuthPayload) {
      completeAuth(finalAuthPayload);
      navigate('/admin/dashboard', { replace: true });
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-[var(--color-background)] text-[var(--color-body)] p-4 sm:p-6">
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between pt-2">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-[var(--color-body)] hover:text-[var(--color-primary)] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to ResumeAI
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
          <h1 className="text-2xl font-bold text-[var(--color-heading)]">
            {step === 'credentials' && 'Administrator Sign In'}
            {step === 'mfa_setup' && 'Enroll Authenticator MFA'}
            {step === 'recovery_codes' && 'Save Recovery Codes'}
            {step === 'mfa_verify' && 'Two-Factor Verification'}
          </h1>
          <p className="text-xs text-[var(--color-body)] mt-1.5">
            {step === 'credentials' && 'Protected access for authorized ResumeAI administrators.'}
            {step === 'mfa_setup' && 'Scan this QR code with Google Authenticator, Authy, or 1Password.'}
            {step === 'recovery_codes' && 'Store these single-use backup codes safely. They are shown only once.'}
            {step === 'mfa_verify' && 'Verify your identity with your authenticator app.'}
          </p>
        </div>

        {error && (
          <div className="mb-5 p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 flex items-start gap-2.5 text-xs text-red-500">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {step === 'credentials' && (
          <form onSubmit={handleCredentialsSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[var(--color-heading)] mb-1.5">
                Admin Email or Mobile Number
              </label>
              <input
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="admin@company.com or +91..."
                autoComplete="username"
                className="w-full px-4 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] text-sm text-[var(--color-heading)] focus:outline-none focus:ring-2 focus:ring-[#6B172B]/40"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--color-heading)] mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  className="w-full pl-4 pr-11 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] text-sm text-[var(--color-heading)] focus:outline-none focus:ring-2 focus:ring-[#6B172B]/40"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-body)] hover:text-[var(--color-heading)]"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <div className="flex justify-end mt-1.5">
                <Link
                  to="/admin/forgot-password"
                  className="text-xs font-semibold text-[#6B172B] dark:text-[#DFC690] hover:underline"
                >
                  Forgot Password?
                </Link>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-[#6B172B] to-[#521020] text-white font-semibold text-sm shadow-[0_4px_14px_rgba(107,23,43,0.25)] hover:opacity-95 transition-opacity disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4 text-[#DFC690]" />}
              {loading ? 'Verifying...' : 'Continue to MFA'}
            </button>
          </form>
        )}

        {step === 'mfa_setup' && (
          <form onSubmit={handleMfaSetupVerify} className="space-y-4">
            {qrDataUrl && (
              <div className="p-4 rounded-2xl bg-white border border-[var(--color-border)] flex flex-col items-center">
                <img src={qrDataUrl} alt="Admin MFA QR Code" className="w-44 h-44" />
              </div>
            )}
            <div className="p-3 rounded-xl bg-[var(--color-background)] border border-[var(--color-border)]">
              <div className="text-[11px] font-semibold text-[var(--color-body)] mb-1">Manual Setup Key</div>
              <div className="flex items-center justify-between gap-2">
                <code className="text-xs font-mono text-[var(--color-heading)] break-all">{manualSecret}</code>
                <button
                  type="button"
                  onClick={() => handleCopy(manualSecret, 'Secret key')}
                  className="p-1.5 rounded-lg hover:bg-[var(--color-beige)] text-[var(--color-secondary)] shrink-0"
                >
                  {copiedKey === 'Secret key' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--color-heading)] mb-1.5">
                Enter 6-Digit Authenticator Code
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                className="w-full px-4 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] text-center tracking-[0.4em] font-mono text-lg text-[var(--color-heading)] focus:outline-none focus:ring-2 focus:ring-[#6B172B]/40"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-[#6B172B] hover:bg-[#521020] text-white font-semibold text-sm transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              Verify & Enable MFA
            </button>
          </form>
        )}

        {step === 'recovery_codes' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2 p-4 rounded-2xl bg-[var(--color-background)] border border-[var(--color-border)]">
              {recoveryCodes.map((rc) => (
                <code key={rc} className="text-xs font-mono text-center py-1.5 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-heading)]">
                  {rc}
                </code>
              ))}
            </div>
            <button
              type="button"
              onClick={() => handleCopy(recoveryCodes.join('\n'), 'Recovery codes')}
              className="w-full py-2.5 rounded-xl border border-[var(--color-secondary)] text-xs font-semibold text-[var(--color-primary)] dark:text-[#DFC690] hover:bg-[var(--color-secondary)]/10 flex items-center justify-center gap-2"
            >
              {copiedKey === 'Recovery codes' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              Copy All Recovery Codes
            </button>
            <button
              type="button"
              onClick={handleFinishEnrollment}
              className="w-full py-3 rounded-xl bg-[#6B172B] hover:bg-[#521020] text-white font-semibold text-sm transition-colors"
            >
              I Have Saved My Codes — Enter Admin Console
            </button>
          </div>
        )}

        {step === 'mfa_verify' && (
          <form onSubmit={handleMfaVerify} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[var(--color-heading)] mb-1.5">
                {useRecovery ? '8-Character Recovery Code' : '6-Digit Authenticator Code'}
              </label>
              <div className="relative">
                <input
                  type="text"
                  inputMode={useRecovery ? 'text' : 'numeric'}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder={useRecovery ? 'ABCD-1234' : '123456'}
                  className="w-full px-4 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] text-center tracking-[0.25em] font-mono text-lg text-[var(--color-heading)] focus:outline-none focus:ring-2 focus:ring-[#6B172B]/40"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-[#6B172B] hover:bg-[#521020] text-white font-semibold text-sm transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Smartphone className="w-4 h-4 text-[#DFC690]" />}
              Verify & Enter Console
            </button>

            <div className="flex items-center justify-between text-xs pt-1">
              <button
                type="button"
                onClick={() => {
                  setUseRecovery((r) => !r);
                  setCode('');
                  setError('');
                }}
                className="text-[var(--color-primary)] dark:text-[#DFC690] font-medium hover:underline inline-flex items-center gap-1"
              >
                <KeyRound className="w-3.5 h-3.5" />
                {useRecovery ? 'Use authenticator code instead' : 'Use a recovery code'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setStep('credentials');
                  setCode('');
                  setError('');
                }}
                className="text-[var(--color-body)] hover:underline"
              >
                Start over
              </button>
            </div>
          </form>
        )}
      </motion.div>

      <div className="text-center text-xs text-[var(--color-body)] pb-4">
        All administrator authentication attempts are logged for security auditing.
      </div>
    </div>
  );
};

export default AdminLogin;
