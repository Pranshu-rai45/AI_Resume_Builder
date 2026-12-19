import { forwardRef } from 'react';
import { motion } from 'framer-motion';

const Button = forwardRef(({
  children, variant = 'primary', size = 'md',
  loading = false, disabled = false, className = '',
  onClick, type = 'button', icon, iconRight, ...props
}, ref) => {
  const sizes = {
    sm: 'px-3 py-1.5 text-sm',
    md: 'px-5 py-2.5 text-sm',
    lg: 'px-6 py-3 text-base',
    xl: 'px-8 py-4 text-lg'
  };

  const variants = {
    primary:
      'bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-[var(--color-on-primary)] shadow-[var(--shadow-button)] hover:shadow-[var(--shadow-hover)] hover:-translate-y-0.5 active:translate-y-0 focus-visible:ring-2 focus-visible:ring-[var(--color-secondary)]',
    secondary:
      'bg-transparent border-[1.5px] border-[var(--color-secondary)] text-[var(--color-primary)] dark:text-[var(--color-secondary-soft)] hover:bg-[var(--color-secondary-tint)] focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]',
    ghost:
      'bg-transparent text-[var(--color-body)] hover:text-[var(--color-primary)] dark:hover:text-[var(--color-secondary-soft)] hover:bg-[var(--color-primary-soft)] focus-visible:ring-2 focus-visible:ring-[var(--color-secondary)]',
    danger:
      'bg-[#B91C1C] hover:bg-[#991B1B] text-white shadow-sm hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-red-400',
    outline:
      'bg-transparent border border-[var(--color-primary)] text-[var(--color-primary)] dark:text-[var(--color-secondary-soft)] dark:border-[var(--color-secondary)] hover:bg-[var(--color-primary-soft)] focus-visible:ring-2 focus-visible:ring-[var(--color-secondary)]',
    success:
      'bg-[#1F4B3C] hover:bg-[#173A2E] text-white shadow-sm hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-[var(--color-secondary)]',
  };

  return (
    <motion.button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      onClick={onClick}
      whileTap={{ scale: disabled || loading ? 1 : 0.97 }}
      className={`
        inline-flex items-center justify-center gap-2 font-semibold rounded-xl
        transition-all duration-200 cursor-pointer select-none outline-none
        focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-background)]
        disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none
        ${sizes[size]} ${variants[variant]} ${className}
      `}
      {...props}
    >
      {loading ? (
        <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
      ) : icon ? <span className="w-4 h-4 flex-shrink-0">{icon}</span> : null}
      {children}
      {!loading && iconRight ? <span className="w-4 h-4 flex-shrink-0">{iconRight}</span> : null}
    </motion.button>
  );
});

Button.displayName = 'Button';
export default Button;
