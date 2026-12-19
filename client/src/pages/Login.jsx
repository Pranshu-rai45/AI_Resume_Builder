import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Mail, Phone, Lock, Zap, ArrowRight, ShieldCheck,
  KeyRound, Copy, Check, Smartphone
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import ThemeToggle from '../components/ui/ThemeToggle';
import { COUNTRY_CODES, validateIdentifierInput } from '../utils/contactValidation';
import toast from 'react-hot-toast';

const Login = () => {
  const [form, setForm] = useState({ identifier: '', countryCode: 'IN', password: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  // Admin MFA state (when credentials belong to an administrator account)
  const [mfaStep, setMfaStep] = useState(null); // null | 'mfa_setup' | 'recovery_codes' | 'mfa_verify'
  const [mfaToken, setMfaToken] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [manualSecret, setManualSecret] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState([]);
  const [finalAuthPayload, setFinalAuthPayload] = useState(null);
  const [mfaCode, setMfaCode] = useState('');
  const [useRecovery, setUseRecovery] = useState(false);
  const [copiedKey, setCopiedKey] = useState('');

  const {
    login,
    adminSetupMfa,
    adminVerifyMfaSetup,
    adminVerifyMfa,
    completeAuth
  } = useAuth();
  const navigate = useNavigate();

  const looksLikePhone = Boolean(
    form.identifier.trim() &&
    !form.identifier.includes('@') &&
    !/[a-zA-Z]/.test(form.identifier)
  );

  const validate = () => {
    const e = {};
    const idCheck = validateIdentifierInput(form.identifier, form.countryCode);
    if (!idCheck.valid) e.identifier = idCheck.error;
    if (!form.password) e.password = 'Password is required';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleCopy = (text, label) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(label);
    toast.success(`${label} copied`);
    setTimeout(() => setCopiedKey(''), 2000);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    try {
      setLoading(true);
      const res = await login({
        identifier: form.identifier.trim(),
        countryCode: form.countryCode,
        password: form.password
      });

      if (res?.mfaRequired) {
        setMfaToken(res.mfaToken);
        if (res.mfaSetupRequired) {
          const setupData = await adminSetupMfa(res.mfaToken);
          setQrDataUrl(setupData.qrDataUrl || '');
          setManualSecret(setupData.manualKey || '');
          setRecoveryCodes(setupData.recoveryCodes || []);
          setMfaCode('');
          setMfaStep('mfa_setup');
        } else {
          setMfaCode('');
          setUseRecovery(false);
          setMfaStep('mfa_verify');
        }
        return;
      }

      toast.success('Welcome back!');
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleMfaSetupSubmit = async (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(mfaCode.trim())) {
      toast.error('Enter the 6-digit code from your authenticator app.');
      return;
    }
    try {
      setLoading(true);
      const res = await adminVerifyMfaSetup({ mfaToken, code: mfaCode.trim() });
      setFinalAuthPayload(res);
      toast.success('Administrator MFA enrolled successfully');
      setMfaStep('recovery_codes');
    } catch (err) {
      toast.error(err.message || 'Invalid authenticator code.');
    } finally {
      setLoading(false);
    }
  };

  const handleMfaVerifySubmit = async (e) => {
    e.preventDefault();
    if (!mfaCode.trim()) {
      toast.error(useRecovery ? 'Enter one of your recovery codes.' : 'Enter the 6-digit authenticator code.');
      return;
    }
    try {
      setLoading(true);
      const payload = useRecovery
        ? { mfaToken, recoveryCode: mfaCode.trim() }
        : { mfaToken, code: mfaCode.trim() };
      await adminVerifyMfa(payload);
      toast.success('Welcome back, Administrator');
      navigate('/admin/dashboard');
    } catch (err) {
      toast.error(err.message || 'Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const finishAdminSetup = () => {
    if (finalAuthPayload) {
      completeAuth(finalAuthPayload);
      navigate('/admin/dashboard');
    }
  };

  return (
    <div className="app-shell min-h-screen flex items-center justify-center px-4 relative overflow-hidden">
      <div className="bg-orb w-80 h-80 bg-[#6B172B] top-1/4 -left-32" />
      <div className="bg-orb w-80 h-80 bg-[#C6A15B] bottom-1/4 -right-32" />

      <div className="fixed top-4 right-4 z-20">
        <ThemeToggle />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="w-full max-w-md relative z-10"
      >
        {/* Logo */}
        <Link to="/" className="flex items-center justify-center gap-2 mb-8">
          <div className="w-10 h-10 rounded-xl bg-[var(--gradient-primary)] border border-[var(--color-secondary)]/40 flex items-center justify-center shadow-[var(--shadow-button)]">
            <Zap size={20} className="text-[var(--color-secondary-soft)] fill-[var(--color-secondary-soft)]" />
          </div>
          <span className="text-xl font-bold text-[#6B172B] dark:text-[#DFC690]">ResumeAI</span>
        </Link>

        {/* Card */}
        <div className="glass rounded-2xl border border-[var(--color-border)] p-8 shadow-[var(--shadow-card)]">
          {!mfaStep && (
            <>
              <h1 className="text-2xl font-bold text-[#6B172B] dark:text-[#F8F3EB] mb-1">Welcome back</h1>
              <p className="text-[var(--color-body)] text-sm mb-6">Sign in with your email address or mobile number</p>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-medium text-[var(--color-heading)]">
                      Email Address or Mobile Number <span className="text-[var(--color-danger)]">*</span>
                    </label>
                    {form.identifier.trim() && (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[var(--color-beige)] text-[#6B172B] dark:text-[#DFC690]">
                        {looksLikePhone ? 'Mobile' : 'Email'}
                      </span>
                    )}
                  </div>

                  <div className="flex gap-2">
                    {looksLikePhone && (
                      <select
                        aria-label="Country code"
                        value={form.countryCode}
                        onChange={e => setForm(p => ({ ...p, countryCode: e.target.value }))}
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
                        value={form.identifier}
                        onChange={e => {
                          setForm(p => ({ ...p, identifier: e.target.value }));
                          setErrors(er => ({ ...er, identifier: '' }));
                        }}
                        className={`form-input has-left-icon !pl-11 ${errors.identifier ? 'form-input-error' : ''}`}
                        required
                      />
                    </div>
                  </div>
                  {errors.identifier && (
                    <p className="text-xs text-[var(--color-danger)]">{errors.identifier}</p>
                  )}
                </div>

                <Input
                  label="Password"
                  type="password"
                  placeholder="Enter your password"
                  icon={<Lock size={16} />}
                  value={form.password}
                  onChange={e => {
                    setForm(p => ({ ...p, password: e.target.value }));
                    setErrors(er => ({ ...er, password: '' }));
                  }}
                  error={errors.password}
                  required
                />

                <div className="flex justify-end">
                  <Link to="/forgot-password" className="text-sm text-[#6B172B] dark:text-[#DFC690] hover:underline transition-colors font-medium">
                    Forgot password?
                  </Link>
                </div>

                <Button type="submit" variant="primary" className="w-full" size="lg" loading={loading}>
                  Sign In
                  {!loading && <ArrowRight size={16} />}
                </Button>
              </form>

              <div className="mt-5 p-3 rounded-xl bg-[var(--color-beige)] border border-[var(--color-secondary-border)] text-center">
                <p className="text-xs text-[var(--color-body)]">
                  Don't have an account?{' '}
                  <Link to="/register" className="font-semibold text-[#6B172B] dark:text-[#DFC690] hover:underline transition-colors">
                    Create one free →
                  </Link>
                </p>
              </div>

              <div className="mt-3 pt-3 border-t border-[var(--color-border)] flex justify-center">
                <Link
                  to="/admin/login"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#C6A15B] text-xs font-semibold text-[#6B172B] dark:text-[#DFC690] hover:bg-[#C6A15B]/15 transition-colors"
                >
                  <ShieldCheck size={14} className="text-[#C6A15B]" />
                  Admin Login
                </Link>
              </div>
            </>
          )}

          {mfaStep === 'mfa_setup' && (
            <form onSubmit={handleMfaSetupSubmit} className="space-y-4">
              <div className="flex items-center gap-2 text-[#6B172B] dark:text-[#DFC690] font-bold text-lg">
                <ShieldCheck className="w-5 h-5" />
                Enroll Administrator MFA
              </div>
              <p className="text-xs text-[var(--color-body)]">
                Scan the QR code with Google Authenticator or Authy, then enter the 6-digit code.
              </p>

              {qrDataUrl && (
                <div className="p-3 rounded-xl bg-white border border-[var(--color-border)] flex justify-center">
                  <img src={qrDataUrl} alt="Admin MFA QR Code" className="w-40 h-40" />
                </div>
              )}

              <div className="p-3 rounded-xl bg-[var(--color-background)] border border-[var(--color-border)]">
                <div className="text-[11px] font-semibold text-[var(--color-body)] mb-1">Manual Key</div>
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

              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                className="form-input text-center tracking-[0.4em] font-mono text-lg"
              />

              <Button type="submit" variant="primary" className="w-full" size="lg" loading={loading}>
                Verify & Enable MFA
              </Button>
            </form>
          )}

          {mfaStep === 'recovery_codes' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-[#6B172B] dark:text-[#DFC690] font-bold text-lg">
                <ShieldCheck className="w-5 h-5" />
                Save Recovery Codes
              </div>
              <p className="text-xs text-[var(--color-body)]">
                Store these single-use backup codes safely. Each code can only be used once.
              </p>

              <div className="grid grid-cols-2 gap-2 p-3 rounded-xl bg-[var(--color-background)] border border-[var(--color-border)]">
                {recoveryCodes.map((rc) => (
                  <code key={rc} className="text-xs font-mono text-center py-1.5 rounded bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-heading)]">
                    {rc}
                  </code>
                ))}
              </div>

              <button
                type="button"
                onClick={() => handleCopy(recoveryCodes.join('\n'), 'Recovery codes')}
                className="w-full py-2.5 rounded-xl border border-[var(--color-secondary)] text-xs font-semibold text-[#6B172B] dark:text-[#DFC690] hover:bg-[var(--color-secondary)]/10 flex items-center justify-center gap-2"
              >
                {copiedKey === 'Recovery codes' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                Copy All Recovery Codes
              </button>

              <Button type="button" variant="primary" className="w-full" size="lg" onClick={finishAdminSetup}>
                Continue to Admin Dashboard
                <ArrowRight size={16} />
              </Button>
            </div>
          )}

          {mfaStep === 'mfa_verify' && (
            <form onSubmit={handleMfaVerifySubmit} className="space-y-4">
              <div className="flex items-center gap-2 text-[#6B172B] dark:text-[#DFC690] font-bold text-lg">
                <Smartphone className="w-5 h-5" />
                Administrator MFA Verification
              </div>
              <p className="text-xs text-[var(--color-body)]">
                {useRecovery
                  ? 'Enter one of your 8-character backup recovery codes.'
                  : 'Enter the 6-digit code from your authenticator app.'}
              </p>

              <input
                type="text"
                inputMode={useRecovery ? 'text' : 'numeric'}
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value)}
                placeholder={useRecovery ? 'ABCD-1234' : '123456'}
                className="form-input text-center tracking-[0.25em] font-mono text-lg"
              />

              <Button type="submit" variant="primary" className="w-full" size="lg" loading={loading}>
                Verify & Open Admin Dashboard
              </Button>

              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => { setUseRecovery((r) => !r); setMfaCode(''); }}
                  className="text-[#6B172B] dark:text-[#DFC690] font-medium hover:underline inline-flex items-center gap-1"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  {useRecovery ? 'Use authenticator code' : 'Use recovery code'}
                </button>
                <button
                  type="button"
                  onClick={() => { setMfaStep(null); setMfaCode(''); }}
                  className="text-[var(--color-body)] hover:underline"
                >
                  Back to Login
                </button>
              </div>
            </form>
          )}
        </div>
      </motion.div>
    </div>
  );
};

export default Login;
