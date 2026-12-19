import { useRef } from 'react';
import { motion } from 'framer-motion';

/**
 * Six-box OTP input component supporting auto-advance, backspace navigation,
 * full 6-digit paste, numeric mobile keyboard, and keyboard accessibility.
 */
const OtpInputGroup = ({ value = '', onChange, disabled = false, error = '' }) => {
  const inputRefs = useRef([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] || '');

  const focusBox = (index) => {
    const el = inputRefs.current[index];
    if (el) {
      el.focus();
      el.select();
    }
  };

  const handleChange = (index, e) => {
    const raw = e.target.value.replace(/\D/g, '');
    if (!raw) {
      const next = [...digits];
      next[index] = '';
      onChange(next.join(''));
      return;
    }

    // Handle multi-digit paste/autofill directly inside onChange
    if (raw.length > 1) {
      const pasted = raw.slice(0, 6).split('');
      const next = Array.from({ length: 6 }, (_, i) => pasted[i] || '');
      onChange(next.join(''));
      focusBox(Math.min(pasted.length, 5));
      return;
    }

    const next = [...digits];
    next[index] = raw;
    onChange(next.join(''));
    if (index < 5) {
      focusBox(index + 1);
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace') {
      e.preventDefault();
      const next = [...digits];
      if (next[index]) {
        next[index] = '';
        onChange(next.join(''));
      } else if (index > 0) {
        next[index - 1] = '';
        onChange(next.join(''));
        focusBox(index - 1);
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      focusBox(index - 1);
    } else if (e.key === 'ArrowRight' && index < 5) {
      e.preventDefault();
      focusBox(index + 1);
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pasted = (e.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    const next = Array.from({ length: 6 }, (_, i) => pasted[i] || '');
    onChange(next.join(''));
    focusBox(Math.min(pasted.length - 1, 5));
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 sm:gap-2.5" onPaste={handlePaste}>
        {digits.map((digit, index) => (
          <motion.input
            key={index}
            ref={(el) => { inputRefs.current[index] = el; }}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            maxLength={6}
            disabled={disabled}
            value={digit}
            onChange={(e) => handleChange(index, e)}
            onKeyDown={(e) => handleKeyDown(index, e)}
            onFocus={(e) => e.target.select()}
            whileFocus={{ scale: 1.05 }}
            aria-label={`OTP digit ${index + 1} of 6`}
            className={`w-11 h-12 sm:w-12 sm:h-14 text-center text-lg sm:text-xl font-bold rounded-xl border-2 transition-all outline-none bg-[var(--color-input)] text-[var(--color-heading)] disabled:opacity-50 ${
              error
                ? 'border-[var(--color-danger)] focus:ring-2 focus:ring-[var(--color-danger-soft)]'
                : digit
                ? 'border-[var(--color-secondary)] focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary-soft)]'
                : 'border-[var(--color-border)] focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary-soft)]'
            }`}
          />
        ))}
      </div>
      {error && (
        <p className="text-xs text-[var(--color-danger)] font-medium text-center">{error}</p>
      )}
    </div>
  );
};

export default OtpInputGroup;
